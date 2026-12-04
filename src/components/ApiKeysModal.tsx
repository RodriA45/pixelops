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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A17]/55 p-4 backdrop-blur-[2px]">
      <div className="studio-frame w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between border-b-2 border-[#2A211B] bg-[#EDE5D4] px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#1F1A17]">
            <KeyRound className="h-4 w-4 text-[#E0532F]" />
            <span>{t(locale, 'keys.title')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="studio-btn-flat bg-[#FBF8F1] p-1 text-[#1F1A17] hover:bg-[#F5EFE2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5 text-xs">
          <div className="flex items-start gap-2 border-2 border-[#2E7D4F] bg-[#E6F4EC] p-3 text-[#1E5635]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#2E7D4F]" />
            <p className="font-medium leading-relaxed">{t(locale, 'keys.subtitle')}</p>
          </div>

          <div className="space-y-3">
            {PROVIDER_LIST.map((provider) => {
              const hasLocal = Boolean(keys[provider.id]?.trim());
              const hasEnv = envStatus[provider.id];
              return (
                <label key={provider.id} className="block space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1F1A17]">{provider.name}</span>
                    <span
                      className={`border px-2 py-0.5 font-mono text-[10px] font-bold ${
                        hasLocal
                          ? 'border-[#2E7D4F] bg-[#E6F4EC] text-[#1E5635]'
                          : hasEnv
                            ? 'border-[#3E6FB0] bg-[#E8F1FA] text-[#244A7C]'
                            : 'border-[#D7CCB8] bg-[#EDE5D4] text-[#6B5F52]'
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
                    className="w-full border-2 border-[#2A211B] bg-[#FFFFFF] px-3 py-2 font-mono text-xs text-[#1F1A17] placeholder-[#8C7E6D] focus:outline-none"
                  />
                </label>
              );
            })}
          </div>

          <label className="flex cursor-pointer items-start gap-2 border border-[#D7CCB8] bg-[#F5EFE2] p-3 text-[#3B332C]">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#E0532F]"
            />
            <span className="font-medium">{t(locale, 'keys.remember')}</span>
          </label>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                onClearAll();
                setKeys({});
                setRemember(false);
              }}
              className="studio-btn-flat inline-flex items-center gap-1 border-[#C0392B] bg-[#FCE8E6] px-3 py-2 font-semibold text-[#C0392B] hover:bg-[#F9D5D0]"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t(locale, 'keys.clearAll')}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="studio-btn-flat bg-[#F5EFE2] px-3.5 py-2 font-semibold text-[#1F1A17] hover:bg-[#EDE5D4]"
              >
                {t(locale, 'common.cancel')}
              </button>
              <button
                type="submit"
                className="studio-btn bg-[#E0532F] px-4 py-2 font-bold text-[#FBF8F1] hover:bg-[#C84322]"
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
