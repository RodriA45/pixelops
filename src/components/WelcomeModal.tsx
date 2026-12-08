'use client';

import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Briefcase,
  Code2,
  Compass,
  KeyRound,
  Megaphone,
  Sparkles,
  X,
} from 'lucide-react';
import type { Locale, OfficeConfig, OfficeTemplateKey } from '@/lib/types';
import { t } from '@/lib/i18n';

interface WelcomeModalProps {
  open: boolean;
  locale: Locale;
  offices: OfficeConfig[];
  activeOfficeId: string;
  onSelectOffice: (officeId: string) => void;
  onOpenApiKeys: () => void;
  onClose: () => void;
}

const TEMPLATE_META: Record<
  Exclude<OfficeTemplateKey, 'custom'>,
  { icon: React.ComponentType<{ className?: string }>; badgeEs: string; badgeEn: string; accent: string }
> = {
  'creative-studio': {
    icon: Megaphone,
    badgeEs: 'Creadores & Redes',
    badgeEn: 'Creators & Social',
    accent: '#ec4899',
  },
  'business-launch': {
    icon: Briefcase,
    badgeEs: 'Emprendedores',
    badgeEn: 'Founders & Sales',
    accent: '#0a84ff',
  },
  'life-planner': {
    icon: Compass,
    badgeEs: 'Viajes & Día a día',
    badgeEn: 'Travel & Daily Life',
    accent: '#f59e0b',
  },
  'research-studio': {
    icon: BookOpen,
    badgeEs: 'Estudiantes',
    badgeEn: 'Study & Learning',
    accent: '#8b5cf6',
  },
  'dev-squad': {
    icon: Code2,
    badgeEs: 'Programación',
    badgeEn: 'Software Dev',
    accent: '#10b981',
  },
};

export function WelcomeModal({
  open,
  locale,
  offices,
  activeOfficeId,
  onSelectOffice,
  onOpenApiKeys,
  onClose,
}: WelcomeModalProps) {
  const [pickedId, setPickedId] = useState(activeOfficeId);

  useEffect(() => {
    if (open) setPickedId(activeOfficeId);
  }, [open, activeOfficeId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const starterOffices = offices.filter((o) => o.templateKey !== 'custom');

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
        aria-label={t(locale, 'welcome.title')}
        className="app-card flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl"
      >
        <div
          className="flex items-start justify-between gap-3 border-b px-5 py-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                <Sparkles className="h-3 w-3" />
                <span>100% {locale === 'es' ? 'Gratis' : 'Free'}</span>
              </span>
              <h2 className="text-sm font-bold sm:text-base" style={{ color: 'var(--text)' }}>
                {t(locale, 'welcome.title')}
              </h2>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
              {t(locale, 'welcome.subtitle')}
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

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          <div className="text-xs font-semibold" style={{ color: 'var(--text-2)' }}>
            {t(locale, 'welcome.pickOffice')}
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {starterOffices.map((office) => {
              const key = (office.templateKey ?? 'creative-studio') as Exclude<
                OfficeTemplateKey,
                'custom'
              >;
              const meta = TEMPLATE_META[key] ?? TEMPLATE_META['creative-studio'];
              const Icon = meta.icon;
              const selected = office.id === pickedId;

              return (
                <button
                  key={office.id}
                  type="button"
                  onClick={() => setPickedId(office.id)}
                  className="flex items-start gap-3 rounded-xl border p-3.5 text-left transition hover:border-[var(--border-strong)]"
                  style={
                    selected
                      ? {
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--accent)',
                        }
                      : {
                          backgroundColor: 'var(--surface-2)',
                          borderColor: 'var(--border)',
                        }
                  }
                >
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm"
                    style={{ backgroundColor: meta.accent }}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold" style={{ color: 'var(--text)' }}>
                        {office.name}
                      </span>
                      <span
                        className="rounded-md border px-1.5 py-0.5 text-[10px] font-medium"
                        style={{
                          borderColor: 'var(--border)',
                          backgroundColor: 'var(--surface)',
                          color: 'var(--muted)',
                        }}
                      >
                        {locale === 'es' ? meta.badgeEs : meta.badgeEn}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--muted)' }}>
                      {office.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div
            className="grid grid-cols-1 gap-2.5 rounded-xl border p-3.5 text-xs sm:grid-cols-2"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}
          >
            <p className="leading-relaxed" style={{ color: 'var(--text-2)' }}>
              {t(locale, 'welcome.freeDemoNote')}
            </p>
            <div className="space-y-1.5">
              <p className="leading-relaxed" style={{ color: 'var(--text-2)' }}>
                {t(locale, 'welcome.freeGeminiNote')}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenApiKeys();
                }}
                className="inline-flex items-center gap-1 font-semibold hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>{t(locale, 'keys.getFreeGemini')}</span>
              </button>
            </div>
          </div>
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3.5"
          style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="app-btn-secondary rounded-xl px-4 py-2 text-xs font-medium"
          >
            {t(locale, 'welcome.skipBtn')}
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectOffice(pickedId);
              onClose();
            }}
            className="app-btn-primary rounded-full px-5 py-2 text-xs font-semibold"
          >
            {t(locale, 'welcome.startBtn')}
          </button>
        </div>
      </div>
    </div>
  );
}
