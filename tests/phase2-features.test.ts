import { describe, it, expect, vi, afterEach } from 'vitest';
import * as aiModule from 'ai';
import { POST as chatPost } from '@/app/api/agent/chat/route';
import { computeOfficeAnalytics, estimateCostUsd } from '@/lib/analytics';
import { runDemoAgentChat } from '@/lib/chat-runner';
import { DemoAgentRunner } from '@/lib/runner';
import {
  ChatStore,
  TaskStore,
  loadWelcomeDismissed,
  saveWelcomeDismissed,
} from '@/lib/storage';
import { createSeededOffices, getExamplePrompt } from '@/lib/templates';
import type { ChatMessage, WorkflowRun } from '@/lib/types';

vi.mock('ai', async (importOriginal) => {
  const actual = await importOriginal<typeof import('ai')>();
  return {
    ...actual,
    streamText: vi.fn(actual.streamText),
  };
});

afterEach(() => {
  vi.restoreAllMocks();
});

function createMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
  };
}

describe('ChatStore persistence & thread isolation', () => {
  it('isolates threads by office+agent, caps at 40 messages, and clears cleanly', () => {
    const store = new ChatStore(createMemoryStorage());
    const batch: ChatMessage[] = Array.from({ length: 45 }, (_, i) => ({
      id: `m-${i}`,
      role: i % 2 === 0 ? 'user' : 'assistant',
      content: `Msg ${i}`,
      createdAt: new Date().toISOString(),
    }));

    const saved = store.saveThread('off-1', 'ag-1', batch);
    expect(saved).toHaveLength(40);
    expect(saved[0].id).toBe('m-5');
    expect(store.listMessages('off-1', 'ag-1')).toHaveLength(40);
    expect(store.listMessages('off-1', 'ag-2')).toEqual([]);
    expect(store.countMessagesForOffice('off-1')).toBe(40);

    store.clearThread('off-1', 'ag-1');
    expect(store.listMessages('off-1', 'ag-1')).toEqual([]);
    expect(store.countMessagesForOffice('off-1')).toBe(0);
  });
});

