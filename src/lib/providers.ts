import type { AgentConfig, OfficeConfig, ProviderId } from '@/lib/types';

export interface ProviderModelOption {
  id: string;
  label: string;
}

export interface ProviderMeta {
  id: ProviderId;
  name: string;
  defaultModel: string;
  keyPlaceholder: string;
  models: ProviderModelOption[];
}

export const PROVIDER_CATALOG: Record<ProviderId, ProviderMeta> = {
  google: {
    id: 'google',
    name: 'Google Gemini',
    defaultModel: 'gemini-3.8-flash',
    keyPlaceholder: 'AIza...',
    models: [
      { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (Fast)' },
      { id: 'gemini-4-neon', label: 'Gemini 4 Neon' },
      { id: 'gemini-4-argon', label: 'Gemini 4 Argon' },
    ],
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    defaultModel: 'gpt-5.4-mini',
    keyPlaceholder: 'sk-...',
    models: [
      { id: 'gpt-5.4-mini', label: 'GPT-5.4 Mini (Fast)' },
      { id: 'gpt-5.4', label: 'GPT-5.4' },
      { id: 'gpt-5.4-nano', label: 'GPT-5.4 Nano (Ultra-fast)' },
    ],
  },
  anthropic: {
    id: 'anthropic',
    name: 'Anthropic Claude',
    defaultModel: 'claude-sonnet-4-6',
    keyPlaceholder: 'sk-ant-...',
    models: [
      { id: 'claude-sonnet-4-6', label: 'Claude Sonnet 4.6' },
      { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5' },
      { id: 'claude-opus-5-5', label: 'Claude Opus 5.5' },
    ],
  },
};

export const PROVIDER_LIST: ProviderMeta[] = [
  PROVIDER_CATALOG.google,
  PROVIDER_CATALOG.openai,
  PROVIDER_CATALOG.anthropic,
];

export function resolveAgentModel(
  office: OfficeConfig,
  agent: AgentConfig
): { provider: ProviderId; model: string } {
  const provider = agent.provider ?? office.defaultProvider;
  const model =
    agent.model?.trim() ||
    (agent.provider && agent.provider !== office.defaultProvider
      ? PROVIDER_CATALOG[agent.provider].defaultModel
      : office.defaultModel);
  return { provider, model };
}
