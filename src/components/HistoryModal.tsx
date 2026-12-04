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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A17]/55 p-4 backdrop-blur-[2px]">
      <div className="studio-frame flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b-2 border-[#2A211B] bg-[#EDE5D4] px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#1F1A17]">
            <History className="h-4 w-4 text-[#3E6FB0]" />
            <span>{t(locale, 'history.title')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="studio-btn-flat bg-[#FBF8F1] p-1 text-[#1F1A17] hover:bg-[#F5EFE2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-5 text-xs">
          <p className="text-[#6B5F52]">{t(locale, 'history.subtitle')}</p>

          {runs.length === 0 ? (
            <div className="border border-dashed border-[#B8AA95] bg-[#F5EFE2] p-6 text-center text-[#6B5F52]">
              {t(locale, 'history.empty')}
            </div>
          ) : (
            runs.map((run) => (
              <div
                key={run.id}
                className="border-2 border-[#2A211B] bg-[#FFFFFF] p-3.5 transition hover:bg-[#FBF8F1]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-extrabold text-[#1F1A17]">
                      {run.officeName}{' '}
                      <span className="ml-1 border border-[#2A211B] bg-[#EDE5D4] px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-[#1F1A17]">
                        {run.mode}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[#3B332C]">{run.prompt}</p>
                    <div className="mt-1.5 font-mono text-[10px] text-[#6B5F52]">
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
                      className="studio-btn-flat bg-[#F5EFE2] px-2.5 py-1.5 font-bold text-[#1F1A17] hover:bg-[#FFF6D8]"
                    >
                      {t(locale, 'history.open')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRun(run.id)}
                      aria-label={t(locale, 'history.delete')}
                      className="p-1.5 text-[#6B5F52] hover:bg-[#FCE8E6] hover:text-[#C0392B]"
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
