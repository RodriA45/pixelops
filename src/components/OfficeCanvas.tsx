'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Play, Plus, Square } from 'lucide-react';
import type {
  AgentConfig,
  DeskSlot,
  Locale,
  OfficeConfig,
  OfficeEvent,
  SceneId,
  WorkflowRun,
} from '@/lib/types';
import { t, type I18nKey } from '@/lib/i18n';
import { MultiSceneOfficeEngine } from '@/lib/canvas/scene-engine';
import { SCENE_LIST } from '@/lib/canvas/scenes';
import type { CanvasHitTarget } from '@/lib/canvas/office-map';
import type { EventBus } from '@/lib/orchestrator';
import { PipelineStrip } from '@/components/PipelineStrip';

interface OfficeCanvasProps {
  office: OfficeConfig;
  scene: SceneId;
  locale: Locale;
  bus: EventBus;
  run: WorkflowRun | null;
  selectedAgentId: string | null;
  missionPrompt: string;
  onSceneChange: (scene: SceneId) => void;
  onMissionPromptChange: (value: string) => void;
  onUseExamplePrompt: () => void;
  onLaunch: () => void;
  onCancel: () => void;
  onSelectAgent: (agentId: string) => void;
  onSelectEmptyDesk: (deskSlot: DeskSlot) => void;
}

