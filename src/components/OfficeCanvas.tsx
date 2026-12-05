'use client';

import React, { useEffect, useRef, useState } from 'react';
import { GripVertical, Play, Plus, Square } from 'lucide-react';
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

  const sortedAgents = [...office.agents].sort((a, b) => a.order - b.order);
  const isBusy = run?.status === 'running' || run?.status === 'waiting_approval';
  const canHire = office.agents.length < 6;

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
    <div className="flex min-w-0 flex-col gap-3">
      {/* Main Illustrated Office Stage Card */}
      <div className="app-card overflow-hidden rounded-[18px]">
        <div className="relative w-full overflow-hidden">
          <canvas
            ref={canvasRef}
            className="block aspect-[1264/848] w-full object-contain"
          />

          {/* Top Floating Frosted Glass HUDs */}
          <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
            <div
              className="pointer-events-auto flex max-w-[70%] items-center gap-2 rounded-[10px] border px-3 py-1.5 text-xs shadow-sm backdrop-blur-xl"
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
                className="pointer-events-auto inline-flex shrink-0 items-center gap-1.5 rounded-[10px] border px-3 py-1.5 text-xs font-medium shadow-sm backdrop-blur-xl transition-transform hover:brightness-110 active:scale-95"
                style={{
                  backgroundColor: 'var(--hud-bg)',
                  borderColor: 'var(--hud-border)',
                  color: 'var(--hud-text)',
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t(locale, 'topbar.hireAgent')}</span>
              </button>
            )}
          </div>

          {/* Bottom-Right Floating Scene Switcher (Torre | Estudio | Loft) */}
          <div
            className="absolute bottom-3 right-3 inline-flex items-center rounded-[10px] border p-0.5 text-xs shadow-md backdrop-blur-xl"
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
                    className={`rounded-[7px] px-3 py-1 text-xs font-medium ${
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
              className="app-card pointer-events-none fixed z-40 max-w-[220px] rounded-xl px-3 py-2 text-xs"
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

      {/* Stacked Pipeline Cards Bar (Matches Mockup) */}
      <div className="app-card flex items-center gap-2 overflow-x-auto rounded-[16px] px-3 py-2.5">
        <GripVertical className="h-4 w-4 shrink-0 opacity-35" style={{ color: 'var(--muted)' }} />

        {sortedAgents.map((agent, idx) => {
          const st = getStepStatusForAgent(agent);
          const selected = agent.id === selectedAgentId;
          const dotColor =
            st === 'working'
              ? 'bg-sky-500 animate-pulse'
              : st === 'waiting_approval'
                ? 'bg-amber-500 animate-bounce'
                : st === 'completed'
                  ? 'bg-emerald-500'
                  : st === 'error'
                    ? 'bg-rose-500'
                    : null;

          return (
            <React.Fragment key={agent.id}>
              <button
                type="button"
                onClick={() => onSelectAgent(agent.id)}
                className="flex min-w-[132px] shrink-0 flex-col items-start rounded-[11px] border px-3.5 py-2 text-left transition-transform active:scale-[0.98]"
                style={
                  selected
                    ? {
                        backgroundColor: 'var(--accent-soft)',
                        borderColor: 'var(--accent)',
                        boxShadow: '0 0 0 1px var(--accent)',
                      }
                    : {
                        backgroundColor: 'var(--surface-2)',
                        borderColor: 'var(--border)',
                      }
                }
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <span className="truncate text-[13px] font-semibold" style={{ color: 'var(--text)' }}>
                    {agent.name}
                  </span>
                  {dotColor && <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} />}
                </div>
                <span className="mt-0.5 truncate text-[11px]" style={{ color: 'var(--muted)' }}>
                  {agent.role}
                </span>
              </button>

              {idx < sortedAgents.length - 1 && (
                <span className="shrink-0 font-mono text-xs opacity-60" style={{ color: 'var(--muted)' }}>
                  →
                </span>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Mission Composer Card */}
      <form onSubmit={handleSubmit} className="app-card rounded-[16px] p-3.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <textarea
              value={missionPrompt}
              onChange={(e) => onMissionPromptChange(e.target.value)}
              placeholder={t(locale, 'canvas.missionPlaceholder')}
              rows={2}
              disabled={isBusy}
              className="w-full resize-none bg-transparent px-1 py-0.5 text-[13px] leading-relaxed outline-none placeholder:text-[var(--muted)] disabled:opacity-60"
              style={{ color: 'var(--text)' }}
            />
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            {(office.templateKey === 'dev-squad' || office.templateKey === 'research-studio') && (
              <button
                type="button"
                disabled={isBusy}
                onClick={onUseExamplePrompt}
                className="app-btn-secondary inline-flex flex-1 items-center justify-center rounded-[10px] px-4 py-2 text-xs font-medium disabled:opacity-50 sm:flex-initial"
              >
                <span>{t(locale, 'canvas.useExample')}</span>
              </button>
            )}

            {isBusy ? (
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-[10px] px-4 py-2 text-xs font-semibold text-white transition active:scale-95 sm:flex-initial"
                style={{ backgroundColor: 'var(--ios-red)' }}
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>{t(locale, 'canvas.cancel')}</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!missionPrompt.trim()}
                className="app-btn-primary inline-flex flex-1 items-center justify-center gap-1.5 rounded-[10px] px-4 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 sm:flex-initial"
              >
                <Play className="h-3 w-3 fill-current" />
                <span>{t(locale, 'canvas.launch')}</span>
              </button>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
