'use client';

import React, { useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Camera, Compass, Plus, Sparkles } from 'lucide-react';
import type {
  DeskSlot,
  Locale,
  OfficeConfig,
  OfficeEvent,
  SceneId,
  ThemeMode,
  WorkflowRun,
} from '@/lib/types';
import type { EventBus } from '@/lib/orchestrator';
import {
  OfficeEngine3D,
  type HudAgentProjection,
  type HudEmptyDeskProjection,
} from '@/lib/three/office-engine-3d';
import type { CameraPresetId } from '@/lib/three/layout';
import { SCENE_LIST } from '@/lib/canvas/scenes';
import { t, type I18nKey } from '@/lib/i18n';

export interface OfficeViewport3DHandle {
  flyToAgent: (agentId: string, immediate?: boolean) => void;
  flyToPreset: (preset: CameraPresetId) => void;
}

interface OfficeViewport3DProps {
  office: OfficeConfig;
  scene: SceneId;
  theme: ThemeMode;
  locale: Locale;
  bus: EventBus;
  run: WorkflowRun | null;
  selectedAgentId: string | null;
  missionPrompt: string;
  rightInset?: number;
  onSceneChange: (scene: SceneId) => void;
  onSelectAgent: (agentId: string) => void;
  onSelectEmptyDesk: (deskSlot: DeskSlot) => void;
}

const CAMERA_TABS: Array<{ id: CameraPresetId; labelEs: string; labelEn: string }> = [
  { id: 'overview', labelEs: 'Vista General', labelEn: 'Overview' },
  { id: 'engineering', labelEs: 'Ingeniería', labelEn: 'Engineering' },
  { id: 'executive', labelEs: 'Dirección', labelEn: 'Executive' },
  { id: 'lounge', labelEs: 'Lounge', labelEn: 'Lounge' },
];

