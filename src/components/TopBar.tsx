'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  CopyPlus,
  Download,
  History,
  KeyRound,
  MoreVertical,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Locale, OfficeConfig, RunMode } from '@/lib/types';
import { t } from '@/lib/i18n';

interface TopBarProps {
  locale: Locale;
  offices: OfficeConfig[];
  activeOfficeId: string;
  mode: RunMode;
  hasAnyKeyOrEnv: boolean;
  onSelectOffice: (officeId: string) => void;
  onCreateOffice: () => void;
  onDuplicateOffice: () => void;
  onDeleteOffice: () => void;
  onResetTemplates: () => void;
  onExportJson: () => void;
  onImportJsonFile: (file: File) => void;
  onModeChange: (mode: RunMode) => void;
  onLocaleChange: (locale: Locale) => void;
  onOpenApiKeys: () => void;
  onOpenHistory: () => void;
}

export function TopBar({
  locale,
  offices,
  activeOfficeId,
  mode,
  hasAnyKeyOrEnv,
  onSelectOffice,
  onCreateOffice,
  onDuplicateOffice,
  onDeleteOffice,
  onResetTemplates,
  onExportJson,
  onImportJsonFile,
  onModeChange,
  onLocaleChange,
  onOpenApiKeys,
  onOpenHistory,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (menuContainerRef.current && !menuContainerRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJsonFile(file);
      e.target.value = '';
    }
    setMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 border-b-2 border-[#2A211B] bg-[#FBF8F1]">
      <div className="mx-auto flex w-full max-w-[1480px] flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-5">
        {/* Left: Brand + Office Switcher */}
        <div className="flex w-full min-w-0 items-center gap-2 sm:w-auto">
          <div className="flex shrink-0 items-center gap-2.5">
            <span className="font-pixel flex h-8 w-8 shrink-0 items-center justify-center border-2 border-[#2A211B] bg-[#E0532F] text-xs font-bold text-[#FBF8F1] shadow-[2px_2px_0_#2A211B]">
              PO
            </span>
            <div className="hidden leading-none md:block">
              <div className="font-pixel text-sm font-bold tracking-tight text-[#1F1A17]">
                {t(locale, 'app.brand')}
              </div>
              <div className="mt-1 font-mono text-[10px] uppercase tracking-wider text-[#6B5F52]">
                {t(locale, 'app.subtitle')}
              </div>
            </div>
          </div>

          <span className="hidden h-5 w-[1.5px] bg-[#D7CCB8] md:inline-block" />

          <select
            aria-label={t(locale, 'topbar.office')}
            value={activeOfficeId}
            onChange={(e) => onSelectOffice(e.target.value)}
            className="min-w-0 flex-1 truncate border-2 border-[#2A211B] bg-[#F5EFE2] px-2.5 py-1.5 text-xs font-semibold text-[#1F1A17] focus:bg-[#FBF8F1] focus:outline-none sm:w-[215px] sm:flex-initial"
          >
            {offices.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>

          {/* Office Actions Menu */}
          <div ref={menuContainerRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={t(locale, 'topbar.menu')}
              className="studio-btn-flat inline-flex h-8 w-8 items-center justify-center bg-[#F5EFE2] text-[#1F1A17] hover:bg-[#EDE5D4]"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div className="studio-frame absolute left-0 z-40 mt-1.5 w-52 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onCreateOffice();
                  }}
                  className="flex w-full items-center gap-2 px-2.5 py-2 text-left font-medium text-[#1F1A17] hover:bg-[#EDE5D4]"
                >
                  <Plus className="h-3.5 w-3.5 text-[#E0532F]" />
                  <span>{t(locale, 'topbar.newOffice')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDuplicateOffice();
                  }}
                  className="flex w-full items-center gap-2 px-2.5 py-2 text-left font-medium text-[#1F1A17] hover:bg-[#EDE5D4]"
                >
                  <CopyPlus className="h-3.5 w-3.5 text-[#3E6FB0]" />
                  <span>{t(locale, 'topbar.duplicateOffice')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onExportJson();
                  }}
                  className="flex w-full items-center gap-2 px-2.5 py-2 text-left font-medium text-[#1F1A17] hover:bg-[#EDE5D4]"
                >
                  <Download className="h-3.5 w-3.5 text-[#2E7D4F]" />
                  <span>{t(locale, 'topbar.exportJson')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center gap-2 px-2.5 py-2 text-left font-medium text-[#1F1A17] hover:bg-[#EDE5D4]"
                >
                  <Upload className="h-3.5 w-3.5 text-[#7A5BA6]" />
                  <span>{t(locale, 'topbar.importJson')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onResetTemplates();
                  }}
                  className="flex w-full items-center gap-2 px-2.5 py-2 text-left font-medium text-[#6B5F52] hover:bg-[#EDE5D4] hover:text-[#1F1A17]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t(locale, 'topbar.resetTemplates')}</span>
                </button>
                {offices.length > 1 && (
                  <>
                    <div className="my-1 border-t border-[#D7CCB8]" />
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onDeleteOffice();
                      }}
                      className="flex w-full items-center gap-2 px-2.5 py-2 text-left font-semibold text-[#C0392B] hover:bg-[#FCE8E6]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{t(locale, 'topbar.deleteOffice')}</span>
                    </button>
                  </>
                )}
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        </div>

        {/* Right: Mode Toggle + Language + API Keys + History */}
        <div className="flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-end sm:gap-2">
          {/* Demo | Real segmented toggle */}
          <div
            className="inline-flex border-2 border-[#2A211B] bg-[#EDE5D4] p-0.5 text-[11px]"
            title={mode === 'demo' ? t(locale, 'mode.demoHint') : t(locale, 'mode.realHint')}
          >
            <button
              type="button"
              onClick={() => onModeChange('demo')}
              className={`px-2 py-1 font-bold transition sm:px-2.5 ${
                mode === 'demo'
                  ? 'bg-[#E0532F] text-[#FBF8F1]'
                  : 'text-[#6B5F52] hover:text-[#1F1A17]'
              }`}
            >
              {t(locale, 'mode.demo')}
            </button>
            <button
              type="button"
              onClick={() => onModeChange('real')}
              className={`px-2 py-1 font-bold transition sm:px-2.5 ${
                mode === 'real'
                  ? 'bg-[#2E7D4F] text-[#FBF8F1]'
                  : 'text-[#6B5F52] hover:text-[#1F1A17]'
              }`}
            >
              {t(locale, 'mode.real')}
            </button>
          </div>

          {/* ES | EN switcher */}
          <div className="inline-flex border-2 border-[#2A211B] bg-[#EDE5D4] p-0.5 font-mono text-[11px] font-bold">
            <button
              type="button"
              onClick={() => onLocaleChange('es')}
              className={`px-1.5 py-1 transition sm:px-2 ${
                locale === 'es'
                  ? 'bg-[#2A211B] text-[#FBF8F1]'
                  : 'text-[#6B5F52] hover:text-[#1F1A17]'
              }`}
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => onLocaleChange('en')}
              className={`px-1.5 py-1 transition sm:px-2 ${
                locale === 'en'
                  ? 'bg-[#2A211B] text-[#FBF8F1]'
                  : 'text-[#6B5F52] hover:text-[#1F1A17]'
              }`}
            >
              EN
            </button>
          </div>

          {/* API Keys */}
          <button
            type="button"
            onClick={onOpenApiKeys}
            className="studio-btn-flat inline-flex items-center gap-1.5 bg-[#F5EFE2] px-2 py-1.5 text-xs font-semibold text-[#1F1A17] hover:bg-[#EDE5D4] sm:px-2.5"
          >
            <KeyRound className="h-3.5 w-3.5 text-[#E0532F]" />
            <span className="hidden sm:inline">{t(locale, 'topbar.apiKeys')}</span>
            <span
              className={`h-2 w-2 rounded-full border border-[#2A211B]/40 ${
                hasAnyKeyOrEnv ? 'bg-[#2E7D4F]' : 'bg-[#D7CCB8]'
              }`}
            />
          </button>

          {/* History */}
          <button
            type="button"
            onClick={onOpenHistory}
            className="studio-btn-flat inline-flex items-center gap-1.5 bg-[#F5EFE2] px-2 py-1.5 text-xs font-semibold text-[#1F1A17] hover:bg-[#EDE5D4] sm:px-2.5"
          >
            <History className="h-3.5 w-3.5 text-[#3E6FB0]" />
            <span className="hidden md:inline">{t(locale, 'topbar.history')}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
