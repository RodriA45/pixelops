'use client';

import React from 'react';
import { History, Trash2, X } from 'lucide-react';
import type { Locale, WorkflowRun } from '@/lib/types';
import { t, type I18nKey } from '@/lib/i18n';

interface HistoryModalProps {
  open: boolean;
  locale: Locale;
  runs: WorkflowRun[];
  onClose: () => void;
  onSelectRun: (run: WorkflowRun) => void;
  onDeleteRun: (runId: string) => void;
}

export function HistoryModal({
  open,
  locale,
  runs,
  onClose,
  onSelectRun,
  onDeleteRun,
}: HistoryModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="app-card flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl">
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--text)' }}>
            <History className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <span>{t(locale, 'history.title')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 transition hover:bg-[var(--surface-hover)]"
            style={{ color: 'var(--muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-5 text-xs">
          <p style={{ color: 'var(--muted)' }}>{t(locale, 'history.subtitle')}</p>

          {runs.length === 0 ? (
            <div
              className="rounded-xl border border-dashed p-6 text-center"
              style={{ borderColor: 'var(--border-strong)', color: 'var(--muted)' }}
            >
              {t(locale, 'history.empty')}
            </div>
          ) : (
            runs.map((run) => (
              <div
                key={run.id}
                className="rounded-xl border p-3.5 transition hover:border-[var(--border-strong)]"
                style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold" style={{ color: 'var(--text)' }}>
                      {run.officeName}{' '}
                      <span
                        className="ml-1 rounded px-1.5 py-0.5 font-mono text-[10px] uppercase"
                        style={{ backgroundColor: 'var(--surface)', color: 'var(--muted)' }}
                      >
                        {run.mode}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2" style={{ color: 'var(--text-2)' }}>
                      {run.prompt}
                    </p>
                    <div className="mt-1.5 font-mono text-[10px]" style={{ color: 'var(--muted)' }}>
                      {new Date(run.createdAt).toLocaleString(locale === 'es' ? 'es-AR' : 'en-US')} ·{' '}
                      {t(locale, `status.${run.status}` as I18nKey)}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectRun(run);
                        onClose();
                      }}
                      className="app-btn-secondary rounded-lg px-2.5 py-1.5 font-medium"
                    >
                      {t(locale, 'history.open')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRun(run.id)}
                      aria-label={t(locale, 'history.delete')}
                      className="rounded-lg p-1.5 transition hover:bg-rose-500/15 hover:text-rose-500"
                      style={{ color: 'var(--muted)' }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