export const OfficeViewport3D = React.forwardRef<OfficeViewport3DHandle, OfficeViewport3DProps>(
  function OfficeViewport3D(
    {
      office,
      scene,
      theme,
      locale,
      bus,
      run,
      selectedAgentId,
      missionPrompt,
      rightInset = 0,
      onSceneChange,
      onSelectAgent,
      onSelectEmptyDesk,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const engineRef = useRef<OfficeEngine3D | null>(null);
    const agentDomRefs = useRef(new Map<string, HTMLButtonElement>());
    const emptyDeskDomRefs = useRef(new Map<number, HTMLButtonElement>());
    const [activePreset, setActivePreset] = useState<CameraPresetId>('overview');
    const [webglFailed, setWebglFailed] = useState(false);

    const onSelectAgentRef = useRef(onSelectAgent);
    const onSelectEmptyDeskRef = useRef(onSelectEmptyDesk);
    onSelectAgentRef.current = onSelectAgent;
    onSelectEmptyDeskRef.current = onSelectEmptyDesk;

    useImperativeHandle(
      ref,
      () => ({
        flyToAgent: (agentId: string, immediate = false) => {
          engineRef.current?.flyToAgent(agentId, immediate);
        },
        flyToPreset: (preset: CameraPresetId) => {
          setActivePreset(preset);
          engineRef.current?.flyToPreset(preset);
        },
      }),
      []
    );

    useEffect(() => {
      const updateHudElements = (
        agents: HudAgentProjection[],
        emptyDesks: HudEmptyDeskProjection[]
      ) => {
        for (const a of agents) {
          const el = agentDomRefs.current.get(a.id);
          if (!el) continue;
          if (!a.visible) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
          } else {
            el.style.opacity = '1';
            el.style.pointerEvents = 'auto';
            el.style.transform = `translate3d(${a.screenX.toFixed(1)}px, ${a.screenY.toFixed(1)}px, 0) translate(-50%, -100%)`;
          }
          const speechEl = el.querySelector<HTMLSpanElement>('[data-speech]');
          if (speechEl) {
            if (a.speech) {
              speechEl.textContent = a.speech;
              speechEl.style.display = 'inline-block';
            } else {
              speechEl.style.display = 'none';
            }
          }
        }
        for (const d of emptyDesks) {
          const el = emptyDeskDomRefs.current.get(d.slot);
          if (!el) continue;
          if (!d.visible) {
            el.style.opacity = '0';
            el.style.pointerEvents = 'none';
          } else {
            el.style.opacity = '1';
            el.style.pointerEvents = 'auto';
            el.style.transform = `translate3d(${d.screenX.toFixed(1)}px, ${d.screenY.toFixed(1)}px, 0) translate(-50%, -50%)`;
          }
        }
      };

      const engine = new OfficeEngine3D(scene, theme, {
        onSelectAgent: (id) => onSelectAgentRef.current(id),
        onSelectEmptyDesk: (slot) => onSelectEmptyDeskRef.current(slot),
        onHudFrame: updateHudElements,
      });
      engineRef.current = engine;

      if (containerRef.current) {
        const ok = engine.attach(containerRef.current);
        if (!ok) setWebglFailed(true);
      }

      const unsub = bus.subscribe((event: OfficeEvent) => {
        engine.handleEvent(event);
      });

      return () => {
        unsub();
        engine.detach();
        engineRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [bus]);

    useEffect(() => {
      engineRef.current?.setScene(scene);
    }, [scene]);

    useEffect(() => {
      engineRef.current?.setTheme(theme);
    }, [theme]);

    useEffect(() => {
      engineRef.current?.setAgents(office.agents);
    }, [office.agents]);

    useEffect(() => {
      engineRef.current?.setSelectedAgent(selectedAgentId);
    }, [selectedAgentId]);

    useEffect(() => {
      engineRef.current?.setMissionTitle(missionPrompt || office.name);
    }, [missionPrompt, office.name]);

    useEffect(() => {
      engineRef.current?.setRightInset(rightInset);
    }, [rightInset]);

    const occupiedSlots = new Set(office.agents.map((a) => a.deskSlot));
    const freeSlots = ([0, 1, 2, 3, 4, 5] as DeskSlot[]).filter((s) => !occupiedSlots.has(s));

    const getStepStatusForAgent = (agentId: string) => {
      if (!run || run.status === 'cancelled') return 'idle' as const;
      const step = run.steps.find((s) => s.agentId === agentId);
      if (!step) return 'idle' as const;
      if (step.status === 'running') return 'working' as const;
      if (step.status === 'waiting_approval') return 'waiting_approval' as const;
      if (step.status === 'approved') return 'completed' as const;
      if (step.status === 'error') return 'error' as const;
      return 'idle' as const;
    };

    const activeCount = office.agents.filter((a) => {
      const st = getStepStatusForAgent(a.id);
      return st === 'working' || st === 'waiting_approval';
    }).length;

    return (
      <div className="relative h-full w-full overflow-hidden">
        {/* Native WebGL 3D Canvas Container */}
        <div ref={containerRef} className="h-full w-full" />

        {webglFailed && (
          <div className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-slate-300">
            WebGL no está disponible en este navegador. Activá la aceleración por hardware para ver la oficina 3D.
          </div>
        )}

        {/* Projected Retina HTML Badges for 3D Agents */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {office.agents.map((agent) => {
            const st = getStepStatusForAgent(agent.id);
            const selected = agent.id === selectedAgentId;
            const badgeColor =
              st === 'working'
                ? '#0a84ff'
                : st === 'waiting_approval'
                  ? '#ff9f0a'
                  : st === 'completed'
                    ? '#30d158'
                    : st === 'error'
                      ? '#ff453a'
                      : selected
                        ? '#30d158'
                        : null;

            return (
              <button
                key={agent.id}
                type="button"
                ref={(el) => {
                  if (el) agentDomRefs.current.set(agent.id, el);
                  else agentDomRefs.current.delete(agent.id);
                }}
                onClick={() => {
                  engineRef.current?.flyToAgent(agent.id);
                  onSelectAgent(agent.id);
                }}
                className="absolute left-0 top-0 flex flex-col items-center gap-1 opacity-0 transition-opacity duration-150"
                style={{ willChange: 'transform' }}
              >
                {/* Live contextual speech pill */}
                <span
                  data-speech="true"
                  style={{ display: 'none' }}
                  className="rounded-full border border-sky-400/50 bg-slate-950/90 px-2.5 py-0.5 text-[10px] font-medium text-sky-100 shadow-lg backdrop-blur-md"
                />
                {/* Crisp Mockup-Style Agent Nameplate */}
                <span
                  className="inline-flex items-center gap-1.5 rounded-[9px] border px-2.5 py-1 text-[11px] font-semibold shadow-lg backdrop-blur-md"
                  style={
                    selected
                      ? {
                          backgroundColor: 'rgba(15, 38, 72, 0.94)',
                          borderColor: '#38bdf8',
                          color: '#e0f2fe',
                        }
                      : {
                          backgroundColor: 'rgba(15, 23, 42, 0.86)',
                          borderColor: 'rgba(148, 163, 184, 0.35)',
                          color: '#f8fafc',
                        }
                  }
                >
                  <span>{agent.name}</span>
                  <span className="hidden text-[10px] font-normal opacity-65 sm:inline">
                    {agent.role}
                  </span>
                  {badgeColor && (
                    <span
                      className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-full text-[8px] font-bold text-white"
                      style={{ backgroundColor: badgeColor }}
                    >
                      {st === 'waiting_approval' ? '!' : st === 'working' ? '•' : '✓'}
                    </span>
                  )}
                </span>
              </button>
            );
          })}

          {/* Projected Interactive Empty Desk `+` Pins */}
          {freeSlots.map((slot) => (
            <button
              key={slot}
              type="button"
              ref={(el) => {
                if (el) emptyDeskDomRefs.current.set(slot, el);
                else emptyDeskDomRefs.current.delete(slot);
              }}
              onClick={() => onSelectEmptyDesk(slot)}
              title={`${t(locale, 'common.desk')} ${slot + 1} — ${t(locale, 'canvas.emptyDesk')}`}
              className="absolute left-0 top-0 inline-flex h-6 w-6 items-center justify-center rounded-full border border-white/35 bg-slate-900/75 text-white opacity-0 shadow-md backdrop-blur-md hover:scale-110 hover:border-white hover:bg-[#0a84ff]"
              style={{ willChange: 'transform' }}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          ))}
        </div>

        {/* Unified Floating Top HUD Row (Prevents Mobile 390px Status vs Style Switcher Collision) */}
        <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-center justify-between gap-1.5 sm:inset-x-5 sm:top-4">
          <div className="flex min-w-0 items-center gap-2">
            <div
              className="pointer-events-auto inline-flex shrink-0 items-center gap-1.5 rounded-[12px] border px-2.5 py-1 text-[11px] font-medium shadow-lg backdrop-blur-xl sm:gap-2 sm:px-3 sm:py-1.5 sm:text-xs"
              style={{
                backgroundColor: 'var(--hud-bg)',
                borderColor: 'var(--hud-border)',
                color: 'var(--hud-text)',
              }}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{
                  backgroundColor: activeCount > 0 ? '#0a84ff' : '#30d158',
                }}
              />
              <span className="font-semibold">
                {activeCount}/{office.agents.length}
                <span className="hidden sm:inline">
                  {' '}
                  {locale === 'es' ? 'activos' : 'active'}
                </span>
              </span>
            </div>

            {/* 3D Camera Zone Fly-To Buttons */}
            <div
              className="pointer-events-auto hidden items-center rounded-[12px] border p-0.5 text-xs shadow-lg backdrop-blur-xl md:inline-flex"
              style={{
                backgroundColor: 'var(--hud-bg)',
                borderColor: 'var(--hud-border)',
              }}
            >
              <span className="px-2 opacity-60" style={{ color: 'var(--hud-text)' }}>
                <Camera className="h-3.5 w-3.5" />
              </span>
              {CAMERA_TABS.map((cam) => {
                const active = activePreset === cam.id;
                return (
                  <button
                    key={cam.id}
                    type="button"
                    onClick={() => {
                      setActivePreset(cam.id);
                      engineRef.current?.flyToPreset(cam.id);
                    }}
                    className={`rounded-[9px] px-2.5 py-1 text-xs font-medium ${
                      active ? 'font-semibold shadow-sm' : 'opacity-75 hover:opacity-100'
                    }`}
                    style={
                      active
                        ? { backgroundColor: 'var(--hud-active-bg)', color: 'var(--hud-text)' }
                        : { color: 'var(--hud-text)' }
                    }
                  >
                    {locale === 'es' ? cam.labelEs : cam.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div
              className="pointer-events-auto inline-flex items-center rounded-[12px] border p-0.5 text-[11px] shadow-lg backdrop-blur-xl sm:text-xs"
              aria-label={t(locale, 'scene.label')}
              style={{
                backgroundColor: 'var(--hud-bg)',
                borderColor: 'var(--hud-border)',
              }}
            >
              <span className="hidden px-2 opacity-60 sm:inline" style={{ color: 'var(--hud-text)' }}>
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              {SCENE_LIST.map((id, idx) => {
                const active = scene === id;
                return (
                  <React.Fragment key={id}>
                    <button
                      type="button"
                      onClick={() => onSceneChange(id)}
                      className={`rounded-[9px] px-2 py-1 text-[11px] font-medium sm:px-3 sm:py-1.5 sm:text-xs ${
                        active ? 'font-semibold shadow-sm' : 'opacity-75 hover:opacity-100'
                      }`}
                      style={
                        active
                          ? { backgroundColor: 'var(--hud-active-bg)', color: 'var(--hud-text)' }
                          : { color: 'var(--hud-text)' }
                      }
                    >
                      {t(locale, `scene.${id}` as I18nKey)}
                    </button>
                    {idx < SCENE_LIST.length - 1 && (
                      <span
                        className="h-3 w-px opacity-25 sm:h-3.5"
                        style={{ backgroundColor: 'var(--hud-text)' }}
                      />
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                setActivePreset('overview');
                engineRef.current?.flyToPreset('overview');
              }}
              title={locale === 'es' ? 'Centrar cámara 3D' : 'Reset 3D camera'}
              className="pointer-events-auto inline-flex h-7 w-7 items-center justify-center rounded-[10px] border shadow-lg backdrop-blur-xl hover:brightness-110 sm:h-8 sm:w-8"
              style={{
                backgroundColor: 'var(--hud-bg)',
                borderColor: 'var(--hud-border)',
                color: 'var(--hud-text)',
              }}
            >
              <Compass className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }
);
