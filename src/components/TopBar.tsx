'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Building2,
  CopyPlus,
  Download,
  History,
  KeyRound,
  LayoutGrid,
  MoreHorizontal,
  Plus,
  RotateCcw,
  SunMedium,
  Trash2,
  Upload,
} from 'lucide-react';
import type { Locale, OfficeConfig, RunMode, SceneId } from '@/lib/types';
import { t, type I18nKey } from '@/lib/i18n';
import { SCENE_LIST } from '@/lib/canvas/scenes';

interface TopBarProps {
  locale: Locale;
  scene: SceneId;
  offices: OfficeConfig[];
  activeOfficeId: string;
  mode: RunMode;
  hasAnyKeyOrEnv: boolean;
  onSceneChange: (scene: SceneId) => void;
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

const SCENE_ICON: Record<SceneId, React.ReactNode> = {
  tower: <Building2 className="h-3.5 w-3.5" />,
  studio: <LayoutGrid className="h-3.5 w-3.5" />,
  loft: <SunMedium className="h-3.5 w-3.5" />,
};

export function TopBar({
  locale,
  scene,
  offices,
  activeOfficeId,
  mode,
  hasAnyKeyOrEnv,
  onSceneChange,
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
      className="sticky top-0 z-30 border-b backdrop-blur-md"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--surface) 88%, transparent)',
        borderColor: 'var(--border)',
      }}
    >
      <div className="mx-auto flex w-full max-w-[1520px] flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 sm:px-6">
        {/* Left: Brand + Office Selector */}
        <div className="flex w-full min-w-0 items-center gap-2.5 sm:w-auto">
          <div className="flex shrink-0 items-center gap-2.5">
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-[11px] font-bold tracking-tighter"
              style={{ backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }}
            >
              PO
            </span>
            <span className="text-sm font-bold tracking-tight" style={{ color: 'var(--text)' }}>
              {t(locale, 'app.brand')}
            </span>
          </div>

          <span className="h-4 w-px shrink-0" style={{ backgroundColor: 'var(--border-strong)' }} />

          <select
            aria-label={t(locale, 'topbar.office')}
            value={activeOfficeId}
            onChange={(e) => onSelectOffice(e.target.value)}
            className="app-input min-w-0 flex-1 truncate rounded-lg px-2.5 py-1.5 text-xs font-medium sm:w-[200px] sm:flex-initial"
          >
            {offices.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>

          {/* Office Options Menu */}
          <div ref={menuContainerRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={t(locale, 'topbar.menu')}
              className="app-btn-secondary inline-flex h-8 w-8 items-center justify-center rounded-lg"
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>

            {menuOpen && (
              <div className="app-card absolute left-0 z-40 mt-2 w-52 overflow-hidden rounded-xl p-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onCreateOffice();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium transition hover:bg-[var(--surface-hover)]"
                >
                  <Plus className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
                  <span>{t(locale, 'topbar.newOffice')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onDuplicateOffice();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium transition hover:bg-[var(--surface-hover)]"
                >
                  <CopyPlus className="h-3.5 w-3.5 text-sky-500" />
                  <span>{t(locale, 'topbar.duplicateOffice')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onExportJson();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium transition hover:bg-[var(--surface-hover)]"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-500" />
                  <span>{t(locale, 'topbar.exportJson')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium transition hover:bg-[var(--surface-hover)]"
                >
                  <Upload className="h-3.5 w-3.5 text-violet-500" />
                  <span>{t(locale, 'topbar.importJson')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onResetTemplates();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium transition hover:bg-[var(--surface-hover)]"
                  style={{ color: 'var(--muted)' }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{t(locale, 'topbar.resetTemplates')}</span>
                </button>
                {offices.length > 1 && (
                  <>
                    <div className="my-1 h-px" style={{ backgroundColor: 'var(--border)' }} />
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onDeleteOffice();
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-rose-500 transition hover:bg-rose-500/10"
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

        {/* Center: 3-Scene Architectural Style Switcher */}
        <div
          className="inline-flex w-full items-center justify-between gap-0.5 rounded-xl border p-0.5 text-xs sm:w-auto sm:justify-center"
          style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
          aria-label={t(locale, 'scene.label')}
        >
          {SCENE_LIST.map((id) => {
            const active = scene === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSceneChange(id)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 font-semibold transition sm:flex-initial"
                style={
                  active
                    ? {
                        backgroundColor: 'var(--surface)',
                        color: 'var(--text)',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.12)',
                      }
                    : { color: 'var(--muted)' }
                }
              >
                {SCENE_ICON[id]}
                <span>{t(locale, `scene.${id}` as I18nKey)}</span>
              </button>
            );
          })}
        </div>

        {/* Right: Mode + Language + API Keys + History */}
        <div className="flex w-full items-center justify-between gap-1.5 sm:w-auto sm:justify-end sm:gap-2">
          {/* Demo | Real */}
          <div
            className="inline-flex rounded-lg border p-0.5 text-[11px]"
            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
            title={mode === 'demo' ? t(locale, 'mode.demoHint') : t(locale, 'mode.realHint')}
          >
            <button
              type="button"
              onClick={() => onModeChange('demo')}
              className="rounded-md px-2.5 py-1 font-semibold transition"
              style={
                mode === 'demo'
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-fg)' }
                  : { color: 'var(--muted)' }
              }
            >
              {t(locale, 'mode.demo')}
            </button>
            <button
              type="button"
              onClick={() => onModeChange('real')}
              className={`rounded-md px-2.5 py-1 font-semibold transition ${
                mode === 'real' ? 'bg-emerald-600 text-white' : ''
              }`}
              style={mode === 'real' ? undefined : { color: 'var(--muted)' }}
            >
              {t(locale, 'mode.real')}
            </button>
          </div>

          {/* ES | EN */}
          <div
            className="inline-flex rounded-lg border p-0.5 font-mono text-[11px] font-semibold"
            style={{ backgroundColor: 'var(--surface-2)', borderColor: 'var(--border)' }}
          >
            <button
              type="button"
              onClick={() => onLocaleChange('es')}
              className="rounded-md px-2 py-1 transition"
              style={
                locale === 'es'
                  ? { backgroundColor: 'var(--surface)', color: 'var(--text)' }
                  : { color: 'var(--muted)' }
              }
            >
              ES
            </button>
            <button
              type="button"
              onClick={() => onLocaleChange('en')}
              className="rounded-md px-2 py-1 transition"
              style={
                locale === 'en'
                  ? { backgroundColor: 'var(--surface)', color: 'var(--text)' }
                  : { color: 'var(--muted)' }
              }
            >
              EN
            </button>
          </div>

          {/* API Keys */}
          <button
            type="button"
            onClick={onOpenApiKeys}
            className="app-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium"
          >
            <KeyRound className="h-3.5 w-3.5" style={{ color: 'var(--accent)' }} />
            <span className="hidden xl:inline">{t(locale, 'topbar.apiKeys')}</span>
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                hasAnyKeyOrEnv ? 'bg-emerald-500' : 'bg-zinc-400/50'
              }`}
            />
          </button>

          {/* History */}
          <button
            type="button"
            onClick={onOpenHistory}
            className="app-btn-secondary inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium"
          >
            <History className="h-3.5 w-3.5" style={{ color: 'var(--muted)' }} />
            <span className="hidden xl:inline">{t(locale, 'topbar.history')}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
