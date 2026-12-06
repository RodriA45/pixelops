import { resolveAgentModel } from '@/lib/providers';
import type {
  AgentConfig,
  ChatMessage,
  Locale,
  OfficeConfig,
  ProviderId,
  RunMode,
  TokenUsage,
} from '@/lib/types';

export interface AgentChatInput {
  office: OfficeConfig;
  agent: AgentConfig;
  messages: ChatMessage[];
  latestOutput?: string;
  locale: Locale;
  mode: RunMode;
  getApiKey: (provider: ProviderId) => string | undefined;
  signal: AbortSignal;
}

export interface AgentChatResult {
  text: string;
  usage?: TokenUsage;
}

function buildDemoChatReply(input: AgentChatInput): string {
  const { agent, messages, latestOutput, locale } = input;
  const lastUser = [...messages].reverse().find((m) => m.role === 'user')?.content.trim() ?? '';
  const lower = lastUser.toLowerCase();

  const hasLatest = Boolean(latestOutput && latestOutput.trim().length > 0);
  const snippet = hasLatest
    ? latestOutput!.trim().split('\n').slice(0, 5).join('\n')
    : '';

  if (locale === 'es') {
    if (lower.includes('resum') && hasLatest) {
      return `Acá tenés un resumen rápido de mi último entregable como **${agent.role}**:\n\n${snippet}\n\n- **Siguiente paso sugerido:** Validá si querés ajustar algún supuesto antes de pasarlo al resto del equipo.`;
    }
    if (lower.includes('riesg') || lower.includes('edge') || lower.includes('borde')) {
      return `Desde mi rol (**${agent.role}**), los 3 riesgos principales que vigilaría para _"${lastUser.slice(0, 80)}"_ son:\n\n1. **Casos borde de entrada:** Validar límites, valores vacíos y concurrencia desde el inicio.\n2. **Acoplamiento oculto:** Mantener contratos claros para poder cambiar la implementación sin romper al siguiente agente.\n3. **Observabilidad:** Dejar errores explícitos y fáciles de depurar.\n\nSi querés, podés usar **Lanzar como misión** abajo para que todo el equipo lo implemente.`;
    }
    if (lower.includes('ejemplo') || lower.includes('código') || lower.includes('codigo')) {
      return `Te dejo un ejemplo directo alineado con **${agent.role}**:\n\n\`\`\`ts\nexport interface TaskChecklistItem {\n  id: string;\n  owner: '${agent.name}';\n  verified: boolean;\n}\n\nexport function verifyStep(item: TaskChecklistItem): boolean {\n  return item.id.trim().length > 0 && item.verified;\n}\n\`\`\`\n\n¿Querés que lo adaptemos a tu caso exacto o lo lanzamos como misión al equipo?`;
    }
    return `Soy **${agent.name}** (${agent.role}). Sobre _"${lastUser.slice(0, 90)}"_:\n\n- **Enfoque:** Conviene partir el problema en un contrato mínimo verificable y probar los casos límite primero.\n${hasLatest ? `- **Contexto reciente:** Ya tengo mi último entregable en esta oficina (${latestOutput!.trim().length} caracteres) listo para iterar encima.\n` : ''}- **Tip:** Hacé clic en **Lanzar como misión** si querés que pasemos esto por todo el pipeline.\n\n> _Chat 1-a-1 en Modo Demo — cargá una API Key para conversar directo con ${resolveAgentModel(input.office, agent).model}._`;
  }

  if (lower.includes('summar') && hasLatest) {
    return `Here is a quick summary of my latest **${agent.role}** deliverable:\n\n${snippet}\n\n- **Recommended next step:** Let me know what constraints you want adjusted before handing it off.`;
  }
  if (lower.includes('risk') || lower.includes('edge')) {
    return `From my **${agent.role}** perspective, the top 3 risks for _"${lastUser.slice(0, 80)}"_ are:\n\n1. **Boundary inputs:** Guard empty, negative, or out-of-order states early.\n2. **Tight coupling:** Keep interfaces explicit so downstream teammates stay decoupled.\n3. **Observability:** Emit structured errors and actionable metrics.\n\nClick **Launch as mission** below whenever you want the full squad to execute this.`;
  }
  if (lower.includes('example') || lower.includes('code')) {
    return `Here is a concise example from **${agent.role}**:\n\n\`\`\`ts\nexport interface TaskChecklistItem {\n  id: string;\n  owner: '${agent.name}';\n  verified: boolean;\n}\n\nexport function verifyStep(item: TaskChecklistItem): boolean {\n  return item.id.trim().length > 0 && item.verified;\n}\n\`\`\`\n\nWant me to tailor this further or send it as a squad mission?`;
  }
  return `**${agent.name}** (${agent.role}) here. Regarding _"${lastUser.slice(0, 90)}"_:\n\n- **Approach:** Start with a minimal, typed contract and lock down edge cases before scaling.\n${hasLatest ? `- **Latest context:** My recent deliverable (${latestOutput!.trim().length} chars) is already loaded in context.\n` : ''}- **Tip:** Use **Launch as mission** to run this across all agents in the 3D office.\n\n> _1-on-1 Demo Mode — add an API Key to chat live with ${resolveAgentModel(input.office, agent).model}._`;
}

function delayAbortable(ms: number, signal: AbortSignal): Promise<void> {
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

export async function runDemoAgentChat(
  input: AgentChatInput,
  onChunk: (delta: string) => void,
  options?: { chunkDelayMs?: number; chunkSize?: number }
): Promise<AgentChatResult> {
  const fullText = buildDemoChatReply(input);
  const chunkDelayMs = options?.chunkDelayMs ?? 16;
  const chunkSize = options?.chunkSize ?? 18;
  let offset = 0;

  while (offset < fullText.length) {
    if (input.signal.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    const delta = fullText.slice(offset, offset + chunkSize);
    offset += chunkSize;
    onChunk(delta);
    await delayAbortable(chunkDelayMs, input.signal);
  }

  return {
    text: fullText,
    usage: {
      inputTokens: Math.max(40, Math.round(input.agent.systemPrompt.length / 4)),
      outputTokens: Math.max(40, Math.round(fullText.length / 4)),
    },
  };
}

export async function runApiAgentChat(
  input: AgentChatInput,
  onChunk: (delta: string) => void,
  fetchImpl: typeof fetch = fetch
): Promise<AgentChatResult> {
  const { provider, model } = resolveAgentModel(input.office, input.agent);
  const apiKey = input.getApiKey(provider)?.trim();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers['x-provider-api-key'] = apiKey;
  }

  const contextAddon = input.latestOutput?.trim()
    ? input.locale === 'es'
      ? `\n\nContexto de tu último entregable en esta oficina:\n${input.latestOutput.trim().slice(0, 6000)}`
      : `\n\nContext from your latest deliverable in this office:\n${input.latestOutput.trim().slice(0, 6000)}`
    : '';

  const payloadMessages = input.messages
    .filter((m) => m.content.trim().length > 0)
    .slice(-20)
    .map((m) => ({
      role: m.role,
      content: m.content,
    }));

  const res = await fetchImpl('/api/agent/chat', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      provider,
      model,
      systemPrompt: `${input.agent.systemPrompt}${contextAddon}`,
      messages: payloadMessages,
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
      // Ignore parse failure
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

  const processLine = (rawLine: string) => {
    const line = rawLine.trim();
    if (!line) return;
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
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const rawLine of lines) processLine(rawLine);
  }

  if (buffer.trim()) processLine(buffer);
  return { text: fullText, usage };
}
