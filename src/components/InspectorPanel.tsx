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
  ShieldCheck,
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

  const statusKey = (activeStep ? activeStep.status : 'idle') as string;
  const statusDot =
    statusKey === 'running'
      ? 'bg-sky-500 animate-pulse'
      : statusKey === 'waiting_approval'
        ? 'bg-amber-500 animate-bounce'
        : statusKey === 'approved'
          ? 'bg-emerald-500'
          : statusKey === 'error'
            ? 'bg-rose-500'
            : 'bg-zinc-400/60';

  const defaultModels = PROVIDER_CATALOG[office.defaultProvider].models;
  const hasDefaultModelInCatalog = defaultModels.some((m) => m.id === office.defaultModel);

  return (
    <div className="app-card flex h-full min-h-[460px] min-w-0 flex-col overflow-hidden rounded-[22px]">
      {/* Authentic iOS Segmented Tab Bar */}
      <div className="border-b px-3.5 py-2.5" style={{ borderColor: 'var(--border)' }}>
        <div className="ios-segment-track grid grid-cols-3 text-xs font-semibold">
          {(
            [
              { id: 'live', label: t(locale, 'inspector.tabLive'), icon: <Radio className="h-3.5 w-3.5" /> },
              {
                id: 'deliverables',
                label: t(locale, 'inspector.tabDeliverables'),
                icon: <FileText className="h-3.5 w-3.5" />,
              },
              {
                id: 'config',
                label: t(locale, 'inspector.tabConfig'),
                icon: <Settings2 className="h-3.5 w-3.5" />,
              },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className={`inline-flex items-center justify-center gap-1.5 py-1.5 transition ${
                  active ? 'ios-segment-active' : ''
                }`}
                style={active ? undefined : { color: 'var(--muted)' }}
              >
                {tab.icon}
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {activeTab === 'live' && (
          <div className="flex h-full flex-col gap-3.5">
            {selectedAgent ? (
              <>
                {/* Agent Dossier Header */}
                <div
                  className="rounded-xl border p-3.5"
                  style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-mono text-xs font-bold text-white shadow-sm"
                        style={{
                          backgroundColor:
                            AVATAR_PALETTES[selectedAgent.avatarId]?.shirt ?? '#3b82f6',
                        }}
                      >
                        {t(locale, 'common.desk')}
                        {selectedAgent.deskSlot + 1}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold" style={{ color: 'var(--text)' }}>
                          {selectedAgent.name}
                          <span className="ml-1.5 font-normal" style={{ color: 'var(--muted)' }}>
                            · {selectedAgent.role}
                          </span>
                        </div>
                        {resolvedModel && (
                          <div
                            className="mt-0.5 truncate font-mono text-[11px]"
                            style={{ color: 'var(--muted)' }}
                          >
                            {PROVIDER_CATALOG[resolvedModel.provider].name} / {resolvedModel.model}
                          </div>
                        )}
                      </div>
                    </div>

                    <span
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium"
                      style={{
                        backgroundColor: 'var(--surface)',
                        borderColor: 'var(--border)',
                        color: 'var(--text-2)',
                      }}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${statusDot}`} />
                      <span>{t(locale, `status.${statusKey}` as I18nKey)}</span>
                    </span>
                  </div>

                  {activeStep && (
                    <div
                      className="mt-3 flex flex-wrap gap-4 border-t pt-2.5 font-mono text-[11px]"
                      style={{ borderColor: 'var(--border)', color: 'var(--muted)' }}
                    >
                      <span>
                        {t(locale, 'inspector.duration')}:{' '}
                        <strong style={{ color: 'var(--text)' }}>
                          {formatDuration(activeStep.startedAt, activeStep.finishedAt)}
                        </strong>
                      </span>
                      {activeStep.usage && (
                        <span>
                          {t(locale, 'inspector.tokens')}:{' '}
                          <strong style={{ color: 'var(--text)' }}>
                            {(activeStep.usage.inputTokens ?? 0) +
                              (activeStep.usage.outputTokens ?? 0)}
                          </strong>
                        </span>
                      )}
                      {activeStep.revisionCount > 0 && (
                        <span>
                          {t(locale, 'inspector.revisions')}:{' '}
                          <strong style={{ color: 'var(--accent)' }}>
                            {activeStep.revisionCount}
                          </strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Error Banner */}
                {isErrorOnThisAgent && activeStep?.errorMessage && (
                  <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-500">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                      <div className="flex-1 font-medium">{activeStep.errorMessage}</div>
                    </div>
                    {canRetryStep && (
                      <button
                        type="button"
                        onClick={onRetryStep}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{t(locale, 'inspector.retryStep')}</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Live Output OR Clean Agent Role Dossier */}
                <div
                  className="flex-1 rounded-xl border p-4"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
                >
                  {activeStep?.output ? (
                    <MarkdownView content={activeStep.output} locale={locale} />
                  ) : (
                    <div className="space-y-3.5 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold uppercase"
                          style={{
                            borderColor: 'var(--border)',
                            backgroundColor: 'var(--surface-2)',
                            color: 'var(--text-2)',
                          }}
                        >
                          {t(locale, 'canvas.stepProgress')} {agentOrderIdx + 1} /{' '}
                          {sortedAgents.length}
                        </span>
                        {selectedAgent.requireApproval && (
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-500">
                            <ShieldCheck className="h-3 w-3" />
                            <span>
                              {locale === 'es' ? 'Revisión humana activa' : 'Human approval gate'}
                            </span>
                          </span>
                        )}
                      </div>

                      <div>
                        <div
                          className="mb-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider"
                          style={{ color: 'var(--muted)' }}
                        >
                          {locale === 'es' ? 'Especialidad asignada' : 'Assigned brief'}
                        </div>
                        <p
                          className="rounded-lg border p-3 leading-relaxed"
                          style={{
                            borderColor: 'var(--border)',
                            backgroundColor: 'var(--surface-2)',
                            color: 'var(--text-2)',
                          }}
                        >
                          {selectedAgent.systemPrompt}
                        </p>
                      </div>

                      <p className="text-[11px]" style={{ color: 'var(--muted)' }}>
                        {t(locale, 'inspector.noRunYet')}
                      </p>
                    </div>
                  )}
                </div>

                {/* Human-in-the-loop Approval Controls */}
                {isWaitingForThisAgent && (
                  <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-amber-500">
                      <CheckCircle2 className="h-4 w-4" />
                      <span>{t(locale, 'inspector.waitingTitle')}</span>
                    </div>
                    <p className="mt-1 text-xs" style={{ color: 'var(--text-2)' }}>
                      {t(locale, 'inspector.waitingSubtitle')}
                    </p>
                    <textarea
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      rows={2}
                      placeholder={t(locale, 'inspector.feedbackPlaceholder')}
                      className="app-input mt-2.5 w-full resize-none rounded-lg px-3 py-2 text-xs"
                    />
                    <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={handleApproveClick}
                        className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold text-white transition active:scale-95"
                        style={{ backgroundColor: 'var(--ios-green)' }}
                      >
                        <Check className="h-4 w-4" />
                        <span>{t(locale, 'inspector.approve')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRevisionClick}
                        className="app-btn-secondary inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold"
                      >
                        <RefreshCw className="h-3.5 w-3.5" style={{ color: 'var(--ios-orange)' }} />
                        <span>{t(locale, 'inspector.requestRevision')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                {t(locale, 'inspector.noAgentSelected')}
              </p>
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
                    className="app-btn-secondary inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold"
                  >
                    {copiedFinal ? (
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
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
                    className="app-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold"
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
                      className="rounded-xl border p-4"
                      style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
                    >
                      <div
                        className="mb-2.5 flex items-center justify-between border-b pb-2 text-xs"
                        style={{ borderColor: 'var(--border)' }}
                      >
                        <span className="font-bold" style={{ color: 'var(--text)' }}>
                          {i + 1}. {step.agentName}{' '}
                          <span className="font-normal" style={{ color: 'var(--muted)' }}>
                            ({step.agentRole})
                          </span>
                        </span>
                        <span
                          className="rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium"
                          style={{
                            borderColor: 'var(--border)',
                            backgroundColor: 'var(--surface-2)',
                            color: 'var(--muted)',
                          }}
                        >
                          {t(locale, `status.${step.status}` as I18nKey)}
                        </span>
                      </div>
                      <MarkdownView content={step.output} locale={locale} />
                    </div>
                  ))}
              </>
            ) : (
              <div
                className="rounded-xl border border-dashed p-5 text-center text-xs"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--muted)' }}
              >
                {t(locale, 'inspector.noDeliverables')}
              </div>
            )}
          </div>
        )}

        {activeTab === 'config' && draft && selectedAgent && (
          <form onSubmit={handleSaveDraft} className="space-y-4 text-xs">
            {/* Office Default Model */}
            <div
              className="rounded-xl border p-3.5"
              style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
            >
              <div
                className="mb-2 font-mono text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--muted)' }}
              >
                {t(locale, 'config.officeDefaultModel')}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select
                  value={office.defaultProvider}
                  onChange={(e) => {
                    const p = e.target.value as ProviderId;
                    onUpdateOfficeDefaults(p, PROVIDER_CATALOG[p].defaultModel);
                  }}
                  className="app-input rounded-lg px-2.5 py-2 text-xs font-medium"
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
                  className="app-input rounded-lg px-2.5 py-2 text-xs font-medium"
                >
                  {!hasDefaultModelInCatalog && (
                    <option value={office.defaultModel}>{office.defaultModel}</option>
                  )}
                  {defaultModels.map((m) => (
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
                <span className="font-medium" style={{ color: 'var(--muted)' }}>
                  {t(locale, 'config.agentName')}
                </span>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  required
                  className="app-input w-full rounded-lg px-2.5 py-2 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium" style={{ color: 'var(--muted)' }}>
                  {t(locale, 'config.agentRole')}
                </span>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.role}
                  onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                  required
                  className="app-input w-full rounded-lg px-2.5 py-2 text-xs"
                />
              </label>
            </div>

            {/* Color / Outfit Picker */}
            <div className="space-y-1.5">
              <span className="font-medium" style={{ color: 'var(--muted)' }}>
                {t(locale, 'config.avatar')}
              </span>
              <div className="flex flex-wrap gap-2">
                {AVATAR_IDS.map((id: AvatarId) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDraft({ ...draft, avatarId: id })}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border-2 transition ${
                      draft.avatarId === id ? 'scale-105 ring-2 ring-[var(--accent)]' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{
                      backgroundColor: AVATAR_PALETTES[id].shirt,
                      borderColor: draft.avatarId === id ? '#ffffff' : 'transparent',
                    }}
                    title={id}
                  />
                ))}
              </div>
            </div>

            {/* Per-Agent Model Override */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="font-medium" style={{ color: 'var(--muted)' }}>
                  {t(locale, 'config.provider')}
                </span>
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
                  className="app-input w-full rounded-lg px-2.5 py-2 text-xs"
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
                <span className="font-medium" style={{ color: 'var(--muted)' }}>
                  {t(locale, 'config.model')}
                </span>
                <input
                  type="text"
                  value={draft.model ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, model: e.target.value.trim() || undefined })
                  }
                  placeholder={t(locale, 'config.customModelPlaceholder')}
                  className="app-input w-full rounded-lg px-2.5 py-2 font-mono text-xs"
                />
              </label>
            </div>

            {/* System Prompt */}
            <label className="block space-y-1">
              <span className="font-medium" style={{ color: 'var(--muted)' }}>
                {t(locale, 'config.systemPrompt')}
              </span>
              <textarea
                value={draft.systemPrompt}
                onChange={(e) => setDraft({ ...draft, systemPrompt: e.target.value })}
                rows={4}
                required
                className="app-input w-full rounded-lg p-2.5 text-xs leading-relaxed"
              />
            </label>

            {/* Authentic iOS Approval Toggle Switch */}
            <div
              onClick={() => setDraft({ ...draft, requireApproval: !draft.requireApproval })}
              role="switch"
              aria-checked={draft.requireApproval}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  setDraft({ ...draft, requireApproval: !draft.requireApproval });
                }
              }}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-[14px] border px-3.5 py-3 select-none"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}
            >
              <span className="font-medium" style={{ color: 'var(--text)' }}>
                {t(locale, 'config.requireApproval')}
              </span>
              <span className="ios-switch" data-checked={draft.requireApproval}>
                <span className="ios-switch-thumb" />
              </span>
            </div>

            {/* Order + Save + Remove */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={agentOrderIdx <= 0}
                  onClick={() => onMoveAgent(selectedAgent.id, 'up')}
                  className="app-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium disabled:opacity-40"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                  <span>{t(locale, 'config.moveUp')}</span>
                </button>
                <button
                  type="button"
                  disabled={agentOrderIdx < 0 || agentOrderIdx >= sortedAgents.length - 1}
                  onClick={() => onMoveAgent(selectedAgent.id, 'down')}
                  className="app-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 font-medium disabled:opacity-40"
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
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 font-medium text-rose-500 transition hover:bg-rose-500/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t(locale, 'config.removeAgent')}</span>
                  </button>
                )}
                <button
                  type="submit"
                  className="app-btn-primary rounded-full px-5 py-2 font-semibold"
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
