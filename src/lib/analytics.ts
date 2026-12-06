import { PROVIDER_CATALOG, resolveAgentModel } from '@/lib/providers';
import type {
  AvatarId,
  KanbanTask,
  OfficeConfig,
  ProviderId,
  WorkflowRun,
} from '@/lib/types';

export interface AgentAnalyticsRow {
  agentId: string;
  name: string;
  role: string;
  avatarId: AvatarId;
  stepsCompleted: number;
  tokens: number;
  revisions: number;
  avgDurationSec: number;
}

export interface ProviderBreakdownRow {
  provider: ProviderId;
  label: string;
  count: number;
  tokens: number;
}

export interface OfficeAnalyticsSummary {
  totalRuns: number;
  completedRuns: number;
  errorRuns: number;
  successRatePct: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  avgDurationSec: number;
  totalRevisions: number;
  tasksDone: number;
  tasksOpen: number;
  totalChatMessages: number;
  agentStats: AgentAnalyticsRow[];
  modeBreakdown: { demo: number; real: number };
  providerBreakdown: ProviderBreakdownRow[];
  recentRuns: WorkflowRun[];
}

/** Rough blended per-1M token pricing for client-side telemetry estimates */
function getPricingPerMillion(
  provider: ProviderId,
  model: string
): { input: number; output: number } {
  const m = model.toLowerCase();
  if (m.includes('nano')) return { input: 0.1, output: 0.4 };
  if (m.includes('flash') || m.includes('mini')) return { input: 0.15, output: 0.6 };
  if (m.includes('opus')) return { input: 15, output: 75 };
  if (m.includes('sonnet')) return { input: 3, output: 15 };
  if (provider === 'openai') return { input: 2.5, output: 10 };
  if (provider === 'anthropic') return { input: 3, output: 15 };
  return { input: 1.25, output: 5 };
}

export function estimateCostUsd(
  provider: ProviderId,
  model: string,
  inputTokens: number,
  outputTokens: number
): number {
  const price = getPricingPerMillion(provider, model);
  return (inputTokens / 1_000_000) * price.input + (outputTokens / 1_000_000) * price.output;
}

