'use client';

import React, { useEffect, useState } from 'react';
import { ExternalLink, KeyRound, ShieldCheck, Trash2, X } from 'lucide-react';
import type { Locale, ProviderEnvStatus, ProviderKeyMap } from '@/lib/types';
import { t } from '@/lib/i18n';
import { PROVIDER_LIST } from '@/lib/providers';

interface ApiKeysModalProps {
  open: boolean;
  locale: Locale;
  initialKeys: ProviderKeyMap;
  initialRemember: boolean;
  envStatus: ProviderEnvStatus;
  onClose: () => void;
  onSave: (keys: ProviderKeyMap, remember: boolean) => void;
  onClearAll: () => void;
}

export function ApiKeysModal({
  open,
  locale,
  initialKeys,
  initialRemember,
  envStatus,
  onClose,
  onSave,
  onClearAll,
}: ApiKeysModalProps) {
  const [keys, setKeys] = useState<ProviderKeyMap>(initialKeys);
  const [remember, setRemember] = useState(initialRemember);

  useEffect(() => {
    if (open) {
      setKeys({ ...initialKeys });
      setRemember(initialRemember);
    }
  }, [open, initialKeys, initialRemember]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(keys, remember);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="app-card w-full max-w-lg overflow-hidden rounded-2xl">
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--text)' }}>
            <KeyRound className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <span>{t(locale, 'keys.title')}</span>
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

        <form onSubmit={handleSubmit} className="space-y-4 p-5 text-xs">
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-500">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <p className="leading-relaxed" style={{ color: 'var(--text-2)' }}>
              {t(locale, 'keys.subtitle')}
            </p>
          </div>

          <div className="space-y-3">
            {PROVIDER_LIST.map((provider) => {
              const hasLocal = Boolean(keys[provider.id]?.trim());
              const hasEnv = envStatus[provider.id];
              return (
                <label key={provider.id} className="block space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold" style={{ color: 'var(--text)' }}>
                        {provider.name}
                      </span>
                      {provider.id === 'google' && (
                        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-500">
                          {t(locale, 'keys.freeBadge')}
                        </span>
                      )}
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        hasLocal
                          ? 'bg-emerald-500/15 text-emerald-500'
                          : hasEnv
                            ? 'bg-sky-500/15 text-sky-500'
                            : ''
                      }`}
                      style={
                        !hasLocal && !hasEnv
                          ? { backgroundColor: 'var(--surface-2)', color: 'var(--muted)' }
                          : undefined
                      }
                    >
                      {hasLocal
                        ? t(locale, 'keys.configuredLocal')
                        : hasEnv
                          ? t(locale, 'keys.envActive')
                          : t(locale, 'keys.notConfigured')}
                    </span>
                  </div>
                  <input
                    type="password"
                    autoComplete="off"
                    value={keys[provider.id] ?? ''}
                    onChange={(e) => setKeys({ ...keys, [provider.id]: e.target.value })}
                    placeholder={provider.keyPlaceholder}
                    className="app-input w-full rounded-xl px-3 py-2 font-mono text-xs"
                  />
                </label>
              );
            })}
          </div>

          <div
            className="rounded-xl border p-3 space-y-1.5"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold" style={{ color: 'var(--text)' }}>
                {t(locale, 'keys.getFreeGemini')}
              </span>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold hover:underline"
                style={{ color: 'var(--accent)' }}
              >
                <span>aistudio.google.com</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
            <p className="leading-relaxed" style={{ color: 'var(--muted)' }}>
              {t(locale, 'keys.geminiSteps')}
            </p>
          </div>

          <div
            onClick={() => setRemember((v) => !v)}
            role="switch"
            aria-checked={remember}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                setRemember((v) => !v);
              }
            }}
            className="flex cursor-pointer items-center justify-between gap-3 rounded-[14px] border px-3.5 py-3 select-none"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}
          >
            <span style={{ color: 'var(--text-2)' }}>{t(locale, 'keys.remember')}</span>
            <span className="ios-switch" data-checked={remember}>
              <span className="ios-switch-thumb" />
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onClearAll();
                setKeys({});
                setRemember(false);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 font-medium text-rose-500 transition hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t(locale, 'keys.clearAll')}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="app-btn-secondary rounded-xl px-3.5 py-2 font-medium"
              >
                {t(locale, 'common.cancel')}
              </button>
              <button
                type="submit"
                className="app-btn-primary rounded-full px-5 py-2 font-semibold"
              >
                {t(locale, 'keys.save')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
