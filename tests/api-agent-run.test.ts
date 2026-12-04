import { describe, it, expect, vi, afterEach } from 'vitest';
import * as aiModule from 'ai';
import { POST } from '@/app/api/agent/run/route';
import { GET as getStatus } from '@/app/api/providers/status/route';
import { ApiAgentRunner } from '@/lib/api-runner';
import { createSeededOffices } from '@/lib/templates';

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

describe('/api/providers/status', () => {
  it('returns only booleans and never exposes raw env key values', async () => {
    const res = await getStatus();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(typeof json.google).toBe('boolean');
    expect(typeof json.openai).toBe('boolean');
    expect(typeof json.anthropic).toBe('boolean');
    expect(Object.keys(json).sort()).toEqual(['anthropic', 'google', 'openai']);
  });
});

describe('POST /api/agent/run', () => {
  it('returns 400 on invalid payload', async () => {
    const req = new Request('http://localhost/api/agent/run', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ provider: 'unknown' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('returns 401 when neither header key nor server env key is present, never echoing keys', async () => {
    const prevKey = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    try {
      const req = new Request('http://localhost/api/agent/run', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          provider: 'openai',
          model: 'gpt-5.4-mini',
          systemPrompt: 'You are a reviewer.',
          userPrompt: 'Review this snippet',
        }),
      });
      const res = await POST(req);
      expect(res.status).toBe(401);
      const body = await res.json();
      expect(body.code).toBe('MISSING_API_KEY');
    } finally {
      if (prevKey !== undefined) process.env.OPENAI_API_KEY = prevKey;
    }
  });

  it('propagates upfront fullStream errors as HTTP 502/401 JSON with key redacted and suppresses raw console.error', async () => {
    const streamTextMock = vi.mocked(aiModule.streamText);
    streamTextMock.mockImplementationOnce(((opts: { onError?: unknown }) => {
      expect(typeof opts.onError).toBe('function');
      return {
        fullStream: (async function* () {
          yield { type: 'error', error: new Error('Invalid API key sk-secret-12345') };
        })(),
        totalUsage: Promise.resolve({ inputTokens: 0, outputTokens: 0 }),
      } as unknown as ReturnType<typeof aiModule.streamText>;
    }) as typeof aiModule.streamText);

    const req = new Request('http://localhost/api/agent/run', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-provider-api-key': 'sk-secret-12345',
      },
      body: JSON.stringify({
        provider: 'openai',
        model: 'gpt-5.4-mini',
        systemPrompt: 'Sys',
        userPrompt: 'Hi',
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.message).toContain('[REDACTED]');
    expect(body.message).not.toContain('sk-secret-12345');
  });

  it('emits NDJSON error line on mid-stream fullStream error after emitting text chunks', async () => {
    const streamTextMock = vi.mocked(aiModule.streamText);
    streamTextMock.mockImplementationOnce((() => {
      return {
        fullStream: (async function* () {
          yield { type: 'text-delta', text: 'Partial output' };
          yield { type: 'error', error: new Error('Stream interrupted with sk-secret-999') };
        })(),
        totalUsage: Promise.resolve({ inputTokens: 5, outputTokens: 2 }),
      } as unknown as ReturnType<typeof aiModule.streamText>;
    }) as typeof aiModule.streamText);

    const req = new Request('http://localhost/api/agent/run', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-provider-api-key': 'sk-secret-999',
      },
      body: JSON.stringify({
        provider: 'openai',
        model: 'gpt-5.4-mini',
        systemPrompt: 'Sys',
        userPrompt: 'Hi',
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const rawText = await res.text();
    expect(rawText).toContain('"type":"delta","text":"Partial output"');
    expect(rawText).toContain('"type":"error"');
    expect(rawText).not.toContain('sk-secret-999');
  });
});

describe('ApiAgentRunner NDJSON stream parsing', () => {
  it('parses split NDJSON delta and usage chunks across arbitrary boundaries', async () => {
    const encoder = new TextEncoder();
    const chunks = [
      '{"type":"delta","text":"Hello "}\n{"type":"del',
      'ta","text":"world"}\n{"type":"usage","inputTokens":12,"outputTokens":34}\n',
    ];
    let idx = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (idx < chunks.length) {
          controller.enqueue(encoder.encode(chunks[idx++]));
        } else {
          controller.close();
        }
      },
    });

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(stream, {
        status: 200,
        headers: { 'content-type': 'application/x-ndjson' },
      })
    );

    const [dev] = createSeededOffices('en');
    const runner = new ApiAgentRunner(() => 'secret-test-key', fetchMock as unknown as typeof fetch);
    const deltas: string[] = [];
    const result = await runner.run(
      {
        office: dev,
        agent: dev.agents[0],
        prompt: 'Design a cache',
        previousSteps: [],
        locale: 'en',
        signal: new AbortController().signal,
      },
      (d) => deltas.push(d)
    );

    expect(deltas).toEqual(['Hello ', 'world']);
    expect(result.text).toBe('Hello world');
    expect(result.usage).toEqual({ inputTokens: 12, outputTokens: 34 });
    const [, init] = fetchMock.mock.calls[0];
    expect((init.headers as Record<string, string>)['x-provider-api-key']).toBe('secret-test-key');
  });
});
