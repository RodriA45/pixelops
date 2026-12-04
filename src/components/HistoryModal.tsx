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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="flex max-h-[82vh] w-full max-w-lg flex-col rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <History className="h-4 w-4 text-sky-400" />
            <span>{t(locale, 'history.title')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-5 text-xs">
          <p className="text-slate-400">{t(locale, 'history.subtitle')}</p>

          {runs.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center text-slate-400">
              {t(locale, 'history.empty')}
            </div>
          ) : (
            runs.map((run) => (
              <div
                key={run.id}
                className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 transition hover:border-slate-700"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-white">
                      {run.officeName}{' '}
                      <span className="ml-1 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                        {run.mode}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-slate-300">{run.prompt}</p>
                    <div className="mt-1.5 text-[10px] text-slate-500">
                      {new Date(run.createdAt).toLocaleString(locale === 'es' ? 'es-AR' : 'en-US')} •{' '}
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
                      className="rounded-lg bg-slate-800 px-2.5 py-1.5 font-medium text-sky-300 hover:bg-slate-700"
                    >
                      {t(locale, 'history.open')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRun(run.id)}
                      aria-label={t(locale, 'history.delete')}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300"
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