export function computeOfficeAnalytics(
  office: OfficeConfig,
  runs: WorkflowRun[],
  activeRun: WorkflowRun | null,
  tasks: KanbanTask[],
  totalChatMessages: number
): OfficeAnalyticsSummary {
  const byId = new Map<string, WorkflowRun>();
  if (activeRun && activeRun.officeId === office.id) {
    byId.set(activeRun.id, activeRun);
  }
  for (const r of runs) {
    if (r.officeId === office.id && !byId.has(r.id)) {
      byId.set(r.id, r);
    }
  }

  const officeRuns = Array.from(byId.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const totalRuns = officeRuns.length;
  const completedRuns = officeRuns.filter((r) => r.status === 'completed').length;
  const errorRuns = officeRuns.filter((r) => r.status === 'error').length;
  const successRatePct = totalRuns > 0 ? Math.round((completedRuns / totalRuns) * 100) : 0;

  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let estimatedCostUsd = 0;
  let totalRevisions = 0;
  let durationSumSec = 0;
  let durationCount = 0;

  const modeBreakdown = { demo: 0, real: 0 };
  const agentMap = new Map<
    string,
    {
      agentId: string;
      name: string;
      role: string;
      avatarId: AvatarId;
      stepsCompleted: number;
      tokens: number;
      revisions: number;
      durationSumSec: number;
      durationCount: number;
    }
  >();

  for (const agent of office.agents) {
    agentMap.set(agent.id, {
      agentId: agent.id,
      name: agent.name,
      role: agent.role,
      avatarId: agent.avatarId,
      stepsCompleted: 0,
      tokens: 0,
      revisions: 0,
      durationSumSec: 0,
      durationCount: 0,
    });
  }

  const providerCounts = new Map<ProviderId, { count: number; tokens: number }>([
    ['google', { count: 0, tokens: 0 }],
    ['openai', { count: 0, tokens: 0 }],
    ['anthropic', { count: 0, tokens: 0 }],
  ]);

  const officeAgentById = new Map(office.agents.map((a) => [a.id, a]));

  for (const run of officeRuns) {
    if (run.mode === 'demo') modeBreakdown.demo += 1;
    else modeBreakdown.real += 1;

    if (run.createdAt && run.finishedAt) {
      const sec = Math.max(
        0,
        (new Date(run.finishedAt).getTime() - new Date(run.createdAt).getTime()) / 1000
      );
      if (Number.isFinite(sec)) {
        durationSumSec += sec;
        durationCount += 1;
      }
    }

    for (const step of run.steps) {
      const inTok = step.usage?.inputTokens ?? 0;
      const outTok = step.usage?.outputTokens ?? 0;
      const stepTokens = inTok + outTok;

      totalInputTokens += inTok;
      totalOutputTokens += outTok;
      totalRevisions += step.revisionCount;

      const agentCfg = officeAgentById.get(step.agentId);
      const resolved = agentCfg
        ? resolveAgentModel(office, agentCfg)
        : { provider: office.defaultProvider, model: office.defaultModel };

      if (run.mode === 'real' && stepTokens > 0) {
        estimatedCostUsd += estimateCostUsd(resolved.provider, resolved.model, inTok, outTok);
      }

      const provAgg = providerCounts.get(resolved.provider);
      if (provAgg && step.output.trim().length > 0) {
        provAgg.count += 1;
        provAgg.tokens += stepTokens;
      }

      const row =
        agentMap.get(step.agentId) ??
        (() => {
          const created = {
            agentId: step.agentId,
            name: step.agentName,
            role: step.agentRole,
            avatarId: 'cobalt' as AvatarId,
            stepsCompleted: 0,
            tokens: 0,
            revisions: 0,
            durationSumSec: 0,
            durationCount: 0,
          };
          agentMap.set(step.agentId, created);
          return created;
        })();

      if (step.status === 'approved') {
        row.stepsCompleted += 1;
      }
      row.tokens += stepTokens;
      row.revisions += step.revisionCount;
      if (step.startedAt && step.finishedAt) {
        const sec = Math.max(
          0,
          (new Date(step.finishedAt).getTime() - new Date(step.startedAt).getTime()) / 1000
        );
        if (Number.isFinite(sec)) {
          row.durationSumSec += sec;
          row.durationCount += 1;
        }
      }
    }
  }

  const agentStats: AgentAnalyticsRow[] = Array.from(agentMap.values())
    .map((r) => ({
      agentId: r.agentId,
      name: r.name,
      role: r.role,
      avatarId: r.avatarId,
      stepsCompleted: r.stepsCompleted,
      tokens: r.tokens,
      revisions: r.revisions,
      avgDurationSec:
        r.durationCount > 0 ? Math.round((r.durationSumSec / r.durationCount) * 10) / 10 : 0,
    }))
    .sort((a, b) => b.tokens - a.tokens || b.stepsCompleted - a.stepsCompleted);

  const providerBreakdown: ProviderBreakdownRow[] = (
    ['google', 'openai', 'anthropic'] as ProviderId[]
  ).map((p) => ({
    provider: p,
    label: PROVIDER_CATALOG[p].name,
    count: providerCounts.get(p)?.count ?? 0,
    tokens: providerCounts.get(p)?.tokens ?? 0,
  }));

  const tasksDone = tasks.filter((t) => t.column === 'done').length;
  const tasksOpen = tasks.length - tasksDone;

  return {
    totalRuns,
    completedRuns,
    errorRuns,
    successRatePct,
    totalInputTokens,
    totalOutputTokens,
    totalTokens: totalInputTokens + totalOutputTokens,
    estimatedCostUsd: Math.round(estimatedCostUsd * 10000) / 10000,
    avgDurationSec:
      durationCount > 0 ? Math.round((durationSumSec / durationCount) * 10) / 10 : 0,
    totalRevisions,
    tasksDone,
    tasksOpen,
    totalChatMessages,
    agentStats,
    modeBreakdown,
    providerBreakdown,
    recentRuns: officeRuns.slice(0, 6),
  };
}
