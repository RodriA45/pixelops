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
    <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-slate-950/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-4">
        {/* Left: Brand + Office Selector */}
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-400/15 font-mono text-sm font-black text-amber-300">
              PO
            </span>
            <div className="hidden leading-tight md:block">
              <div className="text-sm font-bold tracking-tight text-white">
                {t(locale, 'app.brand')}
              </div>
              <div className="text-[10px] text-slate-400">{t(locale, 'app.subtitle')}</div>
            </div>
          </div>

          <select
            aria-label={t(locale, 'topbar.office')}
            value={activeOfficeId}
            onChange={(e) => onSelectOffice(e.target.value)}
            className="max-w-[175px] truncate rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:border-amber-400 focus:outline-none sm:max-w-[230px]"
          >
            {offices.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>

          {/* Office Actions Dropdown (New/Duplicate/Delete/Export/Import) */}
          <div ref={menuContainerRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={t(locale, 'topbar.menu')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 transition hover:border-slate-600 hover:text-white"
            >
              <MoreVertical className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div className="absolute left-0 z-40 mt-1.5 w-52 overflow-hidden rounded-xl border border-slate-700 bg-slate-900 p-1 text-xs shadow-2xl">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onCreateOffice();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-slate-200 hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5 text-amber-400" />
                    <span>{t(locale, 'topbar.newOffice')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onDuplicateOffice();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-slate-200 hover:bg-slate-800"
                  >
                    <CopyPlus className="h-3.5 w-3.5 text-sky-400" />
                    <span>{t(locale, 'topbar.duplicateOffice')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onExportJson();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-slate-200 hover:bg-slate-800"
                  >
                    <Download className="h-3.5 w-3.5 text-emerald-400" />
                    <span>{t(locale, 'topbar.exportJson')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-slate-200 hover:bg-slate-800"
                  >
                    <Upload className="h-3.5 w-3.5 text-violet-400" />
                    <span>{t(locale, 'topbar.importJson')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onResetTemplates();
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-slate-200 hover:bg-slate-800"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-slate-400" />
                    <span>{t(locale, 'topbar.resetTemplates')}</span>
                  </button>
                  {offices.length > 1 && (
                    <>
                      <div className="my-1 border-t border-slate-800" />
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onDeleteOffice();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-rose-300 hover:bg-rose-500/15"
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
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Demo | Real segmented toggle */}
          <div
            className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-0.5 text-xs"
            title={mode === 'demo' ? t(locale, 'mode.demoHint') : t(locale, 'mode.realHint')}
          >
            <button
              type="button"
              onClick={() => onModeChange('demo')}
              className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                mode === 'demo'
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t(locale, 'mode.demo')}
            </button>
            <button
              type="button"
              onClick={() => onModeChange('real')}
              className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                mode === 'real'
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {t(locale, 'mode.real')}
            </button>
          </div>

          {/* ES | EN switcher */}
          <div className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => onLocaleChange('es')}
              className={`rounded-lg px-2 py-1 transition ${
                locale === 'es' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => onLocaleChange('en')}
              className={`rounded-lg px-2 py-1 transition ${
                locale === 'en' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              EN
            </button>
          </div>

          {/* API Keys */}
          <button
            type="button"
            onClick={onOpenApiKeys}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:text-white"
          >
            <KeyRound className="h-3.5 w-3.5 text-amber-400" />
            <span className="hidden sm:inline">{t(locale, 'topbar.apiKeys')}</span>
            <span
              className={`h-2 w-2 rounded-full ${
                hasAnyKeyOrEnv ? 'bg-emerald-400' : 'bg-slate-600'
              }`}
            />
          </button>

          {/* History */}
          <button
            type="button"
            onClick={onOpenHistory}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:text-white"
          >
            <History className="h-3.5 w-3.5 text-sky-400" />
            <span className="hidden md:inline">{t(locale, 'topbar.history')}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
