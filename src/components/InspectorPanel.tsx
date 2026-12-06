'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Download,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type {
  AgentConfig,
  AvatarId,
  ChatMessage,
  DeskSlot,
  Locale,
  OfficeConfig,
  ProviderId,
  RunMode,
  WorkflowRun,
} from '@/lib/types';
import { t, type I18nKey } from '@/lib/i18n';
import { PROVIDER_CATALOG, PROVIDER_LIST, resolveAgentModel } from '@/lib/providers';
import { AVATAR_IDS } from '@/lib/templates';
import { AgentChatView } from '@/components/AgentChatView';
import { MarkdownView } from '@/components/MarkdownView';

export type InspectorTab = 'live' | 'chat' | 'deliverables' | 'config';

const AVATAR_CARD_BG: Record<AvatarId, string> = {
  cobalt: '#60a5fa',
  emerald: '#6ee7b7',
  amber: '#fcd34d',
  violet: '#c4b5fd',
  rose: '#fda4af',
  slate: '#93c5fd',
};

interface InspectorPanelProps {
  office: OfficeConfig;
  locale: Locale;
  run: WorkflowRun | null;
  selectedAgentId: string | null;
  activeTab: InspectorTab;
  mode: RunMode;
  chatMessages: ChatMessage[];
  isChatStreaming: boolean;
  onTabChange: (tab: InspectorTab) => void;
  onApprove: () => void;
  onRequestRevision: (feedback: string) => void;
  onRetryStep: () => void;
  canRetryStep: boolean;
  onUpdateAgent: (agent: AgentConfig) => void;
  onMoveAgent: (agentId: string, direction: 'up' | 'down') => void;
  onRemoveAgent: (agentId: string) => void;
  onUpdateOfficeDefaults: (provider: ProviderId, model: string) => void;
  onSendChatMessage: (text: string) => void;
  onStopChat: () => void;
  onClearChat: () => void;
  onLaunchPromptFromChat: (prompt: string) => void;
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

function getFriendlyModelLabel(provider: ProviderId, modelId: string): string {
  const found = PROVIDER_CATALOG[provider]?.models.find((m) => m.id === modelId);
  return found ? found.label : modelId;
}

export function InspectorPanel({
  office,
  locale,
  run,
  selectedAgentId,
  activeTab,
  mode,
  chatMessages,
  isChatStreaming,
  onTabChange,
  onApprove,
  onRequestRevision,
  onRetryStep,
  canRetryStep,
  onUpdateAgent,
  onMoveAgent,
  onRemoveAgent,
  onUpdateOfficeDefaults,
  onSendChatMessage,
  onStopChat,
  onClearChat,
  onLaunchPromptFromChat,
}: InspectorPanelProps) {
  const [feedback, setFeedback] = useState('');
  const [copiedFinal, setCopiedFinal] = useState(false);
  const [showOfficeDefaults, setShowOfficeDefaults] = useState(false);

  const sortedAgents = [...office.agents].sort((a, b) => a.order - b.order);
  const selectedAgent =
    office.agents.find((a) => a.id === selectedAgentId) ?? sortedAgents[0] ?? null;

  const [draft, setDraft] = useState<AgentConfig | null>(selectedAgent);
  const selectedId = selectedAgent?.id ?? null;
  useEffect(() => {
    setDraft(selectedAgent ? { ...selectedAgent } : null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selectedId,
    office.id,
    selectedAgent?.name,
    selectedAgent?.role,
    selectedAgent?.deskSlot,
    selectedAgent?.avatarId,
    selectedAgent?.provider,
    selectedAgent?.model,
    selectedAgent?.systemPrompt,
    selectedAgent?.requireApproval,
  ]);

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

  const inheritsOfficeModel = !draft?.provider && !draft?.model;
  const activeResolvedLabel = draft
    ? getFriendlyModelLabel(
        draft.provider ?? office.defaultProvider,
        draft.model ?? office.defaultModel
      )
    : '';

  const isRunBusy = run?.status === 'running' || run?.status === 'waiting_approval';
  const otherOccupiedSlots = new Set(
    office.agents.filter((a) => a.id !== selectedAgent?.id).map((a) => a.deskSlot)
  );
  const availableDesks = ([0, 1, 2, 3, 4, 5] as DeskSlot[]).filter(
    (slot) => !otherOccupiedSlots.has(slot)
  );

  const isDraftDirty = Boolean(
    draft &&
      selectedAgent &&
      (draft.name !== selectedAgent.name ||
        draft.role !== selectedAgent.role ||
        draft.deskSlot !== selectedAgent.deskSlot ||
        draft.avatarId !== selectedAgent.avatarId ||
        draft.provider !== selectedAgent.provider ||
        draft.model !== selectedAgent.model ||
        draft.systemPrompt !== selectedAgent.systemPrompt ||
        draft.requireApproval !== selectedAgent.requireApproval)
  );

  return (
    <div className="app-card flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-[18px]">
      {/* Desktop Underline Tab Bar (Hidden on mobile where bottom nav handles tabs) */}
      <div
        className="hidden shrink-0 grid-cols-4 border-b text-[13px] lg:grid"
        style={{ borderColor: 'var(--border)' }}
      >
        {(
          [
            { id: 'live', label: t(locale, 'inspector.tabLive') },
            { id: 'chat', label: t(locale, 'inspector.tabChat') },
            { id: 'deliverables', label: t(locale, 'inspector.tabDeliverablesShort') },
            { id: 'config', label: t(locale, 'inspector.tabConfigShort') },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className="relative py-3 text-center font-medium hover:opacity-100"
              style={{
                color: active ? 'var(--text)' : 'var(--muted)',
                fontWeight: active ? 600 : 500,
              }}
            >
              <span className="truncate">{tab.label}</span>
              {active && (
                <span
                  className="absolute inset-x-0 bottom-0 h-[2px]"
                  style={{ backgroundColor: 'var(--text)' }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Chat View handles its own internal flex scrolling & sticky composer */}
      {activeTab === 'chat' ? (
        <div className="min-h-0 flex-1">
          {selectedAgent ? (
            <AgentChatView
              agent={selectedAgent}
              locale={locale}
              mode={mode}
              messages={chatMessages}
              isStreaming={isChatStreaming}
              onSendMessage={onSendChatMessage}
              onStopStreaming={onStopChat}
              onClearThread={onClearChat}
              onLaunchAsMission={onLaunchPromptFromChat}
            />
          ) : (
            <p className="p-4 text-xs" style={{ color: 'var(--muted)' }}>
              {t(locale, 'inspector.noAgentSelected')}
            </p>
          )}
        </div>
      ) : (
      /* Content */
      <div className="min-h-0 flex-1 overflow-y-auto p-3.5 sm:p-4">
        {activeTab === 'live' && (
          <div className="flex h-full flex-col gap-3.5">
            {selectedAgent ? (
              <>
                {/* Agent Dossier Header with Illustrated Portrait */}
                <div
                  className="rounded-[14px] border p-3.5 sm:p-4"
                  style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className="relative h-11 w-11 shrink-0 overflow-hidden rounded-[12px] border sm:h-12 sm:w-12"
                      style={{
                        backgroundColor: AVATAR_CARD_BG[selectedAgent.avatarId] ?? '#60a5fa',
                        borderColor: 'rgba(255,255,255,0.22)',
                      }}
                    >
                      <img
                        src={`/sprites/${selectedAgent.avatarId}-portrait.png`}
                        alt={selectedAgent.name}
                        className="h-full w-full object-contain object-bottom"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <span className="text-[15px] font-bold leading-tight" style={{ color: 'var(--text)' }}>
                          {selectedAgent.name}
                        </span>
                        <span
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium sm:px-3 sm:py-1 sm:text-xs"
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
                      <div className="mt-0.5 truncate text-[12.5px]" style={{ color: 'var(--text-2)' }}>
                        {selectedAgent.role}
                      </div>
                      {resolvedModel && (
                        <div
                          className="mt-0.5 flex items-center gap-1.5 truncate font-mono text-[11px]"
                          style={{ color: 'var(--muted)' }}
                        >
                          <span>
                            {t(locale, 'common.desk')}
                            {selectedAgent.deskSlot + 1}
                          </span>
                          <span>·</span>
                          <span className="truncate">
                            {PROVIDER_CATALOG[resolvedModel.provider].name} / {resolvedModel.model}
                          </span>
                        </div>
                      )}
                    </div>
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
                  className="flex-1 rounded-[14px] border p-4"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
                >
                  {activeStep?.output ? (
                    <MarkdownView content={activeStep.output} locale={locale} />
                  ) : (
                    <div className="space-y-4 text-[13px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="rounded-md border px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase"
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
                          <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-500">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>
                              {locale === 'es' ? 'Revisión humana activa' : 'Human approval gate'}
                            </span>
                          </span>
                        )}
                      </div>

                      <div>
                        <div
                          className="mb-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider"
                          style={{ color: 'var(--muted)' }}
                        >
                          {locale === 'es' ? 'Especialidad asignada' : 'Assigned brief'}
                        </div>
                        <p
                          className="rounded-[10px] border p-3.5 text-sm leading-relaxed"
                          style={{
                            borderColor: 'var(--border)',
                            backgroundColor: 'var(--surface-2)',
                            color: 'var(--text-2)',
                          }}
                        >
                          {selectedAgent.systemPrompt}
                        </p>
                      </div>

                      <p className="text-xs" style={{ color: 'var(--muted)' }}>
                        {isRunBusy
                          ? activeStep?.status === 'running'
                            ? locale === 'es'
                              ? 'Generando entregable en vivo...'
                              : 'Generating live deliverable...'
                            : locale === 'es'
                              ? 'En cola dentro del flujo actual — esperando el paso anterior...'
                              : 'Queued in current workflow — waiting for previous step...'
                          : t(locale, 'inspector.noRunYet')}
                      </p>
                    </div>
                  )}
                </div>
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
                    className="app-btn-secondary inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-xs font-semibold"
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
                    className="app-btn-primary inline-flex items-center gap-1.5 rounded-[10px] px-3.5 py-2 text-xs font-semibold"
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
                      className="rounded-[14px] border p-4"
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
                className="rounded-[14px] border border-dashed p-5 text-center text-xs"
                style={{ borderColor: 'var(--border-strong)', color: 'var(--muted)' }}
              >
                {t(locale, 'inspector.noDeliverables')}
              </div>
            )}
          </div>
        )}

        {activeTab === 'config' && draft && selectedAgent && (
          <form onSubmit={handleSaveDraft} className="space-y-3 text-[13px]">
            {/* Header Row: Editando a Sofía · Paso 1 + Model Badge (Matches Mockup) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-tight" style={{ color: 'var(--text)' }}>
                  {t(locale, 'config.editingAgent')} {draft.name}
                  <span className="ml-1.5 font-normal" style={{ color: 'var(--muted)' }}>
                    · {t(locale, 'canvas.stepProgress')} {agentOrderIdx + 1}
                  </span>
                </h2>
                <div className="inline-flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={isRunBusy || agentOrderIdx <= 0}
                    onClick={() => onMoveAgent(selectedAgent.id, 'up')}
                    title={t(locale, 'config.moveUp')}
                    className="rounded-md p-1 transition hover:bg-[var(--surface-hover)] disabled:opacity-30"
                    style={{ color: 'var(--muted)' }}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={isRunBusy || agentOrderIdx < 0 || agentOrderIdx >= sortedAgents.length - 1}
                    onClick={() => onMoveAgent(selectedAgent.id, 'down')}
                    title={t(locale, 'config.moveDown')}
                    className="rounded-md p-1 transition hover:bg-[var(--surface-hover)] disabled:opacity-30"
                    style={{ color: 'var(--muted)' }}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowOfficeDefaults((v) => !v)}
                className="app-btn-secondary inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1 text-[11px] font-medium"
                style={{ color: 'var(--text-2)' }}
                title={t(locale, 'config.officeDefaultModel')}
              >
                <span className="max-w-[170px] truncate">
                  {inheritsOfficeModel ? `${t(locale, 'config.inherits')} ` : ''}
                  {activeResolvedLabel}
                </span>
                <ChevronDown
                  className={`h-3 w-3 shrink-0 transition-transform ${showOfficeDefaults ? 'rotate-180' : ''}`}
                />
              </button>
            </div>

            {/* Expandable Office Default Model Picker */}
            {showOfficeDefaults && (
              <div
                className="rounded-[12px] border p-3"
                style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
              >
                <div
                  className="mb-2 text-[11px] font-semibold"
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
                    className="app-input rounded-[9px] px-2.5 py-2 text-xs font-medium"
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
                    className="app-input rounded-[9px] px-2.5 py-2 text-xs font-medium"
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
            )}

            {/* Agent Name & Role */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              <label className="min-w-0 space-y-1.5">
                <span className="block font-medium" style={{ color: 'var(--text-2)' }}>
                  {t(locale, 'config.agentName')}
                </span>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  required
                  className="app-input w-full min-w-0 rounded-[10px] px-2.5 py-2 text-[13px] sm:px-3"
                />
              </label>
              <label className="min-w-0 space-y-1.5">
                <span className="block font-medium" style={{ color: 'var(--text-2)' }}>
                  {t(locale, 'config.agentRole')}
                </span>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.role}
                  onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                  required
                  className="app-input w-full min-w-0 rounded-[10px] px-2.5 py-2 text-[13px] sm:px-3"
                />
              </label>
            </div>

            {/* Assigned 3D Desk Slot */}
            <label className="block space-y-1.5">
              <span className="block font-medium" style={{ color: 'var(--text-2)' }}>
                {t(locale, 'hire.deskSlot')}
              </span>
              <select
                value={draft.deskSlot}
                disabled={isRunBusy}
                onChange={(e) =>
                  setDraft({ ...draft, deskSlot: Number(e.target.value) as DeskSlot })
                }
                className="app-input w-full rounded-[10px] px-2.5 py-2 text-[13px] font-medium disabled:opacity-50 sm:px-3"
              >
                {availableDesks.map((slot) => (
                  <option key={slot} value={slot}>
                    {t(locale, 'common.desk')} {slot + 1}
                  </option>
                ))}
              </select>
            </label>

            {/* Illustrated Avatar Portrait Picker (Matches Mockup) */}
            <div className="space-y-2">
              <span className="block font-medium" style={{ color: 'var(--text-2)' }}>
                {t(locale, 'config.avatar')}
              </span>
              <div className="grid grid-cols-6 gap-1.5 sm:gap-2.5">
                {AVATAR_IDS.map((id: AvatarId) => {
                  const active = draft.avatarId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDraft({ ...draft, avatarId: id })}
                      className={`group relative aspect-square overflow-hidden rounded-[12px] border-2 transition ${
                        active ? 'scale-[1.04]' : 'opacity-85 hover:opacity-100'
                      }`}
                      style={{
                        backgroundColor: AVATAR_CARD_BG[id],
                        borderColor: active ? 'var(--accent)' : 'transparent',
                        boxShadow: active ? '0 0 0 2px var(--accent-soft)' : undefined,
                      }}
                      title={id}
                    >
                      <img
                        src={`/sprites/${id}-portrait.png`}
                        alt={id}
                        className="h-full w-full object-contain object-bottom p-0.5"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Per-Agent Provider & Custom Model */}
            <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
              <label className="min-w-0 space-y-1.5">
                <span className="block font-medium" style={{ color: 'var(--text-2)' }}>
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
                  className="app-input w-full min-w-0 truncate rounded-[10px] px-2.5 py-2 text-[13px] sm:px-3"
                >
                  <option value="">{t(locale, 'config.inheritOffice')}</option>
                  {PROVIDER_LIST.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="min-w-0 space-y-1.5">
                <span className="block font-medium" style={{ color: 'var(--text-2)' }}>
                  {t(locale, 'config.model')}
                </span>
                <input
                  type="text"
                  value={draft.model ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, model: e.target.value.trim() || undefined })
                  }
                  placeholder={t(locale, 'config.customModelShort')}
                  className="app-input w-full min-w-0 rounded-[10px] px-2.5 py-2 font-mono text-xs sm:px-3"
                />
              </label>
            </div>

            {/* System Prompt */}
            <label className="block space-y-1.5">
              <span className="block font-medium" style={{ color: 'var(--text-2)' }}>
                {t(locale, 'config.systemPrompt')}
              </span>
              <textarea
                value={draft.systemPrompt}
                onChange={(e) => setDraft({ ...draft, systemPrompt: e.target.value })}
                rows={4}
                required
                className="app-input w-full rounded-[10px] p-2.5 text-[13px] leading-relaxed"
              />
            </label>

            {/* Human Approval iOS Toggle Switch */}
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
              className="flex cursor-pointer items-center justify-between gap-3 py-1 select-none"
            >
              <span className="text-[13px] font-medium" style={{ color: 'var(--text)' }}>
                {t(locale, 'config.requireApproval')}
              </span>
              <span className="ios-switch" data-checked={draft.requireApproval}>
                <span className="ios-switch-thumb" />
              </span>
            </div>

            {/* Bottom Action Bar: Despedir agente + Guardar cambios (Matches Mockup) */}
            <div className="grid grid-cols-2 gap-3 pt-1">
              {office.agents.length > 1 ? (
                <button
                  type="button"
                  disabled={isRunBusy}
                  onClick={() => onRemoveAgent(selectedAgent.id)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border px-3 py-2.5 text-[13px] font-medium transition hover:brightness-110 active:scale-[0.98] disabled:opacity-45"
                  style={{
                    backgroundColor: 'var(--danger-bg)',
                    borderColor: 'var(--danger-border)',
                    color: 'var(--danger-text)',
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{t(locale, 'config.removeAgent')}</span>
                </button>
              ) : (
                <div />
              )}
              <button
                type="submit"
                disabled={isRunBusy}
                className={`${
                  isDraftDirty ? 'app-btn-primary' : 'app-btn-secondary'
                } inline-flex items-center justify-center rounded-[10px] px-4 py-2.5 text-[13px] font-semibold disabled:opacity-45`}
              >
                {t(locale, 'config.save')}
              </button>
            </div>
          </form>
        )}
      </div>
      )}

      {/* Pinned Human-in-the-Loop Approval Footer (Visible immediately without scrolling!) */}
      {activeTab === 'live' && selectedAgent && isWaitingForThisAgent && (
        <div
          className="shrink-0 border-t bg-amber-500/10 p-3.5 sm:p-4"
          style={{ borderColor: 'var(--border)' }}
        >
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
            className="app-input mt-2 w-full resize-none rounded-[10px] px-3 py-2 text-xs"
          />
          <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleApproveClick}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] px-4 py-2 text-xs font-semibold text-white transition active:scale-95"
              style={{ backgroundColor: 'var(--ios-green)' }}
            >
              <Check className="h-4 w-4" />
              <span>{t(locale, 'inspector.approve')}</span>
            </button>
            <button
              type="button"
              onClick={handleRevisionClick}
              className="app-btn-secondary inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[10px] px-4 py-2 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" style={{ color: 'var(--ios-orange)' }} />
              <span>{t(locale, 'inspector.requestRevision')}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
