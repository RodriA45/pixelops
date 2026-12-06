'use client';

import React, { useEffect } from 'react';
import {
  Activity,
  BarChart3,
  CheckCircle2,
  Clock,
  Coins,
  Cpu,
  MessageSquare,
  X,
} from 'lucide-react';
import type {
  AvatarId,
  KanbanTask,
  Locale,
  OfficeConfig,
  WorkflowRun,
} from '@/lib/types';
import { computeOfficeAnalytics } from '@/lib/analytics';
import { t, type I18nKey } from '@/lib/i18n';

const AVATAR_CARD_BG: Record<AvatarId, string> = {
  cobalt: '#60a5fa',
  emerald: '#6ee7b7',
  amber: '#fcd34d',
  violet: '#c4b5fd',
  rose: '#fda4af',
  slate: '#93c5fd',
};

interface AnalyticsModalProps {
  open: boolean;
  locale: Locale;
  office: OfficeConfig;
  runs: WorkflowRun[];
  activeRun: WorkflowRun | null;
  tasks: KanbanTask[];
  totalChatMessages: number;
  onClose: () => void;
  onSelectRun: (run: WorkflowRun) => void;
}

export function AnalyticsModal({
  open,
  locale,
  office,
  runs,
  activeRun,
  tasks,
  totalChatMessages,
  onClose,
  onSelectRun,
}: AnalyticsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const summary = computeOfficeAnalytics(office, runs, activeRun, tasks, totalChatMessages);
  const maxAgentTokens = Math.max(1, ...summary.agentStats.map((a) => a.tokens));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(locale, 'analytics.title')}
        className="app-card flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl"
      >
        <div
          className="flex items-center justify-between gap-3 border-b px-5 py-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-bold sm:text-base" style={{ color: 'var(--text)' }}>
              <BarChart3 className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="truncate">{t(locale, 'analytics.title')}</span>
              <span
                className="truncate rounded-md border px-2 py-0.5 text-[11px] font-medium"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--surface-2)',
                  color: 'var(--text-2)',
                }}
              >
                {office.name}
              </span>
            </div>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
              {t(locale, 'analytics.subtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(locale, 'common.close')}
            className="rounded-lg p-1.5 transition hover:bg-[var(--surface-hover)]"
            style={{ color: 'var(--muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
          {/* Top 4 KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div
              className="rounded-xl border p-3.5"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}
            >
              <div className="flex items-center justify-between text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                <span>{t(locale, 'analytics.missions')}</span>
                <CheckCircle2 className="h-3.5 w-3.5" style={{ color: 'var(--ios-green)' }} />
              </div>
              <div className="mt-1.5 text-2xl font-bold" style={{ color: 'var(--text)' }}>
                {summary.totalRuns}
              </div>
              <div className="mt-0.5 font-mono text-[11px]" style={{ color: 'var(--muted)' }}>
                {summary.successRatePct}% {t(locale, 'analytics.successRate')}
              </div>
            </div>

            <div
              className="rounded-xl border p-3.5"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}
            >
              <div className="flex items-center justify-between text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                <span>{t(locale, 'analytics.tokens')}</span>
                <Cpu className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
              </div>
              <div className="mt-1.5 text-2xl font-bold" style={{ color: 'var(--text)' }}>
                {summary.totalTokens.toLocaleString()}
              </div>
              <div className="mt-0.5 font-mono text-[11px]" style={{ color: 'var(--muted)' }}>
                {summary.totalInputTokens.toLocaleString()} in · {summary.totalOutputTokens.toLocaleString()} out
              </div>
            </div>

            <div
              className="rounded-xl border p-3.5"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}
            >
              <div className="flex items-center justify-between text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                <span>{t(locale, 'analytics.estCost')}</span>
                <Coins className="h-3.5 w-3.5" style={{ color: 'var(--ios-orange)' }} />
              </div>
              <div className="mt-1.5 text-2xl font-bold" style={{ color: 'var(--text)' }}>
                ${summary.estimatedCostUsd.toFixed(4)}
              </div>
              <div className="mt-0.5 text-[10.5px]" style={{ color: 'var(--muted)' }}>
                {t(locale, 'analytics.demoFreeNote')}
              </div>
            </div>

            <div
              className="rounded-xl border p-3.5"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}
            >
              <div className="flex items-center justify-between text-[11px] font-medium" style={{ color: 'var(--muted)' }}>
                <span>{t(locale, 'analytics.avgDuration')}</span>
                <Clock className="h-3.5 w-3.5 text-indigo-400" />
              </div>
              <div className="mt-1.5 text-2xl font-bold" style={{ color: 'var(--text)' }}>
                {summary.avgDurationSec}s
              </div>
              <div className="mt-0.5 flex items-center gap-2 font-mono text-[11px]" style={{ color: 'var(--muted)' }}>
                <span>{summary.totalRevisions} rev</span>
                <span>·</span>
                <span className="inline-flex items-center gap-0.5">
                  <MessageSquare className="h-3 w-3" />
                  {summary.totalChatMessages}
                </span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Agent Leaderboard */}
            <div
              className="rounded-xl border p-4 lg:col-span-2"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
            >
              <h3 className="mb-3 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                <Activity className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                <span>{t(locale, 'analytics.agentLeaderboard')}</span>
              </h3>

              <div className="space-y-3">
                {summary.agentStats.map((row) => {
                  const pct = Math.max(4, Math.round((row.tokens / maxAgentTokens) * 100));
                  return (
                    <div key={row.agentId} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-7 w-7 shrink-0 overflow-hidden rounded-lg border"
                            style={{
                              backgroundColor: AVATAR_CARD_BG[row.avatarId] ?? '#60a5fa',
                              borderColor: 'rgba(255,255,255,0.2)',
                            }}
                          >
                            <img
                              src={`/sprites/${row.avatarId}-portrait.png`}
                              alt={row.name}
                              className="h-full w-full object-contain object-bottom"
                            />
                          </span>
                          <div className="min-w-0">
                            <span className="font-bold" style={{ color: 'var(--text)' }}>
                              {row.name}
                            </span>{' '}
                            <span className="text-[11px]" style={{ color: 'var(--muted)' }}>
                              · {row.role}
                            </span>
                          </div>
                        </div>

                        <div className="shrink-0 font-mono text-[11px]" style={{ color: 'var(--text-2)' }}>
                          {row.tokens.toLocaleString()} tok · {row.stepsCompleted}{' '}
                          {locale === 'es' ? 'pasos' : 'steps'}
                        </div>
                      </div>

                      <div
                        className="h-2 w-full overflow-hidden rounded-full"
                        style={{ backgroundColor: 'var(--surface-2)' }}
                      >
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${row.tokens > 0 ? pct : 0}%`,
                            backgroundColor: 'var(--accent)',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Provider & Mode Breakdown */}
            <div
              className="rounded-xl border p-4"
              style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
            >
              <h3 className="mb-3 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
                {t(locale, 'analytics.providerSplit')}
              </h3>

              <div className="space-y-2.5 text-xs">
                <div
                  className="flex items-center justify-between rounded-lg border px-3 py-2"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}
                >
                  <span style={{ color: 'var(--text-2)' }}>{t(locale, 'mode.demo')}</span>
                  <span className="font-mono font-bold" style={{ color: 'var(--text)' }}>
                    {summary.modeBreakdown.demo}
                  </span>
                </div>
                <div
                  className="flex items-center justify-between rounded-lg border px-3 py-2"
                  style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}
                >
                  <span style={{ color: 'var(--text-2)' }}>{t(locale, 'mode.real')}</span>
                  <span className="font-mono font-bold" style={{ color: 'var(--ios-green)' }}>
                    {summary.modeBreakdown.real}
                  </span>
                </div>

                <div className="my-2 h-px" style={{ backgroundColor: 'var(--border)' }} />

                {summary.providerBreakdown.map((pb) => (
                  <div key={pb.provider} className="flex items-center justify-between text-[11px]">
                    <span className="font-medium" style={{ color: 'var(--text-2)' }}>
                      {pb.label}
                    </span>
                    <span className="font-mono" style={{ color: 'var(--muted)' }}>
                      {pb.count} · {pb.tokens.toLocaleString()} tok
                    </span>
                  </div>
                ))}

                <div className="my-2 h-px" style={{ backgroundColor: 'var(--border)' }} />
                <div className="flex items-center justify-between text-[11px]">
                  <span style={{ color: 'var(--muted)' }}>Kanban</span>
                  <span className="font-mono" style={{ color: 'var(--text-2)' }}>
                    {summary.tasksDone} ✓ / {summary.tasksOpen} open
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Missions */}
          <div
            className="rounded-xl border p-4"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
          >
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--muted)' }}>
              {t(locale, 'analytics.recentMissions')}
            </h3>
            {summary.recentRuns.length === 0 ? (
              <p className="text-xs" style={{ color: 'var(--muted)' }}>
                {t(locale, 'analytics.noRuns')}
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {summary.recentRuns.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      onSelectRun(r);
                      onClose();
                    }}
                    className="rounded-xl border p-3 text-left transition hover:border-[var(--border-strong)]"
                    style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-mono uppercase" style={{ color: 'var(--accent)' }}>
                        {r.mode}
                      </span>
                      <span style={{ color: 'var(--muted)' }}>
                        {t(locale, `status.${r.status}` as I18nKey)}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs font-medium" style={{ color: 'var(--text)' }}>
                      {r.prompt}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
