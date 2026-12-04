import { NextResponse } from 'next/server';
import { streamText } from 'ai';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { z } from 'zod';
import type { ProviderId } from '@/lib/types';

const runRequestSchema = z.object({
  provider: z.enum(['google', 'openai', 'anthropic']),
  model: z.string().trim().min(1).max(120),
  systemPrompt: z.string().trim().min(1).max(16_000),
  userPrompt: z.string().trim().min(1).max(48_000),
});

function resolveServerEnvKey(provider: ProviderId): string | undefined {
  switch (provider) {
    case 'google':
      return process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
    case 'openai':
      return process.env.OPENAI_API_KEY?.trim();
    case 'anthropic':
      return process.env.ANTHROPIC_API_KEY?.trim();
  }
}

function createLanguageModel(provider: ProviderId, modelId: string, apiKey: string) {
  switch (provider) {
    case 'google': {
      const google = createGoogleGenerativeAI({ apiKey });
      return google(modelId);
    }
    case 'openai': {
      const openai = createOpenAI({ apiKey });
      return openai(modelId);
    }
    case 'anthropic': {
      const anthropic = createAnthropic({ apiKey });
      return anthropic(modelId);
    }
  }
}

function sanitizeErrorMessage(err: unknown, apiKey: string): string {
  const raw = err instanceof Error ? err.message : 'Upstream AI provider error.';
  if (!apiKey) return raw;
  return raw.split(apiKey).join('[REDACTED]');
}

function getUpstreamErrorStatus(err: unknown): number {
  const statusCode =
    typeof err === 'object' && err !== null && 'statusCode' in err
      ? Number((err as { statusCode?: unknown }).statusCode)
      : NaN;
  if (statusCode === 401 || statusCode === 403) return 401;
  return 502;
}

export async function POST(req: Request): Promise<Response> {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json(
      { code: 'INVALID_JSON', message: 'Invalid JSON request body.' },
      { status: 400 }
    );
  }

  const parsed = runRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        code: 'INVALID_PAYLOAD',
        message: parsed.error.issues.map((i) => i.message).join('; '),
      },
      { status: 400 }
    );
  }

  const { provider, model, systemPrompt, userPrompt } = parsed.data;
  const headerKey = req.headers.get('x-provider-api-key')?.trim();
  const apiKey = headerKey || resolveServerEnvKey(provider);

  if (!apiKey) {
    return NextResponse.json(
      {
        code: 'MISSING_API_KEY',
        message: `Missing API key for provider "${provider}". Add your key in API Keys settings or switch to Demo Mode.`,
      },
      { status: 401 }
    );
  }

  const encoder = new TextEncoder();

  try {
    const languageModel = createLanguageModel(provider, model, apiKey);
    const result = streamText({
      model: languageModel,
      system: systemPrompt,
      prompt: userPrompt,
      abortSignal: req.signal,
      // Suppress default console.error so raw provider errors/keys are never logged
      onError: () => {},
    });

    const iterator = result.fullStream[Symbol.asyncIterator]();
    let firstTextDelta: string | null = null;
    let streamFinishedUpfront = false;

    // Pull until we see either the first text chunk, an upfront error, or stream end
    while (true) {
      const next = await iterator.next();
      if (next.done) {
        streamFinishedUpfront = true;
        break;
      }
      const part = next.value;
      if (part.type === 'error') {
        const message = sanitizeErrorMessage(part.error, apiKey);
        const status = getUpstreamErrorStatus(part.error);
        return NextResponse.json({ code: 'PROVIDER_ERROR', message }, { status });
      }
      if (part.type === 'text-delta' && part.text) {
        firstTextDelta = part.text;
        break;
      }
    }

    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          if (firstTextDelta) {
            controller.enqueue(
              encoder.encode(`${JSON.stringify({ type: 'delta', text: firstTextDelta })}\n`)
            );
          }

          let streamErrored = false;
          if (!streamFinishedUpfront) {
            while (true) {
              const next = await iterator.next();
              if (next.done) break;
              const part = next.value;
              if (part.type === 'text-delta' && part.text) {
                controller.enqueue(
                  encoder.encode(`${JSON.stringify({ type: 'delta', text: part.text })}\n`)
                );
              } else if (part.type === 'error') {
                streamErrored = true;
                const message = sanitizeErrorMessage(part.error, apiKey);
                controller.enqueue(
                  encoder.encode(`${JSON.stringify({ type: 'error', message })}\n`)
                );
                break;
              }
            }
          }

          if (!streamErrored) {
            const usage = await result.totalUsage;
            controller.enqueue(
              encoder.encode(
                `${JSON.stringify({
                  type: 'usage',
                  inputTokens: usage?.inputTokens,
                  outputTokens: usage?.outputTokens,
                })}\n`
              )
            );
          }
          controller.close();
        } catch (err) {
          if (req.signal.aborted) {
            controller.close();
            return;
          }
          const message = sanitizeErrorMessage(err, apiKey);
          controller.enqueue(
            encoder.encode(`${JSON.stringify({ type: 'error', message })}\n`)
          );
          controller.close();
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'application/x-ndjson; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
      },
    });
  } catch (err) {
    const message = sanitizeErrorMessage(err, apiKey);
    const status = getUpstreamErrorStatus(err);
    return NextResponse.json({ code: 'PROVIDER_ERROR', message }, { status });
  }
}
