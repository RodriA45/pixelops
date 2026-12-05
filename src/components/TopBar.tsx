'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  CopyPlus,
  Download,
  History,
  Moon,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Settings,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Locale, OfficeConfig, RunMode, ThemeMode } from '@/lib/types';
import { t } from '@/lib/i18n';

interface TopBarProps {
  locale: Locale;
  theme: ThemeMode;
  offices: OfficeConfig[];
  activeOfficeId: string;
  mode: RunMode;
  hasAnyKeyOrEnv: boolean;
  onThemeChange: (theme: ThemeMode) => void;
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
  theme,
  offices,
  activeOfficeId,
  mode,
  hasAnyKeyOrEnv,
  onThemeChange,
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
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-2xl"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="mx-auto flex w-full max-w-[1520px] flex-wrap items-center justify-between gap-2.5 px-4 py-2.5 sm:px-6">
        {/* Left: Squircle Brand Icon + Office Picker + Actions Menu */}
        <div className="flex w-full min-w-0 items-center gap-2.5 sm:w-auto">
          <div className="flex shrink-0 items-center gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] font-mono text-[11px] font-bold tracking-tight"
              style={{
                background: 'linear-gradient(145deg, #1d8cff, #2563eb)',
                color: '#ffffff',
                boxShadow: 'inset 0 0.5px 0 rgba(255,255,255,0.4), 0 2px 8px rgba(10,132,255,0.32)',
              }}
            >
              PO
            </span>
            <span className="text-[15px] font-bold tracking-tight" style={{ color: 'var(--text)' }}>
              {t(locale, 'app.brand')}
            </span>
          </div>

          <select
            aria-label={t(locale, 'topbar.office')}
            value={activeOfficeId}
            onChange={(e) => onSelectOffice(e.target.value)}
            className="app-input min-w-0 flex-1 truncate rounded-[10px] px-3 py-1.5 text-xs font-medium sm:w-[215px] sm:flex-initial"
          >
            {offices.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>

          {/* Office Options Popover */}
          <div ref={menuContainerRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={t(locale, 'topbar.menu')}
              className="app-btn-secondary inline-flex h-8 w-8 items-center justify-center rounded-[10px]"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div className="app-card absolute left-0 z-40 mt-2 w-56 overflow-hidden rounded-[14px] p-1.5 text-[13px]">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onCreateOffice();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left font-medium transition hover:bg-[var(--surface-hover)]"
                >
                  <Plus className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                  <span>{t(locale, 'topbar.newOffice')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDuplicateOffice();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left font-medium transition hover:bg-[var(--surface-hover)]"
                >
                  <CopyPlus className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                  <span>{t(locale, 'topbar.duplicateOffice')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onExportJson();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left font-medium transition hover:bg-[var(--surface-hover)]"
                >
                  <Download className="h-4 w-4" style={{ color: 'var(--ios-green)' }} />
                  <span>{t(locale, 'topbar.exportJson')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left font-medium transition hover:bg-[var(--surface-hover)]"
                >
                  <Upload className="h-4 w-4 text-indigo-400" />
                  <span>{t(locale, 'topbar.importJson')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onResetTemplates();
                  }}
                  className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left font-medium transition hover:bg-[var(--surface-hover)]"
                  style={{ color: 'var(--muted)' }}
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>{t(locale, 'topbar.resetTemplates')}</span>
                </button>
                {offices.length > 1 && (
                  <>
                    <div className="my-1.5 h-px" style={{ backgroundColor: 'var(--border)' }} />
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onDeleteOffice();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left font-medium transition hover:bg-red-500/10"
                      style={{ color: 'var(--danger-text)' }}
                    >
                      <Trash2 className="h-4 w-4" />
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

        {/* Right: Mode, History, Theme Toggle, Language, API Keys Gear */}
        <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
          {/* Demo | Real Segmented Control */}
          <div
            className="ios-segment-track inline-flex text-xs"
            title={mode === 'demo' ? t(locale, 'mode.demoHint') : t(locale, 'mode.realHint')}
          >
            <button
              type="button"
              onClick={() => onModeChange('demo')}
              className={`px-3 py-1 font-medium ${
                mode === 'demo' ? 'ios-segment-active font-semibold' : ''
              }`}
              style={mode === 'demo' ? undefined : { color: 'var(--muted)' }}
            >
              {t(locale, 'mode.demo')}
            </button>
            <button
              type="button"
              onClick={() => onModeChange('real')}
              className={`px-3 py-1 font-medium ${
                mode === 'real' ? 'ios-segment-active font-semibold' : ''
              }`}
              style={mode === 'real' ? undefined : { color: 'var(--muted)' }}
            >
              {t(locale, 'mode.real')}
            </button>
          </div>

          {/* History Button */}
          <button
            type="button"
            onClick={onOpenHistory}
            className="app-btn-secondary inline-flex h-8 items-center gap-1.5 rounded-[10px] px-3 text-xs font-medium"
          >
            <History className="h-3.5 w-3.5" style={{ color: 'var(--muted)' }} />
            <span className="hidden sm:inline">{t(locale, 'topbar.history')}</span>
          </button>

          {/* Independent Light / Dark Theme Switcher */}
          <div className="ios-segment-track inline-flex items-center">
            <button
              type="button"
              onClick={() => onThemeChange('light')}
              aria-label={t(locale, 'theme.light')}
              title={t(locale, 'theme.light')}
              className={`inline-flex h-7 w-7 items-center justify-center ${
                theme === 'light' ? 'ios-segment-active' : ''
              }`}
              style={theme === 'light' ? undefined : { color: 'var(--muted)' }}
            >
              <Sun className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onThemeChange('dark')}
              aria-label={t(locale, 'theme.dark')}
              title={t(locale, 'theme.dark')}
              className={`inline-flex h-7 w-7 items-center justify-center ${
                theme === 'dark' ? 'ios-segment-active' : ''
              }`}
              style={theme === 'dark' ? undefined : { color: 'var(--muted)' }}
            >
              <Moon className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* ES | EN Switcher */}
          <div className="ios-segment-track inline-flex text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => onLocaleChange('es')}
              className={`px-2 py-1 ${locale === 'es' ? 'ios-segment-active' : ''}`}
              style={locale === 'es' ? undefined : { color: 'var(--muted)' }}
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => onLocaleChange('en')}
              className={`px-2 py-1 ${locale === 'en' ? 'ios-segment-active' : ''}`}
              style={locale === 'en' ? undefined : { color: 'var(--muted)' }}
            >
              EN
            </button>
          </div>

          {/* API Keys Settings Gear Button */}
          <button
            type="button"
            onClick={onOpenApiKeys}
            aria-label={t(locale, 'topbar.apiKeys')}
            title={t(locale, 'topbar.apiKeys')}
            className="app-btn-secondary relative inline-flex h-8 w-8 items-center justify-center rounded-[10px]"
          >
            <Settings className="h-4 w-4" style={{ color: 'var(--text-2)' }} />
            <span
              className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: hasAnyKeyOrEnv ? 'var(--ios-green)' : 'var(--border-strong)',
              }}
            />
          </button>
        </div>
      </div>
    </header>
  );
}
