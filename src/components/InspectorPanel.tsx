'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileText,
  Radio,
  RefreshCw,
  RotateCcw,
  Settings2,
  Trash2,
} from 'lucide-react';
import type {
  AgentConfig,
  AvatarId,
  Locale,
  OfficeConfig,
  ProviderId,
  WorkflowRun,
} from '@/lib/types';
import { t, type I18nKey } from '@/lib/i18n';
import { PROVIDER_CATALOG, PROVIDER_LIST, resolveAgentModel } from '@/lib/providers';
import { AVATAR_IDS } from '@/lib/templates';
import { AVATAR_PALETTES } from '@/lib/canvas/sprites';
import { MarkdownView } from '@/components/MarkdownView';

export type InspectorTab = 'live' | 'deliverables' | 'config';

interface InspectorPanelProps {
  office: OfficeConfig;
  locale: Locale;
  run: WorkflowRun | null;
  selectedAgentId: string | null;
  activeTab: InspectorTab;
  onTabChange: (tab: InspectorTab) => void;
  onApprove: () => void;
  onRequestRevision: (feedback: string) => void;
  onRetryStep: () => void;
  canRetryStep: boolean;
  onUpdateAgent: (agent: AgentConfig) => void;
  onMoveAgent: (agentId: string, direction: 'up' | 'down') => void;
  onRemoveAgent: (agentId: string) => void;
  onUpdateOfficeDefaults: (provider: ProviderId, model: string) => void;
}

function formatDuration(start?: string, end?: string): string {
  if (!start) return '—';
  const s = new Date(start).getTime();
  const e = end ? new Date(end).getTime() : Date.now();
  const sec = Math.max(0, Math.round((e - s) / 1000));
  return `${sec}s`;
}

function buildFinalMarkdown(run: WorkflowRun): string {
  const sections = run.steps
    .filter((s) => s.output.trim().length > 0)
    .map((s, idx) => `# ${idx + 1}. ${s.agentName} — ${s.agentRole}\n\n${s.output.trim()}`);
  return `# ${run.officeName}\n\n> **Mission:** ${run.prompt}\n\n---\n\n${sections.join('\n\n---\n\n')}`;
}

