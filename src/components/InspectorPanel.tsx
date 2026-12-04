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
import { MarkdownView } from '@/components/MarkdownView';
import { AgentAvatar } from '@/components/AgentAvatar';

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
  const statusPillStyle =
    statusKey === 'running'
      ? 'border-[#3E6FB0] bg-[#E8F1FA] text-[#244A7C]'
      : statusKey === 'waiting_approval'
        ? 'border-[#C97D14] bg-[#FFF6D8] text-[#8A5409]'
        : statusKey === 'approved'
          ? 'border-[#2E7D4F] bg-[#E6F4EC] text-[#1E5635]'
          : statusKey === 'error'
            ? 'border-[#C0392B] bg-[#FCE8E6] text-[#8E261B]'
            : 'border-[#B8AA95] bg-[#EDE5D4] text-[#5C5044]';

  const defaultModels = PROVIDER_CATALOG[office.defaultProvider].models;
  const hasDefaultModelInCatalog = defaultModels.some((m) => m.id === office.defaultModel);

  return (
    <div className="studio-frame flex h-full min-h-[440px] min-w-0 flex-col overflow-hidden">
      {/* Studio Tabs */}
      <div className="grid grid-cols-3 border-b-2 border-[#2A211B] bg-[#EDE5D4] text-xs font-bold">
        <button
          type="button"
          onClick={() => onTabChange('live')}
          className={`inline-flex items-center justify-center gap-1.5 border-r border-[#D7CCB8] py-2.5 transition ${
            activeTab === 'live'
              ? 'bg-[#FBF8F1] text-[#E0532F] shadow-[inset_0_-3px_0_#E0532F]'
              : 'text-[#6B5F52] hover:bg-[#F5EFE2] hover:text-[#1F1A17]'
          }`}
        >
          <Radio className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{t(locale, 'inspector.tabLive')}</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('deliverables')}
          className={`inline-flex items-center justify-center gap-1.5 border-r border-[#D7CCB8] py-2.5 transition ${
            activeTab === 'deliverables'
              ? 'bg-[#FBF8F1] text-[#E0532F] shadow-[inset_0_-3px_0_#E0532F]'
              : 'text-[#6B5F52] hover:bg-[#F5EFE2] hover:text-[#1F1A17]'
          }`}
        >
          <FileText className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{t(locale, 'inspector.tabDeliverables')}</span>
        </button>
        <button
          type="button"
          onClick={() => onTabChange('config')}
          className={`inline-flex items-center justify-center gap-1.5 py-2.5 transition ${
            activeTab === 'config'
              ? 'bg-[#FBF8F1] text-[#E0532F] shadow-[inset_0_-3px_0_#E0532F]'
              : 'text-[#6B5F52] hover:bg-[#F5EFE2] hover:text-[#1F1A17]'
          }`}
        >
          <Settings2 className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{t(locale, 'inspector.tabConfig')}</span>
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-3.5 sm:p-4">
        {activeTab === 'live' && (
          <div className="flex h-full flex-col gap-3">
            {selectedAgent ? (
              <>
                {/* Agent Dossier Header */}
                <div className="border-2 border-[#2A211B] bg-[#F5EFE2] p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="relative shrink-0 border-2 border-[#2A211B] bg-[#FBF8F1] p-1 shadow-[2px_2px_0_#2A211B]">
                        <AgentAvatar avatarId={selectedAgent.avatarId} size={36} />
                        <span className="absolute -bottom-1.5 -right-1.5 border border-[#2A211B] bg-[#2A211B] px-1 font-mono text-[9px] font-bold text-[#FBF8F1]">
                          {t(locale, 'common.desk')}
                          {selectedAgent.deskSlot + 1}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-extrabold text-[#1F1A17]">
                          {selectedAgent.name}
                          <span className="ml-1.5 font-medium text-[#6B5F52]">
                            · {selectedAgent.role}
                          </span>
                        </div>
                        {resolvedModel && (
                          <div className="mt-0.5 truncate font-mono text-[11px] text-[#6B5F52]">
                            {PROVIDER_CATALOG[resolvedModel.provider].name} / {resolvedModel.model}
                          </div>
                        )}
                      </div>
                    </div>

                    <span
                      className={`shrink-0 border px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wide ${statusPillStyle}`}
                    >
                      {t(locale, `status.${statusKey}` as I18nKey)}
                    </span>
                  </div>

                  {activeStep && (
                    <div className="mt-2.5 flex flex-wrap gap-3 border-t border-[#D7CCB8] pt-2 font-mono text-[11px] text-[#6B5F52]">
                      <span>
                        {t(locale, 'inspector.duration')}:{' '}
                        <strong className="text-[#1F1A17]">
                          {formatDuration(activeStep.startedAt, activeStep.finishedAt)}
                        </strong>
                      </span>
                      {activeStep.usage && (
                        <span>
                          {t(locale, 'inspector.tokens')}:{' '}
                          <strong className="text-[#1F1A17]">
                            {(activeStep.usage.inputTokens ?? 0) +
                              (activeStep.usage.outputTokens ?? 0)}
                          </strong>
                        </span>
                      )}
                      {activeStep.revisionCount > 0 && (
                        <span>
                          {t(locale, 'inspector.revisions')}:{' '}
                          <strong className="text-[#E0532F]">{activeStep.revisionCount}</strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Error Banner */}
                {isErrorOnThisAgent && activeStep?.errorMessage && (
                  <div className="border-2 border-[#C0392B] bg-[#FCE8E6] p-3 text-xs text-[#7B1E14]">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C0392B]" />
                      <div className="flex-1 font-medium">{activeStep.errorMessage}</div>
                    </div>
                    {canRetryStep && (
                      <button
                        type="button"
                        onClick={onRetryStep}
                        className="studio-btn mt-2.5 inline-flex items-center gap-1.5 bg-[#C0392B] px-3 py-1.5 text-xs font-bold text-[#FBF8F1] hover:bg-[#A93226]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>{t(locale, 'inspector.retryStep')}</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Output Sheet OR Idle Agent Brief */}
                <div className="flex-1 border border-[#D7CCB8] bg-[#FFFFFF] p-3.5">
                  {activeStep?.output ? (
                    <MarkdownView content={activeStep.output} locale={locale} />
                  ) : (
                    <div className="space-y-3 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="border border-[#2A211B] bg-[#EDE5D4] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#1F1A17]">
                          {t(locale, 'canvas.stepProgress')} {agentOrderIdx + 1} /{' '}
                          {sortedAgents.length}
                        </span>
                        {selectedAgent.requireApproval && (
                          <span className="inline-flex items-center gap-1 border border-[#C97D14] bg-[#FFF6D8] px-2 py-0.5 font-mono text-[10px] font-bold text-[#8A5409]">
                            <ShieldCheck className="h-3 w-3" />
                            <span>
                              {locale === 'es' ? 'Pausa para revisión' : 'Human approval gate'}
                            </span>
                          </span>
                        )}
                      </div>

                      <div>
                        <div className="mb-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#6B5F52]">
                          {locale === 'es' ? 'Rol en la oficina' : 'Role brief'}
                        </div>
                        <p className="border-l-2 border-[#D7CCB8] bg-[#FBF8F1] py-2 pl-3 pr-2 leading-relaxed text-[#3B332C]">
                          {selectedAgent.systemPrompt}
                        </p>
                      </div>

                      <div className="border border-dashed border-[#B8AA95] bg-[#F5EFE2]/70 p-3 text-[#5C5044]">
                        {t(locale, 'inspector.noRunYet')}
                      </div>
                    </div>
                  )}
                </div>

                {/* Human-in-the-loop Approval Controls */}
                {isWaitingForThisAgent && (
                  <div className="border-2 border-[#2A211B] bg-[#FFF6D8] p-3.5 shadow-[3px_3px_0_#2A211B]">
                    <div className="flex items-center gap-2 text-xs font-extrabold text-[#1F1A17]">
                      <CheckCircle2 className="h-4 w-4 text-[#C97D14]" />
                      <span>{t(locale, 'inspector.waitingTitle')}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#5C5044]">
                      {t(locale, 'inspector.waitingSubtitle')}
                    </p>
                    <textarea
                      value={feedback}
                      onChange={(e) => setFeedback(e.target.value)}
                      rows={2}
                      placeholder={t(locale, 'inspector.feedbackPlaceholder')}
                      className="mt-2.5 w-full resize-none border-2 border-[#2A211B] bg-[#FFFFFF] px-2.5 py-2 text-xs text-[#1F1A17] placeholder-[#8C7E6D] focus:outline-none"
                    />
                    <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={handleApproveClick}
                        className="studio-btn inline-flex min-h-[42px] items-center justify-center gap-1.5 bg-[#2E7D4F] px-3 py-2 text-xs font-bold text-[#FBF8F1] hover:bg-[#256941]"
                      >
                        <Check className="h-4 w-4" />
                        <span>{t(locale, 'inspector.approve')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRevisionClick}
                        className="studio-btn inline-flex min-h-[42px] items-center justify-center gap-1.5 bg-[#FBF8F1] px-3 py-2 text-xs font-bold text-[#1F1A17] hover:bg-[#EDE5D4]"
                      >
                        <RefreshCw className="h-3.5 w-3.5 text-[#E0532F]" />
                        <span>{t(locale, 'inspector.requestRevision')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="text-xs text-[#6B5F52]">{t(locale, 'inspector.noAgentSelected')}</p>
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
                    className="studio-btn inline-flex items-center gap-1.5 bg-[#F5EFE2] px-3 py-2 text-xs font-bold text-[#1F1A17] hover:bg-[#EDE5D4]"
                  >
                    {copiedFinal ? (
                      <Check className="h-3.5 w-3.5 text-[#2E7D4F]" />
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
                    className="studio-btn inline-flex items-center gap-1.5 bg-[#E0532F] px-3 py-2 text-xs font-bold text-[#FBF8F1] hover:bg-[#C84322]"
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
                      className="border-2 border-[#2A211B] bg-[#FFFFFF] p-3.5"
                    >
                      <div className="mb-2 flex items-center justify-between border-b border-[#D7CCB8] pb-2 text-xs">
                        <span className="font-extrabold text-[#1F1A17]">
                          {i + 1}. {step.agentName}{' '}
                          <span className="font-medium text-[#6B5F52]">({step.agentRole})</span>
                        </span>
                        <span className="border border-[#B8AA95] bg-[#EDE5D4] px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-[#5C5044]">
                          {t(locale, `status.${step.status}` as I18nKey)}
                        </span>
                      </div>
                      <MarkdownView content={step.output} locale={locale} />
                    </div>
                  ))}
              </>
            ) : (
              <div className="border border-dashed border-[#B8AA95] bg-[#F5EFE2]/70 p-4 text-xs text-[#6B5F52]">
                {t(locale, 'inspector.noDeliverables')}
              </div>
            )}
          </div>
        )}

        {activeTab === 'config' && draft && selectedAgent && (
          <form onSubmit={handleSaveDraft} className="space-y-4 text-xs">
            {/* Office Default Model */}
            <div className="border-2 border-[#2A211B] bg-[#F5EFE2] p-3">
              <div className="mb-2 font-mono text-[10px] font-bold uppercase tracking-wider text-[#5C5044]">
                {t(locale, 'config.officeDefaultModel')}
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <select
                  value={office.defaultProvider}
                  onChange={(e) => {
                    const p = e.target.value as ProviderId;
                    onUpdateOfficeDefaults(p, PROVIDER_CATALOG[p].defaultModel);
                  }}
                  className="border-2 border-[#2A211B] bg-[#FBF8F1] px-2.5 py-2 text-xs font-semibold text-[#1F1A17]"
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
                  className="border-2 border-[#2A211B] bg-[#FBF8F1] px-2.5 py-2 text-xs font-semibold text-[#1F1A17]"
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
                <span className="font-semibold text-[#5C5044]">{t(locale, 'config.agentName')}</span>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  required
                  className="w-full border-2 border-[#2A211B] bg-[#FFFFFF] px-2.5 py-2 text-xs font-medium text-[#1F1A17]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-semibold text-[#5C5044]">{t(locale, 'config.agentRole')}</span>
                <input
                  type="text"
                  maxLength={60}
                  value={draft.role}
                  onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                  required
                  className="w-full border-2 border-[#2A211B] bg-[#FFFFFF] px-2.5 py-2 text-xs font-medium text-[#1F1A17]"
                />
              </label>
            </div>

            {/* Real Pixel Portrait Picker */}
            <div className="space-y-1.5">
              <span className="font-semibold text-[#5C5044]">{t(locale, 'config.avatar')}</span>
              <div className="flex flex-wrap gap-2">
                {AVATAR_IDS.map((id: AvatarId) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDraft({ ...draft, avatarId: id })}
                    className={`flex items-center justify-center border-2 p-1 transition ${
                      draft.avatarId === id
                        ? 'border-[#E0532F] bg-[#FFF6D8] shadow-[2px_2px_0_#2A211B]'
                        : 'border-[#D7CCB8] bg-[#F5EFE2] hover:border-[#2A211B]'
                    }`}
                    title={id}
                  >
                    <AgentAvatar avatarId={id} size={28} />
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Per-Agent Model Override */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="font-semibold text-[#5C5044]">{t(locale, 'config.provider')}</span>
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
                  className="w-full border-2 border-[#2A211B] bg-[#FFFFFF] px-2.5 py-2 text-xs font-medium text-[#1F1A17]"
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
                <span className="font-semibold text-[#5C5044]">{t(locale, 'config.model')}</span>
                <input
                  type="text"
                  value={draft.model ?? ''}
                  onChange={(e) =>
                    setDraft({ ...draft, model: e.target.value.trim() || undefined })
                  }
                  placeholder={t(locale, 'config.customModelPlaceholder')}
                  className="w-full border-2 border-[#2A211B] bg-[#FFFFFF] px-2.5 py-2 font-mono text-xs text-[#1F1A17] placeholder-[#8C7E6D]"
                />
              </label>
            </div>

            {/* System Prompt */}
            <label className="block space-y-1">
              <span className="font-semibold text-[#5C5044]">
                {t(locale, 'config.systemPrompt')}
              </span>
              <textarea
                value={draft.systemPrompt}
                onChange={(e) => setDraft({ ...draft, systemPrompt: e.target.value })}
                rows={4}
                required
                className="w-full border-2 border-[#2A211B] bg-[#FFFFFF] p-2.5 text-xs leading-relaxed text-[#1F1A17]"
              />
            </label>

            {/* Approval Toggle */}
            <label className="flex cursor-pointer items-center gap-2 border border-[#D7CCB8] bg-[#F5EFE2] p-2.5">
              <input
                type="checkbox"
                checked={draft.requireApproval}
                onChange={(e) => setDraft({ ...draft, requireApproval: e.target.checked })}
                className="h-4 w-4 accent-[#E0532F]"
              />
              <span className="font-medium text-[#1F1A17]">
                {t(locale, 'config.requireApproval')}
              </span>
            </label>

            {/* Order + Save + Remove */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={agentOrderIdx <= 0}
                  onClick={() => onMoveAgent(selectedAgent.id, 'up')}
                  className="studio-btn-flat inline-flex items-center gap-1 bg-[#F5EFE2] px-2.5 py-1.5 font-semibold text-[#1F1A17] hover:bg-[#EDE5D4] disabled:opacity-40"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                  <span>{t(locale, 'config.moveUp')}</span>
                </button>
                <button
                  type="button"
                  disabled={agentOrderIdx < 0 || agentOrderIdx >= sortedAgents.length - 1}
                  onClick={() => onMoveAgent(selectedAgent.id, 'down')}
                  className="studio-btn-flat inline-flex items-center gap-1 bg-[#F5EFE2] px-2.5 py-1.5 font-semibold text-[#1F1A17] hover:bg-[#EDE5D4] disabled:opacity-40"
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
                    className="studio-btn-flat inline-flex items-center gap-1 border-[#C0392B] bg-[#FCE8E6] px-2.5 py-1.5 font-semibold text-[#C0392B] hover:bg-[#F9D5D0]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{t(locale, 'config.removeAgent')}</span>
                  </button>
                )}
                <button
                  type="submit"
                  className="studio-btn bg-[#E0532F] px-4 py-1.5 font-bold text-[#FBF8F1] hover:bg-[#C84322]"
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
