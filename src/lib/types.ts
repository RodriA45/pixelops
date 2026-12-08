export type Locale = 'es' | 'en';

export type SceneId = 'tower' | 'studio' | 'loft';

export type ThemeMode = 'dark' | 'light';

export type ProviderId = 'google' | 'openai' | 'anthropic';

export type DeskSlot = 0 | 1 | 2 | 3 | 4 | 5;

export type AvatarId = 'cobalt' | 'amber' | 'emerald' | 'rose' | 'violet' | 'slate';

export type RunMode = 'demo' | 'real';

export type AgentStatus =
  | 'idle'
  | 'walking_to_desk'
  | 'working'
  | 'waiting_approval'
  | 'handoff'
  | 'completed'
  | 'error';

export interface AgentConfig {
  id: string;
  name: string;
  role: string;
  deskSlot: DeskSlot;
  avatarId: AvatarId;
  systemPrompt: string;
  provider?: ProviderId;
  model?: string;
  requireApproval: boolean;
  order: number;
}

export type OfficeTemplateKey =
  | 'creative-studio'
  | 'business-launch'
  | 'life-planner'
  | 'research-studio'
  | 'dev-squad'
  | 'custom';

export interface OfficeConfig {
  id: string;
  name: string;
  description: string;
  templateKey?: OfficeTemplateKey;
  defaultProvider: ProviderId;
  defaultModel: string;
  agents: AgentConfig[];
  createdAt: string;
  updatedAt: string;
}

export type StepStatus = 'pending' | 'running' | 'waiting_approval' | 'approved' | 'cancelled' | 'error';

export interface TokenUsage {
  inputTokens?: number;
  outputTokens?: number;
}

export interface StepExecution {
  agentId: string;
  agentName: string;
  agentRole: string;
  status: StepStatus;
  output: string;
  revisionCount: number;
  feedbackHistory: string[];
  startedAt?: string;
  finishedAt?: string;
  usage?: TokenUsage;
  errorMessage?: string;
}

export type WorkflowRunStatus = 'running' | 'waiting_approval' | 'completed' | 'cancelled' | 'error';

export interface WorkflowRun {
  id: string;
  officeId: string;
  officeName: string;
  mode: RunMode;
  prompt: string;
  status: WorkflowRunStatus;
  steps: StepExecution[];
  createdAt: string;
  finishedAt?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  mode?: RunMode;
  usage?: TokenUsage;
}

export type KanbanColumnId = 'backlog' | 'in_progress' | 'review' | 'done';
export type TaskPriority = 'high' | 'medium' | 'low';

export interface KanbanTask {
  id: string;
  officeId: string;
  title: string;
  prompt: string;
  column: KanbanColumnId;
  priority: TaskPriority;
  assigneeAgentId?: string;
  linkedRunId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProviderKeyMap {
  google?: string;
  openai?: string;
  anthropic?: string;
}

export interface ProviderEnvStatus {
  google: boolean;
  openai: boolean;
  anthropic: boolean;
}

export type OfficeEvent =
  | { type: 'run_started'; runId: string; prompt: string; officeId: string }
  | { type: 'agent_walking'; runId: string; agentId: string; deskSlot: DeskSlot }
  | { type: 'agent_working'; runId: string; agentId: string }
  | { type: 'agent_chunk'; runId: string; agentId: string; delta: string; text: string }
  | { type: 'agent_waiting_approval'; runId: string; agentId: string }
  | { type: 'agent_handoff'; runId: string; fromAgentId: string; toAgentId: string; toDeskSlot: DeskSlot }
  | { type: 'agent_completed'; runId: string; agentId: string }
  | { type: 'agent_error'; runId: string; agentId: string; message: string }
  | { type: 'agent_chat_reply'; agentId: string; phase: 'start' | 'done' }
  | { type: 'run_completed'; runId: string }
  | { type: 'run_cancelled'; runId: string };
