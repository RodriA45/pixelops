'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  CopyPlus,
  Download,
  HelpCircle,
  History,
  Kanban,
  KeyRound,
  Moon,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Settings,
  Sun,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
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
  openTasksCount: number;
  sfxEnabled: boolean;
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
  onOpenKanban: () => void;
  onOpenAnalytics: () => void;
  onToggleSfx: () => void;
  onOpenGuide: () => void;
}

export function TopBar({
  locale,
  theme,
  offices,
  activeOfficeId,
  mode,
  hasAnyKeyOrEnv,
  openTasksCount,
  sfxEnabled,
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
  onOpenKanban,
  onOpenAnalytics,
  onToggleSfx,
  onOpenGuide,
}: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);
  const mobileSettingsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen && !mobileSettingsOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        menuOpen &&
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
      if (
        mobileSettingsOpen &&
        mobileSettingsRef.current &&
        !mobileSettingsRef.current.contains(e.target as Node)
      ) {
        setMobileSettingsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        setMobileSettingsOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen, mobileSettingsOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onImportJsonFile(file);
      e.target.value = '';
    }
    setMenuOpen(false);
    setMobileSettingsOpen(false);
  };

  const renderOfficeActions = (closeMenus: () => void) => (
    <>
      <button
        type="button"
        onClick={() => {
          closeMenus();
          onCreateOffice();
        }}
        className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left font-medium hover:bg-[var(--surface-hover)]"
      >
        <Plus className="h-4 w-4" style={{ color: 'var(--accent)' }} />
        <span>{t(locale, 'topbar.newOffice')}</span>
      </button>
      <button
        type="button"
        onClick={() => {
          closeMenus();
          onDuplicateOffice();
        }}
        className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left font-medium hover:bg-[var(--surface-hover)]"
      >
        <CopyPlus className="h-4 w-4" style={{ color: 'var(--accent)' }} />
        <span>{t(locale, 'topbar.duplicateOffice')}</span>
      </button>
      <button
        type="button"
        onClick={() => {
          closeMenus();
          onExportJson();
        }}
        className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left font-medium hover:bg-[var(--surface-hover)]"
      >
        <Download className="h-4 w-4" style={{ color: 'var(--ios-green)' }} />
        <span>{t(locale, 'topbar.exportJson')}</span>
      </button>
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left font-medium hover:bg-[var(--surface-hover)]"
      >
        <Upload className="h-4 w-4 text-indigo-400" />
        <span>{t(locale, 'topbar.importJson')}</span>
      </button>
      <button
        type="button"
        onClick={() => {
          closeMenus();
          onResetTemplates();
        }}
        className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left font-medium hover:bg-[var(--surface-hover)]"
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
              closeMenus();
              onDeleteOffice();
            }}
            className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left font-medium hover:bg-red-500/10"
            style={{ color: 'var(--danger-text)' }}
          >
            <Trash2 className="h-4 w-4" />
            <span>{t(locale, 'topbar.deleteOffice')}</span>
          </button>
        </>
      )}
    </>
  );

  return (
    <header
      className="sticky top-0 z-30 border-b backdrop-blur-2xl"
      style={{
        backgroundColor: 'var(--surface)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="mx-auto flex w-full max-w-[1780px] items-center justify-between gap-2 px-3.5 py-2 sm:px-6 lg:px-6 lg:py-2">
        {/* Left: Squircle Brand Icon + Office Picker + Desktop Menu */}
        <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3 lg:flex-initial">
          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] font-mono text-[11px] font-bold tracking-tight lg:h-9 lg:w-9 lg:rounded-[11px] lg:text-xs"
              style={{
                background: 'linear-gradient(145deg, #2997ff, #1d4ed8)',
                color: '#ffffff',
                boxShadow: 'inset 0 0.5px 0 rgba(255,255,255,0.4), 0 2px 8px rgba(10,132,255,0.32)',
              }}
            >
              PO
            </span>
            <span className="text-[15px] font-bold tracking-tight lg:text-[17px]" style={{ color: 'var(--text)' }}>
              {t(locale, 'app.brand')}
            </span>
          </div>

          <select
            aria-label={t(locale, 'topbar.office')}
            value={activeOfficeId}
            onChange={(e) => onSelectOffice(e.target.value)}
            className="app-input min-w-0 flex-1 truncate rounded-[10px] px-2.5 py-1.5 text-xs font-medium sm:px-3 lg:h-9 lg:w-[240px] lg:flex-initial lg:text-[13px]"
          >
            {offices.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>

          {/* Desktop Office Actions Popover */}
          <div ref={menuContainerRef} className="relative hidden shrink-0 lg:block">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={t(locale, 'topbar.menu')}
              className="app-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-[10px]"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div className="app-card absolute left-0 z-40 mt-2 w-56 overflow-hidden rounded-[14px] p-1.5 text-[13px]">
                {renderOfficeActions(() => setMenuOpen(false))}
              </div>
            )}
          </div>
        </div>

        {/* Desktop Right Controls (lg+) */}
        <div className="hidden items-center gap-2.5 lg:flex">
          {/* Demo | Real Segmented Control */}
          <div
            className="ios-segment-track inline-flex text-[13px]"
            title={mode === 'demo' ? t(locale, 'mode.demoHint') : t(locale, 'mode.realHint')}
          >
            <button
              type="button"
              onClick={() => onModeChange('demo')}
              className={`px-3.5 py-1.5 font-medium ${
                mode === 'demo' ? 'ios-segment-active font-semibold' : ''
              }`}
              style={mode === 'demo' ? undefined : { color: 'var(--muted)' }}
            >
              {t(locale, 'mode.demo')}
            </button>
            <button
              type="button"
              onClick={() => onModeChange('real')}
              className={`px-3.5 py-1.5 font-medium ${
                mode === 'real' ? 'ios-segment-active font-semibold' : ''
              }`}
              style={mode === 'real' ? undefined : { color: 'var(--muted)' }}
            >
              {t(locale, 'mode.real')}
            </button>
          </div>

          {/* Kanban Board Button */}
          <button
            type="button"
            onClick={onOpenKanban}
            className="app-btn-secondary inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium"
          >
            <Kanban className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <span>{t(locale, 'topbar.board')}</span>
            {openTasksCount > 0 && (
              <span
                className="rounded-full px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                style={{ backgroundColor: 'var(--accent-soft)', color: 'var(--accent)' }}
              >
                {openTasksCount}
              </span>
            )}
          </button>

          {/* Office Analytics Button */}
          <button
            type="button"
            onClick={onOpenAnalytics}
            className="app-btn-secondary inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium"
          >
            <BarChart3 className="h-4 w-4" style={{ color: 'var(--ios-green)' }} />
            <span>{t(locale, 'topbar.analytics')}</span>
          </button>

          {/* History Button */}
          <button
            type="button"
            onClick={onOpenHistory}
            className="app-btn-secondary inline-flex h-9 items-center gap-1.5 rounded-[10px] px-3 text-[13px] font-medium"
          >
            <History className="h-4 w-4" style={{ color: 'var(--muted)' }} />
            <span>{t(locale, 'topbar.history')}</span>
          </button>

          {/* Subtle Sound Effects Toggle */}
          <button
            type="button"
            onClick={onToggleSfx}
            aria-label={sfxEnabled ? t(locale, 'topbar.sfxOn') : t(locale, 'topbar.sfxOff')}
            title={sfxEnabled ? t(locale, 'topbar.sfxOn') : t(locale, 'topbar.sfxOff')}
            className="app-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-[10px]"
          >
            {sfxEnabled ? (
              <Volume2 className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            ) : (
              <VolumeX className="h-4 w-4" style={{ color: 'var(--muted)' }} />
            )}
          </button>

          {/* Independent Light / Dark Theme Switcher */}
          <div className="ios-segment-track inline-flex items-center">
            <button
              type="button"
              onClick={() => onThemeChange('light')}
              aria-label={t(locale, 'theme.light')}
              title={t(locale, 'theme.light')}
              className={`inline-flex h-8 w-8 items-center justify-center ${
                theme === 'light' ? 'ios-segment-active' : ''
              }`}
              style={theme === 'light' ? undefined : { color: 'var(--muted)' }}
            >
              <Sun className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => onThemeChange('dark')}
              aria-label={t(locale, 'theme.dark')}
              title={t(locale, 'theme.dark')}
              className={`inline-flex h-8 w-8 items-center justify-center ${
                theme === 'dark' ? 'ios-segment-active' : ''
              }`}
              style={theme === 'dark' ? undefined : { color: 'var(--muted)' }}
            >
              <Moon className="h-4 w-4" />
            </button>
          </div>

          {/* ES | EN Switcher */}
          <div className="ios-segment-track inline-flex text-xs font-semibold">
            <button
              type="button"
              onClick={() => onLocaleChange('es')}
              className={`px-2.5 py-1.5 ${locale === 'es' ? 'ios-segment-active' : ''}`}
              style={locale === 'es' ? undefined : { color: 'var(--muted)' }}
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => onLocaleChange('en')}
              className={`px-2.5 py-1.5 ${locale === 'en' ? 'ios-segment-active' : ''}`}
              style={locale === 'en' ? undefined : { color: 'var(--muted)' }}
            >
              EN
            </button>
          </div>

          {/* Quick Welcome Guide */}
          <button
            type="button"
            onClick={onOpenGuide}
            aria-label={t(locale, 'topbar.guide')}
            title={t(locale, 'topbar.guide')}
            className="app-btn-secondary inline-flex h-9 w-9 items-center justify-center rounded-[10px]"
          >
            <HelpCircle className="h-4 w-4" style={{ color: 'var(--text-2)' }} />
          </button>

          {/* API Keys Settings Gear Button */}
          <button
            type="button"
            onClick={onOpenApiKeys}
            aria-label={t(locale, 'topbar.apiKeys')}
            title={t(locale, 'topbar.apiKeys')}
            className="app-btn-secondary relative inline-flex h-9 w-9 items-center justify-center rounded-[10px]"
          >
            <Settings className="h-[18px] w-[18px]" style={{ color: 'var(--text-2)' }} />
            <span
              className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full"
              style={{
                backgroundColor: hasAnyKeyOrEnv ? 'var(--ios-green)' : 'var(--border-strong)',
              }}
            />
          </button>
        </div>

        {/* Mobile Right Compact Controls (< lg): Kanban + History + Settings Popover */}
        <div className="flex shrink-0 items-center gap-1.5 lg:hidden">
          <button
            type="button"
            onClick={onOpenKanban}
            aria-label={t(locale, 'topbar.board')}
            className="app-btn-secondary relative inline-flex h-8 w-8 items-center justify-center rounded-[10px]"
          >
            <Kanban className="h-4 w-4" style={{ color: 'var(--accent)' }} />
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            aria-label={t(locale, 'topbar.history')}
            className="app-btn-secondary inline-flex h-8 w-8 items-center justify-center rounded-[10px]"
          >
            <History className="h-4 w-4" style={{ color: 'var(--text-2)' }} />
          </button>

          <div ref={mobileSettingsRef} className="relative">
            <button
              type="button"
              onClick={() => setMobileSettingsOpen((v) => !v)}
              aria-label={t(locale, 'topbar.menu')}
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

            {mobileSettingsOpen && (
              <div className="app-card absolute right-0 z-40 mt-2 w-64 space-y-2.5 overflow-hidden rounded-[16px] p-3 text-xs">
                {/* Mode Toggle */}
                <div className="ios-segment-track grid grid-cols-2 text-xs">
                  <button
                    type="button"
                    onClick={() => onModeChange('demo')}
                    className={`py-1.5 font-medium ${
                      mode === 'demo' ? 'ios-segment-active font-semibold' : ''
                    }`}
                    style={mode === 'demo' ? undefined : { color: 'var(--muted)' }}
                  >
                    {t(locale, 'mode.demo')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onModeChange('real')}
                    className={`py-1.5 font-medium ${
                      mode === 'real' ? 'ios-segment-active font-semibold' : ''
                    }`}
                    style={mode === 'real' ? undefined : { color: 'var(--muted)' }}
                  >
                    {t(locale, 'mode.real')}
                  </button>
                </div>

                {/* Theme & Locale Row */}
                <div className="grid grid-cols-2 gap-2">
                  <div className="ios-segment-track grid grid-cols-2">
                    <button
                      type="button"
                      onClick={() => onThemeChange('light')}
                      aria-label={t(locale, 'theme.light')}
                      className={`inline-flex items-center justify-center py-1.5 ${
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
                      className={`inline-flex items-center justify-center py-1.5 ${
                        theme === 'dark' ? 'ios-segment-active' : ''
                      }`}
                      style={theme === 'dark' ? undefined : { color: 'var(--muted)' }}
                    >
                      <Moon className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="ios-segment-track grid grid-cols-2 font-semibold">
                    <button
                      type="button"
                      onClick={() => onLocaleChange('es')}
                      className={`py-1.5 ${locale === 'es' ? 'ios-segment-active' : ''}`}
                      style={locale === 'es' ? undefined : { color: 'var(--muted)' }}
                    >
                      ES
                    </button>
                    <button
                      type="button"
                      onClick={() => onLocaleChange('en')}
                      className={`py-1.5 ${locale === 'en' ? 'ios-segment-active' : ''}`}
                      style={locale === 'en' ? undefined : { color: 'var(--muted)' }}
                    >
                      EN
                    </button>
                  </div>
                </div>

                {/* Analytics & Sound Effects Shortcuts */}
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileSettingsOpen(false);
                      onOpenAnalytics();
                    }}
                    className="app-btn-secondary flex items-center justify-center gap-1.5 rounded-[10px] px-2.5 py-2 font-medium"
                  >
                    <BarChart3 className="h-3.5 w-3.5" style={{ color: 'var(--ios-green)' }} />
                    <span>{t(locale, 'topbar.analytics')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onToggleSfx}
                    className="app-btn-secondary flex items-center justify-center gap-1.5 rounded-[10px] px-2.5 py-2 font-medium"
                  >
                    {sfxEnabled ? (
                      <Volume2 className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5" style={{ color: 'var(--muted)' }} />
                    )}
                    <span>SFX</span>
                  </button>
                </div>

                {/* API Keys & Guide Shortcuts */}
                <button
                  type="button"
                  onClick={() => {
                    setMobileSettingsOpen(false);
                    onOpenGuide();
                  }}
                  className="app-btn-secondary flex w-full items-center gap-2 rounded-[10px] px-3 py-2 font-medium"
                >
                  <HelpCircle className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                  <span>{t(locale, 'topbar.guide')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileSettingsOpen(false);
                    onOpenApiKeys();
                  }}
                  className="app-btn-secondary flex w-full items-center justify-between rounded-[10px] px-3 py-2 font-medium"
                >
                  <span className="inline-flex items-center gap-2">
                    <KeyRound className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                    <span>{t(locale, 'topbar.apiKeys')}</span>
                  </span>
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{
                      backgroundColor: hasAnyKeyOrEnv ? 'var(--ios-green)' : 'var(--border-strong)',
                    }}
                  />
                </button>

                <div className="h-px" style={{ backgroundColor: 'var(--border)' }} />

                <div className="space-y-0.5 text-[13px]">
                  {renderOfficeActions(() => setMobileSettingsOpen(false))}
                </div>
              </div>
            )}
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          onChange={handleFileChange}
          className="hidden"
        />
      </div>
    </header>
  );
}
