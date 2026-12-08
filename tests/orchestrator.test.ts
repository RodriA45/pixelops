import { describe, it, expect } from 'vitest';
import { EventBus, WorkflowOrchestrator } from '@/lib/orchestrator';
import { DemoAgentRunner, type AgentRunner, type AgentRunInput } from '@/lib/runner';
import { createSeededOffices } from '@/lib/templates';
import type { OfficeEvent } from '@/lib/types';

describe('WorkflowOrchestrator', () => {
  it('pauses on requireApproval, supports revision with feedback, then completes remaining steps', async () => {
    const bus = new EventBus();
    const events: OfficeEvent[] = [];
    bus.subscribe((e) => events.push(e));
    const dev = createSeededOffices('es').find((o) => o.templateKey === 'dev-squad')!; // agent 0 has requireApproval: true
    const orch = new WorkflowOrchestrator(bus, { handoffDelayMs: 0, walkDelayMs: 0 });
    const runner = new DemoAgentRunner({ chunkDelayMs: 0 });

    await orch.start(dev, 'Crear un rate limiter en TypeScript', runner, 'demo', 'es');
    expect(orch.getRun()?.status).toBe('waiting_approval');
    expect(orch.getRun()?.steps[0].status).toBe('waiting_approval');
    expect(orch.getRun()?.steps[0].output.length).toBeGreaterThan(20);

    await orch.requestRevision('Usar token bucket en vez de ventana fija');
    expect(orch.getRun()?.status).toBe('waiting_approval');
    expect(orch.getRun()?.steps[0].revisionCount).toBe(1);
    expect(orch.getRun()?.steps[0].feedbackHistory).toContain(
      'Usar token bucket en vez de ventana fija'
    );

    await orch.approve();
    expect(orch.getRun()?.status).toBe('completed');
    expect(orch.getRun()?.steps.every((s) => s.status === 'approved')).toBe(true);
    expect(events.some((e) => e.type === 'agent_handoff')).toBe(true);
    expect(events.some((e) => e.type === 'run_completed')).toBe(true);
  });

  it('rejects double-start while active and aborts cleanly on cancel without leaking late chunks', async () => {
    const bus = new EventBus();
    const orch = new WorkflowOrchestrator(bus, { handoffDelayMs: 0, walkDelayMs: 0 });
    const dev = createSeededOffices('en').find((o) => o.templateKey === 'dev-squad')!;

    const lateChunkRef: { fn?: (delta: string) => void } = {};
    const slowRunner: AgentRunner = {
      async run(input: AgentRunInput, onChunk: (delta: string) => void) {
        onChunk('partial ');
        lateChunkRef.fn = onChunk;
        return new Promise((resolve, reject) => {
          const timer = setTimeout(() => resolve({ text: 'partial done' }), 500);
          input.signal.addEventListener('abort', () => {
            clearTimeout(timer);
            reject(new DOMException('Aborted', 'AbortError'));
          });
        });
      },
    };

    const runPromise = orch.start(dev, 'Build cache', slowRunner, 'real', 'en');
    await new Promise((r) => setTimeout(r, 20));

    await expect(orch.start(dev, 'Second task', slowRunner, 'real', 'en')).rejects.toThrow(
      /already active/i
    );

    orch.cancel();
    await runPromise;

    const outputAtCancel = orch.getRun()?.steps[0].output;
    // Simulate a late chunk callback firing after cancel
    lateChunkRef.fn?.('STALE CHUNK');
    expect(orch.getRun()?.status).toBe('cancelled');
    expect(orch.getRun()?.steps[0].status).toBe('cancelled');
    expect(orch.getRun()?.steps[0].output).toBe(outputAtCancel);
  });

  it('clearRun() cancels paused waiting_approval runs and detached historical error runs do not retry', async () => {
    const bus = new EventBus();
    const orch = new WorkflowOrchestrator(bus, { handoffDelayMs: 0, walkDelayMs: 0 });
    const dev = createSeededOffices('es').find((o) => o.templateKey === 'dev-squad')!;
    const runner = new DemoAgentRunner({ chunkDelayMs: 0 });

    await orch.start(dev, 'Crear cache', runner, 'demo', 'es');
    expect(orch.getRun()?.status).toBe('waiting_approval');
    expect(orch.canRetryCurrentStep()).toBe(false);

    // Loading a historical error run cancels paused run and marks retry disabled
    const historicalError = {
      ...orch.getRun()!,
      id: 'hist-err',
      status: 'error' as const,
      steps: orch.getRun()!.steps.map((s, i) =>
        i === 0 ? { ...s, status: 'error' as const, errorMessage: 'Old failure' } : s
      ),
    };
    orch.loadHistoricalRun(historicalError);
    expect(orch.getRun()?.id).toBe('hist-err');
    expect(orch.canRetryCurrentStep()).toBe(false);

    // clearRun resets run to null cleanly
    orch.clearRun();
    expect(orch.getRun()).toBeNull();
  });

  it('handles runner errors and allows single-step retry without losing prior approved steps', async () => {
    const bus = new EventBus();
    const orch = new WorkflowOrchestrator(bus, { handoffDelayMs: 0, walkDelayMs: 0 });
    const dev = createSeededOffices('en').find((o) => o.templateKey === 'dev-squad')!;
    // Disable approval pause so step 0 auto-advances to step 1
    const noApprovalOffice = {
      ...dev,
      agents: dev.agents.map((a) => ({ ...a, requireApproval: false })),
    };

    let step1Attempts = 0;
    const flakyRunner: AgentRunner = {
      async run(input, onChunk) {
        if (input.agent.id === noApprovalOffice.agents[1].id && step1Attempts === 0) {
          step1Attempts++;
          throw new Error('Upstream 502 error');
        }
        const text = `Output from ${input.agent.role}`;
        onChunk(text);
        return { text, usage: { inputTokens: 10, outputTokens: 20 } };
      },
    };

    await orch.start(noApprovalOffice, 'Fix auth bug', flakyRunner, 'real', 'en');
    expect(orch.getRun()?.status).toBe('error');
    expect(orch.getRun()?.steps[0].status).toBe('approved');
    expect(orch.getRun()?.steps[1].status).toBe('error');
    expect(orch.getRun()?.steps[1].errorMessage).toContain('502');

    await orch.retryCurrentStep();
    expect(orch.getRun()?.status).toBe('completed');
    expect(orch.getRun()?.steps[0].output).toContain('Architect');
    expect(orch.getRun()?.steps.every((s) => s.status === 'approved')).toBe(true);
  });

  it('DemoAgentRunner generates contextual fallback for custom prompts and newly hired agents', async () => {
    const runner = new DemoAgentRunner({ chunkDelayMs: 0 });
    const dev = createSeededOffices('es').find((o) => o.templateKey === 'dev-squad')!;
    const hired = {
      ...dev.agents[0],
      id: 'custom-sec',
      name: 'SecBot',
      role: 'Security Auditor',
      deskSlot: 3 as const,
      order: 3,
    };
    let streamed = '';
    const res = await runner.run(
      {
        office: dev,
        agent: hired,
        prompt: 'Auditar webhook de pagos',
        previousSteps: [],
        locale: 'es',
        signal: new AbortController().signal,
      },
      (d) => {
        streamed += d;
      }
    );
    expect(streamed).toContain('Auditar webhook de pagos');
    expect(streamed).toContain('Security Auditor');
    expect(res.text).toBe(streamed);
  });
});
