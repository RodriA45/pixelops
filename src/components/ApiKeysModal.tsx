'use client';

import React, { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck, Trash2, X } from 'lucide-react';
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <KeyRound className="h-4 w-4 text-amber-400" />
            <span>{t(locale, 'keys.title')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 text-xs">
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-emerald-100">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <p>{t(locale, 'keys.subtitle')}</p>
          </div>

          <div className="space-y-3">
            {PROVIDER_LIST.map((provider) => {
              const hasLocal = Boolean(keys[provider.id]?.trim());
              const hasEnv = envStatus[provider.id];
              return (
                <label key={provider.id} className="block space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-200">{provider.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        hasLocal
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : hasEnv
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-slate-800 text-slate-400'
                      }`}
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
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                  />
                </label>
              );
            })}
          </div>

          <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-slate-300">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-amber-400"
            />
            <span>{t(locale, 'keys.remember')}</span>
          </label>

          <div className="flex items-center justify-between pt-1">
            <button
              type="button"
              onClick={() => {
                onClearAll();
                setKeys({});
                setRemember(false);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-rose-300 hover:bg-rose-500/20"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t(locale, 'keys.clearAll')}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-700 px-3.5 py-2 text-slate-300 hover:bg-slate-800"
              >
                {t(locale, 'common.cancel')}
              </button>
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-4 py-2 font-bold text-slate-950 hover:bg-amber-300"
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
