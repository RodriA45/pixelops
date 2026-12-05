import type {
  AgentConfig,
  Locale,
  OfficeConfig,
  OfficeEvent,
  RunMode,
  StepExecution,
  WorkflowRun,
} from '@/lib/types';
import type { AgentRunner } from '@/lib/runner';

type EventListener = (event: OfficeEvent) => void;
type RunChangeListener = (run: WorkflowRun | null) => void;

export class EventBus {
  private readonly listeners = new Set<EventListener>();

  subscribe(fn: EventListener): () => void {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  emit(event: OfficeEvent): void {
    for (const listener of this.listeners) {
      listener(event);
    }
  }
}

export interface OrchestratorOptions {
  walkDelayMs?: number;
  handoffDelayMs?: number;
}

function waitAbortable(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0) {
    return signal.aborted
      ? Promise.reject(new DOMException('Aborted', 'AbortError'))
      : Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

function isAbortError(err: unknown): boolean {
  return (
    (err instanceof DOMException && err.name === 'AbortError') ||
    (err instanceof Error && err.name === 'AbortError')
  );
}

export class WorkflowOrchestrator {
  private run: WorkflowRun | null = null;
  private office: OfficeConfig | null = null;
  private orderedAgents: AgentConfig[] = [];
  private runner: AgentRunner | null = null;
  private locale: Locale = 'es';
  private activeStepIndex = -1;
  private abortController: AbortController | null = null;
  private generation = 0;
  private readonly runListeners = new Set<RunChangeListener>();
  private readonly walkDelayMs: number;
  private readonly handoffDelayMs: number;

  constructor(
    private readonly bus: EventBus,
    options?: OrchestratorOptions
  ) {
    this.walkDelayMs = options?.walkDelayMs ?? 2100;
    this.handoffDelayMs = options?.handoffDelayMs ?? 2400;
  }

  getRun(): WorkflowRun | null {
    return this.run;
  }

  loadHistoricalRun(run: WorkflowRun | null): void {
    if (this.run && (this.run.status === 'running' || this.run.status === 'waiting_approval')) {
      this.cancel();
    }
    this.generation += 1;
    this.abortController?.abort();
    this.abortController = null;
    this.office = null;
    this.orderedAgents = [];
    this.runner = null;
    this.activeStepIndex = -1;
    this.run = run ? structuredClone(run) : null;
    this.notifyRunChange();
  }

  clearRun(): void {
    if (this.run && (this.run.status === 'running' || this.run.status === 'waiting_approval')) {
      this.cancel();
    }
    this.generation += 1;
    this.abortController?.abort();
    this.abortController = null;
    this.office = null;
    this.orderedAgents = [];
    this.runner = null;
    this.activeStepIndex = -1;
    this.run = null;
    this.notifyRunChange();
  }

  canRetryCurrentStep(): boolean {
    return Boolean(
      this.run?.status === 'error' &&
        this.office &&
        this.runner &&
        this.activeStepIndex >= 0 &&
        this.orderedAgents[this.activeStepIndex]
    );
  }

  onRunChange(fn: RunChangeListener): () => void {
    this.runListeners.add(fn);
    return () => {
      this.runListeners.delete(fn);
    };
  }

  isRunning(): boolean {
    return this.run?.status === 'running';
  }

  async start(
    office: OfficeConfig,
    prompt: string,
    runner: AgentRunner,
    mode: RunMode,
    locale: Locale
  ): Promise<void> {
    if (this.run && (this.run.status === 'running' || this.run.status === 'waiting_approval')) {
      throw new Error('A workflow run is already active. Cancel or finish it first.');
    }

    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt) {
      throw new Error('Mission prompt cannot be empty.');
    }

    const sorted = [...office.agents].sort((a, b) => a.order - b.order);
    if (sorted.length === 0) {
      throw new Error('Office must have at least one agent.');
    }

    this.generation += 1;
    this.office = structuredClone(office);
    this.orderedAgents = sorted;
    this.runner = runner;
    this.locale = locale;
    this.activeStepIndex = 0;

    const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    this.run = {
      id: runId,
      officeId: office.id,
      officeName: office.name,
      mode,
      prompt: trimmedPrompt,
      status: 'running',
      createdAt: new Date().toISOString(),
      steps: sorted.map((agent) => ({
        agentId: agent.id,
        agentName: agent.name,
        agentRole: agent.role,
        status: 'pending',
        output: '',
        revisionCount: 0,
        feedbackHistory: [],
      })),
    };

    this.bus.emit({
      type: 'run_started',
      runId,
      prompt: trimmedPrompt,
      officeId: office.id,
    });
    this.notifyRunChange();

    await this.executeFromCurrentStep();
  }

  async approve(): Promise<void> {
    if (!this.run || this.run.status !== 'waiting_approval') return;
    const idx = this.activeStepIndex;
    const step = this.run.steps[idx];
    const agent = this.orderedAgents[idx];
    if (!step || !agent) return;

    step.status = 'approved';
    this.run.status = 'running';
    this.bus.emit({ type: 'agent_completed', runId: this.run.id, agentId: agent.id });
    this.notifyRunChange();

    await this.advanceOrFinish(idx);
  }

  async requestRevision(feedback: string): Promise<void> {
    if (!this.run || this.run.status !== 'waiting_approval') return;
    const idx = this.activeStepIndex;
    const step = this.run.steps[idx];
    if (!step) return;

    const cleanFeedback = feedback.trim();
    step.revisionCount += 1;
    if (cleanFeedback) {
      step.feedbackHistory.push(cleanFeedback);
    }
    step.output = '';
    step.errorMessage = undefined;
    this.run.status = 'running';
    this.notifyRunChange();

    await this.executeFromCurrentStep(cleanFeedback || undefined);
  }

  async retryCurrentStep(): Promise<void> {
    if (!this.canRetryCurrentStep() || !this.run) return;
    const idx = this.activeStepIndex;
    const step = this.run.steps[idx];
    if (!step) return;

    step.output = '';
    step.errorMessage = undefined;
    this.run.status = 'running';
    this.notifyRunChange();

    await this.executeFromCurrentStep();
  }

  cancel(): void {
    if (!this.run) return;
    if (this.run.status === 'completed' || this.run.status === 'cancelled') return;

    this.generation += 1;
    this.abortController?.abort();
    this.abortController = null;

    const now = new Date().toISOString();
    for (const step of this.run.steps) {
      if (step.status === 'running' || step.status === 'waiting_approval') {
        step.status = 'cancelled';
        step.finishedAt = now;
      }
    }
    this.run.status = 'cancelled';
    this.run.finishedAt = now;
    this.bus.emit({ type: 'run_cancelled', runId: this.run.id });
    this.notifyRunChange();
  }

  private async executeFromCurrentStep(feedback?: string): Promise<void> {
    if (!this.run || !this.office || !this.runner) return;

    const runGen = this.generation;
    let pendingFeedback = feedback;

    while (this.activeStepIndex < this.orderedAgents.length) {
      if (this.generation !== runGen || !this.run) return;

      const idx = this.activeStepIndex;
      const agent = this.orderedAgents[idx];
      const step = this.run.steps[idx];
      const controller = new AbortController();
      this.abortController = controller;

      step.status = 'running';
      step.startedAt = new Date().toISOString();
      step.errorMessage = undefined;
      this.notifyRunChange();

      this.bus.emit({
        type: 'agent_walking',
        runId: this.run.id,
        agentId: agent.id,
        deskSlot: agent.deskSlot,
      });

      try {
        await waitAbortable(this.walkDelayMs, controller.signal);
        if (this.generation !== runGen || !this.run) return;

        this.bus.emit({
          type: 'agent_working',
          runId: this.run.id,
          agentId: agent.id,
        });

        const previousSteps = this.run.steps.slice(0, idx).filter((s) => s.status === 'approved');
        const stepGen = runGen;
        const result = await this.runner.run(
          {
            office: this.office,
            agent,
            prompt: this.run.prompt,
            previousSteps,
            feedback: pendingFeedback,
            locale: this.locale,
            signal: controller.signal,
          },
          (delta) => {
            if (this.generation !== stepGen || !this.run) return;
            step.output += delta;
            this.bus.emit({
              type: 'agent_chunk',
              runId: this.run.id,
              agentId: agent.id,
              delta,
              text: step.output,
            });
            this.notifyRunChange();
          }
        );

        if (this.generation !== runGen || !this.run) return;

        step.output = result.text || step.output;
        step.usage = result.usage;
        step.finishedAt = new Date().toISOString();
        pendingFeedback = undefined;

        if (agent.requireApproval) {
          step.status = 'waiting_approval';
          this.run.status = 'waiting_approval';
          this.bus.emit({
            type: 'agent_waiting_approval',
            runId: this.run.id,
            agentId: agent.id,
          });
          this.notifyRunChange();
          return;
        }

        step.status = 'approved';
        this.bus.emit({
          type: 'agent_completed',
          runId: this.run.id,
          agentId: agent.id,
        });
        this.notifyRunChange();

        const completed = await this.advanceStepWithHandoff(idx, runGen, controller.signal);
        if (completed) return;
      } catch (err) {
        if (this.generation !== runGen || !this.run) return;
        if (isAbortError(err)) {
          return;
        }
        const message = err instanceof Error ? err.message : 'Unexpected agent execution error.';
        step.status = 'error';
        step.errorMessage = message;
        step.finishedAt = new Date().toISOString();
        this.run.status = 'error';
        this.bus.emit({
          type: 'agent_error',
          runId: this.run.id,
          agentId: agent.id,
          message,
        });
        this.notifyRunChange();
        return;
      }
    }
  }

  private async advanceOrFinish(currentIdx: number): Promise<void> {
    if (!this.run) return;
    const runGen = this.generation;
    const controller = new AbortController();
    this.abortController = controller;

    try {
      const done = await this.advanceStepWithHandoff(currentIdx, runGen, controller.signal);
      if (!done && this.generation === runGen) {
        await this.executeFromCurrentStep();
      }
    } catch (err) {
      if (!isAbortError(err)) {
        throw err;
      }
    }
  }

  private async advanceStepWithHandoff(
    currentIdx: number,
    runGen: number,
    signal: AbortSignal
  ): Promise<boolean> {
    if (!this.run) return true;
    const nextIdx = currentIdx + 1;
    if (nextIdx >= this.orderedAgents.length) {
      this.activeStepIndex = nextIdx;
      this.run.status = 'completed';
      this.run.finishedAt = new Date().toISOString();
      this.bus.emit({ type: 'run_completed', runId: this.run.id });
      this.notifyRunChange();
      return true;
    }

    const fromAgent = this.orderedAgents[currentIdx];
    const toAgent = this.orderedAgents[nextIdx];
    this.bus.emit({
      type: 'agent_handoff',
      runId: this.run.id,
      fromAgentId: fromAgent.id,
      toAgentId: toAgent.id,
      toDeskSlot: toAgent.deskSlot,
    });
    await waitAbortable(this.handoffDelayMs, signal);
    if (this.generation !== runGen) return true;

    this.activeStepIndex = nextIdx;
    return false;
  }

  private notifyRunChange(): void {
    const snapshot = this.run ? structuredClone(this.run) : null;
    for (const listener of this.runListeners) {
      listener(snapshot);
    }
  }
}