describe('TaskStore seeding & lifecycle', () => {
  it('seeds office tasks once, supports save/move/delete, and respects explicit empty state', () => {
    const storage = createMemoryStorage();
    const store = new TaskStore(storage);
    const [devOffice] = createSeededOffices('es');

    const seeded = store.listTasks(devOffice, 'es');
    expect(seeded.length).toBe(3);

    const added = store.saveTask({
      id: 'custom-task-1',
      officeId: devOffice.id,
      title: 'Add Playwright smoke test',
      prompt: 'Write Playwright coverage for onboarding',
      column: 'backlog',
      priority: 'high',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    expect(added).toHaveLength(4);

    const moved = store.moveTask(devOffice.id, 'custom-task-1', 'review', 'run-99');
    expect(moved.find((t) => t.id === 'custom-task-1')?.column).toBe('review');
    expect(moved.find((t) => t.id === 'custom-task-1')?.linkedRunId).toBe('run-99');

    for (const task of moved) {
      store.deleteTask(devOffice.id, task.id);
    }
    expect(store.listTasks(devOffice, 'es')).toEqual([]);
  });
});

describe('computeOfficeAnalytics', () => {
  it('computes $0 for demo runs, estimates positive cost for real runs, and builds leaderboard', () => {
    const [devOffice] = createSeededOffices('en');
    const now = Date.now();
    const demoRun: WorkflowRun = {
      id: 'run-demo',
      officeId: devOffice.id,
      officeName: devOffice.name,
      mode: 'demo',
      prompt: 'Demo prompt',
      status: 'completed',
      createdAt: new Date(now - 10_000).toISOString(),
      finishedAt: new Date(now - 4_000).toISOString(),
      steps: [
        {
          agentId: devOffice.agents[0].id,
          agentName: devOffice.agents[0].name,
          agentRole: devOffice.agents[0].role,
          status: 'approved',
          output: 'Architecture spec',
          revisionCount: 1,
          feedbackHistory: ['Add tests'],
          startedAt: new Date(now - 10_000).toISOString(),
          finishedAt: new Date(now - 7_000).toISOString(),
          usage: { inputTokens: 1000, outputTokens: 2000 },
        },
      ],
    };

    const realRun: WorkflowRun = {
      id: 'run-real',
      officeId: devOffice.id,
      officeName: devOffice.name,
      mode: 'real',
      prompt: 'Real prompt',
      status: 'completed',
      createdAt: new Date(now - 4_000).toISOString(),
      finishedAt: new Date(now).toISOString(),
      steps: [
        {
          agentId: devOffice.agents[1].id,
          agentName: devOffice.agents[1].name,
          agentRole: devOffice.agents[1].role,
          status: 'approved',
          output: 'Implementation code',
          revisionCount: 0,
          feedbackHistory: [],
          startedAt: new Date(now - 4_000).toISOString(),
          finishedAt: new Date(now).toISOString(),
          usage: { inputTokens: 100_000, outputTokens: 200_000 },
        },
      ],
    };

    const summary = computeOfficeAnalytics(devOffice, [demoRun], realRun, [], 5);
    expect(summary.totalRuns).toBe(2);
    expect(summary.completedRuns).toBe(2);
    expect(summary.successRatePct).toBe(100);
    expect(summary.totalTokens).toBe(303_000);
    expect(summary.totalRevisions).toBe(1);
    expect(summary.totalChatMessages).toBe(5);
    expect(summary.modeBreakdown).toEqual({ demo: 1, real: 1 });
    expect(summary.estimatedCostUsd).toBeGreaterThan(0);
    expect(estimateCostUsd('anthropic', 'claude-sonnet-4-6', 1_000_000, 0)).toBeCloseTo(3, 4);
    expect(summary.agentStats[0].agentId).toBe(devOffice.agents[1].id);
  });
});

describe('runDemoAgentChat & POST /api/agent/chat', () => {
  it('streams demo 1-on-1 reply referencing role and latest output', async () => {
    const [devOffice] = createSeededOffices('es');
    const chunks: string[] = [];
    const res = await runDemoAgentChat(
      {
        office: devOffice,
        agent: devOffice.agents[0],
        messages: [
          {
            id: 'u-1',
            role: 'user',
            content: 'Resumí tu último entregable',
            createdAt: new Date().toISOString(),
          },
        ],
        latestOutput: 'TokenBucketLimiter en memoria con LRU.',
        locale: 'es',
        mode: 'demo',
        getApiKey: () => undefined,
        signal: new AbortController().signal,
      },
      (d) => chunks.push(d),
      { chunkDelayMs: 0, chunkSize: 16 }
    );

    expect(chunks.join('')).toBe(res.text);
    expect(res.text).toContain('TokenBucketLimiter');
    expect(res.usage?.outputTokens).toBeGreaterThan(10);
  });

  it('validates chat payload (400), missing key (401), and redacts leaked key on upstream error', async () => {
    const badReq = new Request('http://localhost/api/agent/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ provider: 'google', messages: [] }),
    });
    expect((await chatPost(badReq)).status).toBe(400);

    const prevKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    delete process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    try {
      const noKeyReq = new Request('http://localhost/api/agent/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          provider: 'google',
          model: 'gemini-3.8-flash',
          systemPrompt: 'Architect',
          messages: [{ role: 'user', content: 'Hello' }],
        }),
      });
      expect((await chatPost(noKeyReq)).status).toBe(401);
    } finally {
      if (prevKey !== undefined) process.env.GOOGLE_GENERATIVE_AI_API_KEY = prevKey;
    }

    vi.mocked(aiModule.streamText).mockImplementationOnce((() => ({
      fullStream: (async function* () {
        yield { type: 'error', error: new Error('Rejected key secret-chat-key-123') };
      })(),
      totalUsage: Promise.resolve({ inputTokens: 0, outputTokens: 0 }),
    })) as unknown as typeof aiModule.streamText);

    const errReq = new Request('http://localhost/api/agent/chat', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-provider-api-key': 'secret-chat-key-123',
      },
      body: JSON.stringify({
        provider: 'google',
        model: 'gemini-3.8-flash',
        systemPrompt: 'Architect',
        messages: [{ role: 'user', content: 'Hello' }],
      }),
    });
    const errRes = await chatPost(errReq);
    expect(errRes.status).toBe(502);
    const json = await errRes.json();
    expect(json.message).toContain('[REDACTED]');
    expect(json.message).not.toContain('secret-chat-key-123');
  });

  it('delivers rich tailored Demo Mode deliverables for creative-studio, business-launch, and life-planner + welcome flag', async () => {
    const storage = createMemoryStorage();
    expect(loadWelcomeDismissed(storage)).toBe(false);
    saveWelcomeDismissed(storage, true);
    expect(loadWelcomeDismissed(storage)).toBe(true);

    const offices = createSeededOffices('es');
    const runner = new DemoAgentRunner({ chunkDelayMs: 0, chunkSize: 500 });
    for (const key of ['creative-studio', 'business-launch', 'life-planner'] as const) {
      const office = offices.find((o) => o.templateKey === key)!;
      const prompt = getExamplePrompt(key, 'es');
      const res = await runner.run(
        {
          office,
          agent: office.agents[0],
          prompt,
          previousSteps: [],
          locale: 'es',
          signal: new AbortController().signal,
        },
        () => {}
      );
      expect(res.text.length).toBeGreaterThan(120);
      expect(res.text).not.toContain('Modo Demo activo: conectá');
    }
  });
});
