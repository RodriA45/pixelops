import type { ProviderId, TokenUsage } from '@/lib/types';
import { resolveAgentModel } from '@/lib/providers';
import type { AgentRunInput, AgentRunResult, AgentRunner } from '@/lib/runner';

function buildAgentUserPrompt(input: AgentRunInput): string {
  const sections: string[] = [];

  sections.push(
    input.locale === 'es'
      ? `### Misión del usuario\n${input.prompt}`
      : `### User mission\n${input.prompt}`
  );

  if (input.previousSteps.length > 0) {
    const header =
      input.locale === 'es'
        ? '### Entregables previos aprobados del equipo'
        : '### Approved deliverables from previous teammates';
    const bodies = input.previousSteps.map(
      (s) => `#### ${s.agentName} (${s.agentRole})\n${s.output}`
    );
    sections.push(`${header}\n\n${bodies.join('\n\n')}`);
  }

  if (input.feedback?.trim()) {
    const fbHeader =
      input.locale === 'es'
        ? '### Feedback del usuario para esta revisión (incorporar obligatoriamente)'
        : '### User revision feedback (must address)';
    sections.push(`${fbHeader}\n${input.feedback.trim()}`);
  }

  return sections.join('\n\n---\n\n');
}

export class ApiAgentRunner implements AgentRunner {
  constructor(
    private readonly getApiKey: (provider: ProviderId) => string | undefined,
    private readonly fetchImpl: typeof fetch = fetch
  ) {}

  async run(input: AgentRunInput, onChunk: (delta: string) => void): Promise<AgentRunResult> {
    const { provider, model } = resolveAgentModel(input.office, input.agent);
    const apiKey = this.getApiKey(provider)?.trim();

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (apiKey) {
      headers['x-provider-api-key'] = apiKey;
    }

    const res = await this.fetchImpl('/api/agent/run', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        provider,
        model,
        systemPrompt: input.agent.systemPrompt,
        userPrompt: buildAgentUserPrompt(input),
      }),
      signal: input.signal,
    });

    if (!res.ok) {
      let message = `Request failed (${res.status})`;
      try {
        const json = await res.json();
        if (typeof json?.message === 'string') {
          message = json.message;
        }
      } catch {
        // Ignore JSON parse error on non-JSON failure
      }
      throw new Error(message);
    }

    if (!res.body) {
      throw new Error('Empty streaming response body.');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';
    let usage: TokenUsage | undefined;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;
        const parsed = JSON.parse(line) as
          | { type: 'delta'; text: string }
          | { type: 'usage'; inputTokens?: number; outputTokens?: number }
          | { type: 'error'; message: string };

        if (parsed.type === 'delta' && parsed.text) {
          fullText += parsed.text;
          onChunk(parsed.text);
        } else if (parsed.type === 'usage') {
          usage = {
            inputTokens: parsed.inputTokens,
            outputTokens: parsed.outputTokens,
          };
        } else if (parsed.type === 'error') {
          throw new Error(parsed.message || 'Upstream streaming error.');
        }
      }
    }

    const tail = buffer.trim();
    if (tail) {
      const parsed = JSON.parse(tail) as
        | { type: 'delta'; text: string }
        | { type: 'usage'; inputTokens?: number; outputTokens?: number }
        | { type: 'error'; message: string };
      if (parsed.type === 'delta' && parsed.text) {
        fullText += parsed.text;
        onChunk(parsed.text);
      } else if (parsed.type === 'usage') {
        usage = {
          inputTokens: parsed.inputTokens,
          outputTokens: parsed.outputTokens,
        };
      } else if (parsed.type === 'error') {
        throw new Error(parsed.message || 'Upstream streaming error.');
      }
    }

    return { text: fullText, usage };
  }
}