export function InspectorPanel({
  office,
  locale,
  run,
  selectedAgentId,
  activeTab,
  onTabChange,
  onApprove,
  onRequestRevision,
  onRetryStep,
  canRetryStep,
  onUpdateAgent,
  onMoveAgent,
  onRemoveAgent,
  onUpdateOfficeDefaults,
}: InspectorPanelProps) {
  const [feedback, setFeedback] = useState('');
  const [copiedFinal, setCopiedFinal] = useState(false);

  const sortedAgents = [...office.agents].sort((a, b) => a.order - b.order);
  const selectedAgent =
    office.agents.find((a) => a.id === selectedAgentId) ?? sortedAgents[0] ?? null;

  // Local draft state for Config tab — only resync when switching selected agent id
  const [draft, setDraft] = useState<AgentConfig | null>(selectedAgent);
  const selectedId = selectedAgent?.id ?? null;
  useEffect(() => {
    setDraft(selectedAgent ? { ...selectedAgent } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, office.id]);

  const activeStep = selectedAgent
    ? run?.steps.find((s) => s.agentId === selectedAgent.id)
    : undefined;

  const isWaitingForThisAgent =
    run?.status === 'waiting_approval' && activeStep?.status === 'waiting_approval';
  const isErrorOnThisAgent = run?.status === 'error' && activeStep?.status === 'error';

  const handleApproveClick = () => {
    setFeedback('');
    onApprove();
  };

  const handleRevisionClick = () => {
    onRequestRevision(feedback);
    setFeedback('');
  };

  const handleCopyFinal = async () => {
    if (!run) return;
    try {
      await navigator.clipboard.writeText(buildFinalMarkdown(run));
      setCopiedFinal(true);
      setTimeout(() => setCopiedFinal(false), 1800);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleDownloadMd = () => {
    if (!run) return;
    const md = buildFinalMarkdown(run);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pixelops-${run.officeId}-${run.id.slice(-5)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (draft) {
      onUpdateAgent(draft);
    }
  };

  const resolvedModel = selectedAgent ? resolveAgentModel(office, selectedAgent) : null;
  const agentOrderIdx = selectedAgent
    ? sortedAgents.findIndex((a) => a.id === selectedAgent.id)
    : -1;

  return (
    <div className="flex h-full min-h-[420px] flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90 shadow-xl">
      {/* Tabs */}
      <div className="grid grid-cols-3 border-b border-slate-800 bg-slate-950/60 p-1 text-xs font-medium">
        <button
          type="button"
          onClick={() => onTabChange('live')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 transition ${
            activeTab === 'live'
              ? 'bg-slate-800 text-amber-300 shadow'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Radio className="h-3.5 w-3.5" />
          <span>{t(locale, 'inspector.tabLive')}</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('deliverables')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 transition ${
            activeTab === 'deliverables'
              ? 'bg-slate-800 text-amber-300 shadow'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>{t(locale, 'inspector.tabDeliverables')}</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('config')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 transition ${
            activeTab === 'config'
              ? 'bg-slate-800 text-amber-300 shadow'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Settings2 className="h-3.5 w-3.5" />
          <span>{t(locale, 'inspector.tabConfig')}</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === 'live' && (
          <div className="flex h-full flex-col gap-3">
            {selectedAgent ? (
              <>
                {/* Agent Header Card */}
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 font-mono text-xs font-bold text-white"
                        style={{
                          backgroundColor:
                            AVATAR_PALETTES[selectedAgent.avatarId]?.shirt ?? '#3b82f6',
                        }}
                      >
                        {t(locale, 'common.desk')}
                        {selectedAgent.deskSlot + 1}
                      </span>
                      <div>
                        <div className="text-sm font-bold text-white">
                          {selectedAgent.name}{' '}
                          <span className="font-normal text-slate-400">
                            • {selectedAgent.role}
                          </span>
                        </div>
                        {resolvedModel && (
                          <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                            {PROVIDER_CATALOG[resolvedModel.provider].name} / {resolvedModel.model}
                          </div>
                        )}
                      </div>
                    </div>

                    <span className="shrink-0 rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                      {t(
                        locale,
                        `status.${activeStep ? activeStep.status : 'idle'}` as I18nKey
                      )}
                    </span>
                  </div>

                  {activeStep && (
                    <div className="mt-2.5 flex flex-wrap gap-3 border-t border-slate-800/80 pt-2 text-[11px] text-slate-400">
                      <span>
                        {t(locale, 'inspector.duration')}:{' '}
                        <strong className="text-slate-200">
                          {formatDuration(activeStep.startedAt, activeStep.finishedAt)}
                        </strong>
                      </span>
                      {activeStep.usage && (
                        <span>
                          {t(locale, 'inspector.tokens')}:{' '}
                          <strong className="text-slate-200">
                            {(activeStep.usage.inputTokens ?? 0) +
                              (activeStep.usage.outputTokens ?? 0)}
                          </strong>
                        </span>
                      )}
                      {activeStep.revisionCount > 0 && (
                        <span>
                          {t(locale, 'inspector.revisions')}:{' '}
                          <strong className="text-amber-300">{activeStep.revisionCount}</strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Error Banner */}
                {isErrorOnThisAgent && activeStep?.errorMessage && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                      <div className="flex-1">{activeStep.errorMessage}</div>
                    </div>
                    {canRetryStep && (
                      <button
                        type="button"
                        onClick={onRetryStep}
                        className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-rose-500"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{t(locale, 'inspector.retryStep')}</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Streaming / Completed Output */}
                <div className="flex-1 rounded-xl border border-slate-800/80 bg-slate-950/50 p-3.5">
                  {activeStep?.output ? (
                    <MarkdownView content={activeStep.output} locale={locale} />
                  ) : (
                    <p className="text-xs text-slate-400">{t(locale, 'inspector.noRunYet')}</p>
                  )}
                </div>

                {/* Human-in-the-loop Approval Controls (thumb-friendly on mobile) */}
                {isWaitingForThisAgent && (
                  <div className="rounded-xl border border-amber-400/50 bg-amber-500/10 p-3.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{t(locale, 'inspector.waitingTitle')}</span>
                    </div>
                    <p className="mt-1 text-xs text-amber-100/80">
                      {t(locale, 'inspector.waitingSubtitle')}
                    </p>
                    <textarea
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      rows={2}
                      placeholder={t(locale, 'inspector.feedbackPlaceholder')}
                      className="mt-2.5 w-full resize-none rounded-lg border border-amber-400/30 bg-slate-950 px-2.5 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={handleApproveClick}
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
                      >
                        <Check className="h-4 w-4" />
                        <span>{t(locale, 'inspector.approve')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRevisionClick}
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-amber-400/60 bg-amber-500/20 px-3 py-2 text-xs font-semibold text-amber-200 transition hover:bg-amber-500/30"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>{t(locale, 'inspector.requestRevision')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-slate-400">{t(locale, 'inspector.noAgentSelected')}</p>
            )}
          </div>
        )}

        {activeTab === 'deliverables' && (
          <div className="space-y-3">
            {run && run.steps.some((s) => s.output.trim().length > 0) ? (
              <>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleCopyFinal}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-100 transition hover:bg-slate-700"
                  >
                    {copiedFinal ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {copiedFinal
                        ? t(locale, 'inspector.copied')
                        : t(locale, 'inspector.copyFinal')}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadMd}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{t(locale, 'inspector.downloadMd')}</span>
                  </button>
                </div>

                {run.steps
                  .filter((s) => s.output.trim().length > 0)
                  .map((step, i) => (
                    <div
                      key={step.agentId}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5"
                    >
                      <div className="mb-2 flex items-center justify-between border-b border-slate-800 pb-2 text-xs">
                        <span className="font-bold text-white">
                          {i + 1}. {step.agentName} ({step.agentRole})
                        </span>
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                          {t(locale, `status.${step.status}` as I18nKey)}
                        </span>
                      </div>
                      <MarkdownView content={step.output} locale={locale} />
                    </div>
                  ))}
              </>
            ) : (
              <p className="text-xs text-slate-400">{t(locale, 'inspector.noDeliverables')}</p>
            )}
          </div>
        )}

        {activeTab === 'config' && draft && selectedAgent && (
          <form onSubmit={handleSaveDraft} className="space-y-4 text-xs">
            {/* Office Default Model */}
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
              <div className="mb-2 font-semibold text-slate-200">
                {t(locale, 'config.officeDefaultModel')}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={office.defaultProvider}
                  onChange={(e) => {
                    const p = e.target.value as ProviderId;
                    onUpdateOfficeDefaults(p, PROVIDER_CATALOG[p].defaultModel);
                  }}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white"
                >
                  {PROVIDER_LIST.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <select
                  value={office.defaultModel}
                  onChange={(e) => onUpdateOfficeDefaults(office.defaultProvider, e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-white"
                >
                  {PROVIDER_CATALOG[office.defaultProvider].models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Agent Details */}
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-slate-400">{t(locale, 'config.agentName')}</span>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-400">{t(locale, 'config.agentRole')}</span>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.role}
                  onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                />
              </label>
            </div>

            {/* Avatar Picker */}
            <div className="space-y-1.5">
              <span className="text-slate-400">{t(locale, 'config.avatar')}</span>
              <div className="flex flex-wrap gap-2">
                {AVATAR_IDS.map((id: AvatarId) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDraft({ ...draft, avatarId: id })}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border-2 transition ${
                      draft.avatarId === id ? 'border-amber-400 scale-105' : 'border-slate-700'
                    }`}
                    style={{ backgroundColor: AVATAR_PALETTES[id].shirt }}
                    title={id}
                  >
                    <span className="h-2.5 w-2.5 rounded-full bg-white/80" />
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Per-Agent Model Override */}
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-slate-400">{t(locale, 'config.provider')}</span>
                <select
                  value={draft.provider ?? ''}
                  onChange={(e) => {
                    const val = e.target.value as ProviderId | '';
                    setDraft({
                      ...draft,
                      provider: val || undefined,
                      model: val ? PROVIDER_CATALOG[val].defaultModel : undefined,
                    });
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white"
                >
                  <option value="">{t(locale, 'config.inheritOffice')}</option>
                  {PROVIDER_LIST.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-slate-400">{t(locale, 'config.model')}</span>
                <input
                  type="text"
                  value={draft.model ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, model: e.target.value.trim() || undefined })
                  }
                  placeholder={t(locale, 'config.customModelPlaceholder')}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-xs text-white placeholder-slate-500"
                />
              </label>
            </div>

            {/* System Prompt */}
            <label className="block space-y-1">
              <span className="text-slate-400">{t(locale, 'config.systemPrompt')}</span>
              <textarea
                value={draft.systemPrompt}
                onChange={(e) => setDraft({ ...draft, systemPrompt: e.target.value })}
                rows={5}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-xs leading-relaxed text-white"
              />
            </label>

            {/* Approval Toggle */}
            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
              <input
                type="checkbox"
                checked={draft.requireApproval}
                onChange={(e) => setDraft({ ...draft, requireApproval: e.target.checked })}
                className="h-4 w-4 accent-amber-400"
              />
              <span className="text-slate-200">{t(locale, 'config.requireApproval')}</span>
            </label>

            {/* Order + Save + Remove */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={agentOrderIdx <= 0}
                  onClick={() => onMoveAgent(selectedAgent.id, 'up')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                  <span>{t(locale, 'config.moveUp')}</span>
                </button>
                <button
                  type="button"
                  disabled={agentOrderIdx < 0 || agentOrderIdx >= sortedAgents.length - 1}
                  onClick={() => onMoveAgent(selectedAgent.id, 'down')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-slate-200 hover:bg-slate-700 disabled:opacity-40"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                  <span>{t(locale, 'config.moveDown')}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                {office.agents.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveAgent(selectedAgent.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-rose-300 hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t(locale, 'config.removeAgent')}</span>
                  </button>
                )}
                <button
                  type="submit"
                  className="rounded-lg bg-amber-400 px-4 py-2 font-bold text-slate-950 transition hover:bg-amber-300"
                >
                  {t(locale, 'config.save')}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