export function OfficeCanvas({
  office,
  scene,
  locale,
  bus,
  run,
  selectedAgentId,
  missionPrompt,
  onSceneChange,
  onMissionPromptChange,
  onUseExamplePrompt,
  onLaunch,
  onCancel,
  onSelectAgent,
  onSelectEmptyDesk,
}: OfficeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<MultiSceneOfficeEngine | null>(null);
  const [hoverInfo, setHoverInfo] = useState<{
    target: CanvasHitTarget;
    x: number;
    y: number;
  } | null>(null);

  const onSelectAgentRef = useRef(onSelectAgent);
  const onSelectEmptyDeskRef = useRef(onSelectEmptyDesk);
  onSelectAgentRef.current = onSelectAgent;
  onSelectEmptyDeskRef.current = onSelectEmptyDesk;

  useEffect(() => {
    const engine = new MultiSceneOfficeEngine(scene, {
      onSelectAgent: (id) => onSelectAgentRef.current(id),
      onSelectEmptyDesk: (slot) => onSelectEmptyDeskRef.current(slot),
      onHoverChange: (target, x, y) => {
        if (!target) {
          setHoverInfo(null);
        } else {
          setHoverInfo({ target, x, y });
        }
      },
    });
    engineRef.current = engine;

    if (canvasRef.current) {
      engine.attach(canvasRef.current);
    }

    const unsubscribe = bus.subscribe((event: OfficeEvent) => {
      engine.handleEvent(event);
    });

    return () => {
      unsubscribe();
      engine.detach();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bus]);

  useEffect(() => {
    engineRef.current?.setScene(scene);
  }, [scene]);

  useEffect(() => {
    engineRef.current?.setAgents(office.agents);
  }, [office.agents]);

  useEffect(() => {
    engineRef.current?.setSelectedAgent(selectedAgentId);
  }, [selectedAgentId]);

  useEffect(() => {
    engineRef.current?.setMissionTitle(missionPrompt || office.name);
  }, [missionPrompt, office.name]);

  const isBusy = run?.status === 'running' || run?.status === 'waiting_approval';
  const canHire = office.agents.length < 6;
  const hasExamplePrompt =
    office.templateKey === 'dev-squad' || office.templateKey === 'research-studio';

  const getStepStatusForAgent = (agent: AgentConfig) => {
    if (!run || run.status === 'cancelled') return 'idle' as const;
    const step = run.steps.find((s) => s.agentId === agent.id);
    if (!step) return 'idle' as const;
    if (step.status === 'running') return 'working' as const;
    if (step.status === 'waiting_approval') return 'waiting_approval' as const;
    if (step.status === 'approved') return 'completed' as const;
    if (step.status === 'error') return 'error' as const;
    return 'idle' as const;
  };

  const hoveredAgentId =
    hoverInfo?.target?.type === 'agent' ? hoverInfo.target.agentId : null;
  const hoveredAgent = hoveredAgentId
    ? office.agents.find((a) => a.id === hoveredAgentId) ?? null
    : null;

  const clampedTooltipPos = hoverInfo
    ? {
        left: Math.min(
          hoverInfo.x + 14,
          typeof window !== 'undefined' ? window.innerWidth - 220 : hoverInfo.x + 14
        ),
        top: Math.min(
          hoverInfo.y + 14,
          typeof window !== 'undefined' ? window.innerHeight - 64 : hoverInfo.y + 14
        ),
      }
    : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isBusy) {
      onLaunch();
    }
  };

  return (
    <div className="flex min-h-0 min-w-0 flex-col gap-2.5 lg:h-full">
      {/* Main Illustrated Office Stage Card */}
      <div className="app-card flex min-h-0 flex-1 flex-col overflow-hidden rounded-[18px]">
        <div className="relative flex min-h-0 w-full flex-1 items-center justify-center overflow-hidden">
          <canvas
            ref={canvasRef}
            className="block aspect-[1264/848] w-full object-contain lg:aspect-auto lg:h-full lg:w-full"
          />

          {/* Top Floating Frosted Glass HUDs */}
          <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-end gap-2 sm:justify-between">
            <div
              className="pointer-events-auto hidden max-w-[70%] items-center gap-2 rounded-[10px] border px-3.5 py-2 text-[13px] shadow-sm backdrop-blur-xl sm:flex"
              style={{
                backgroundColor: 'var(--hud-bg)',
                borderColor: 'var(--hud-border)',
                color: 'var(--hud-text)',
              }}
            >
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{
                  backgroundColor: isBusy ? 'var(--accent)' : 'var(--ios-green)',
                }}
              />
              <span className="truncate font-semibold">{office.name}</span>
              <span className="hidden truncate opacity-70 xl:inline">· {office.description}</span>
            </div>

            {canHire && (
              <button
                type="button"
                onClick={() => {
                  const used = new Set(office.agents.map((a) => a.deskSlot));
                  const free = ([0, 1, 2, 3, 4, 5] as DeskSlot[]).find((s) => !used.has(s));
                  if (free !== undefined) onSelectEmptyDesk(free);
                }}
                className="pointer-events-auto inline-flex shrink-0 items-center gap-1.5 rounded-[10px] border px-3.5 py-2 text-[13px] font-medium shadow-sm backdrop-blur-xl transition-transform hover:brightness-110 active:scale-95"
                style={{
                  backgroundColor: 'var(--hud-bg)',
                  borderColor: 'var(--hud-border)',
                  color: 'var(--hud-text)',
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="sm:hidden">{t(locale, 'topbar.hireShort')}</span>
                <span className="hidden sm:inline">{t(locale, 'topbar.hireAgent')}</span>
              </button>
            )}
          </div>

          {/* Bottom-Right Floating Scene Switcher (Torre | Estudio | Loft) */}
          <div
            className="absolute bottom-2.5 right-2.5 inline-flex items-center rounded-[10px] border p-0.5 text-xs shadow-md backdrop-blur-xl sm:bottom-3 sm:right-3"
            aria-label={t(locale, 'scene.label')}
            style={{
              backgroundColor: 'var(--hud-bg)',
              borderColor: 'var(--hud-border)',
            }}
          >
            {SCENE_LIST.map((id, idx) => {
              const active = scene === id;
              return (
                <React.Fragment key={id}>
                  <button
                    type="button"
                    onClick={() => onSceneChange(id)}
                    className={`rounded-[7px] px-3 py-1.5 text-[13px] font-medium sm:px-3.5 ${
                      active ? 'font-semibold shadow-sm' : 'opacity-75 hover:opacity-100'
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: 'var(--hud-active-bg)',
                            color: 'var(--hud-text)',
                          }
                        : { color: 'var(--hud-text)' }
                    }
                  >
                    {t(locale, `scene.${id}` as I18nKey)}
                  </button>
                  {idx < SCENE_LIST.length - 1 && (
                    <span
                      className="h-3.5 w-px opacity-25"
                      style={{ backgroundColor: 'var(--hud-text)' }}
                    />
                  )}
                </React.Fragment>
              );
            })}
          </div>

          {/* Hover Tooltip */}
          {hoverInfo?.target && clampedTooltipPos && (
            <div
              className="app-card pointer-events-none fixed z-40 hidden max-w-[220px] rounded-xl px-3 py-2 text-xs sm:block"
              style={{ left: clampedTooltipPos.left, top: clampedTooltipPos.top }}
            >
              {hoveredAgent ? (
                <div>
                  <div className="font-semibold" style={{ color: 'var(--text)' }}>
                    {hoveredAgent.name}{' '}
                    <span className="font-normal" style={{ color: 'var(--muted)' }}>
                      · {hoveredAgent.role}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11px]" style={{ color: 'var(--muted)' }}>
                    {t(locale, `status.${getStepStatusForAgent(hoveredAgent)}` as I18nKey)} ·{' '}
                    {t(locale, 'canvas.clickToInspect')}
                  </div>
                </div>
              ) : hoverInfo.target.type === 'empty_desk' ? (
                <div className="font-medium" style={{ color: 'var(--text)' }}>
                  {t(locale, 'common.desk')} {hoverInfo.target.deskSlot + 1} ·{' '}
                  {t(locale, 'canvas.emptyDesk')}
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>

      {/* Stacked Pipeline Cards Bar */}
      <div className="shrink-0">
        <PipelineStrip
          agents={office.agents}
          run={run}
          selectedAgentId={selectedAgentId}
          onSelectAgent={onSelectAgent}
        />
      </div>

      {/* Mission Composer Card */}
      <form onSubmit={handleSubmit} className="app-card shrink-0 rounded-[16px] px-4 py-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <textarea
              value={missionPrompt}
              onChange={(e) => onMissionPromptChange(e.target.value)}
              placeholder={t(locale, 'canvas.missionPlaceholder')}
              rows={2}
              disabled={isBusy}
              className="w-full resize-none bg-transparent px-1 py-0.5 text-sm leading-relaxed outline-none placeholder:text-[var(--muted)] disabled:opacity-60 lg:text-[15px]"
              style={{ color: 'var(--text)' }}
            />
          </div>

          <div
            className={`grid shrink-0 gap-2.5 sm:flex sm:items-center ${
              hasExamplePrompt ? 'grid-cols-2' : 'grid-cols-1'
            }`}
          >
            {hasExamplePrompt && (
              <button
                type="button"
                disabled={isBusy}
                onClick={onUseExamplePrompt}
                className="app-btn-secondary inline-flex items-center justify-center rounded-[10px] px-4 py-2.5 text-[13px] font-medium disabled:opacity-50"
              >
                <span>{t(locale, 'canvas.useExample')}</span>
              </button>
            )}

            {isBusy ? (
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center justify-center gap-1.5 rounded-[10px] px-5 py-2.5 text-[13px] font-semibold text-white transition-transform active:scale-95"
                style={{ backgroundColor: 'var(--ios-red)' }}
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>{t(locale, 'canvas.cancel')}</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!missionPrompt.trim()}
                className="app-btn-primary inline-flex items-center justify-center gap-1.5 rounded-[10px] px-5 py-2.5 text-[13px] font-semibold disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>{t(locale, 'canvas.launch')}</span>
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
