'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Play, Sparkles, Square, UserPlus } from 'lucide-react';
import type {
  AgentConfig,
  DeskSlot,
  Locale,
  OfficeConfig,
  OfficeEvent,
  WorkflowRun,
} from '@/lib/types';
import { t, type I18nKey } from '@/lib/i18n';
import { OfficeCanvasEngine } from '@/lib/canvas/engine';
import type { CanvasHitTarget } from '@/lib/canvas/office-map';
import type { EventBus } from '@/lib/orchestrator';
import { AVATAR_PALETTES } from '@/lib/canvas/sprites';

interface OfficeCanvasProps {
  office: OfficeConfig;
  locale: Locale;
  bus: EventBus;
  run: WorkflowRun | null;
  selectedAgentId: string | null;
  missionPrompt: string;
  onMissionPromptChange: (value: string) => void;
  onUseExamplePrompt: () => void;
  onLaunch: () => void;
  onCancel: () => void;
  onSelectAgent: (agentId: string) => void;
  onSelectEmptyDesk: (deskSlot: DeskSlot) => void;
}

export function OfficeCanvas({
  office,
  locale,
  bus,
  run,
  selectedAgentId,
  missionPrompt,
  onMissionPromptChange,
  onUseExamplePrompt,
  onLaunch,
  onCancel,
  onSelectAgent,
  onSelectEmptyDesk,
}: OfficeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<OfficeCanvasEngine | null>(null);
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
    const engine = new OfficeCanvasEngine({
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
  }, [bus]);

  useEffect(() => {
    engineRef.current?.setAgents(office.agents);
  }, [office.agents]);

  useEffect(() => {
    engineRef.current?.setSelectedAgent(selectedAgentId);
  }, [selectedAgentId]);

  useEffect(() => {
    const missionLabel = run?.prompt || t(locale, 'canvas.whiteboardIdle');
    engineRef.current?.setLabels(missionLabel, t(locale, 'canvas.coffeeZone'));
  }, [run?.prompt, locale]);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isBusy) {
      onLaunch();
    }
  };

  return (
    <div className="flex h-full flex-col gap-3">
      {/* Pixel-Art Canvas Frame */}
      <div className="relative overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-800/90 bg-slate-900/90 px-3 py-2 text-xs">
          <div className="flex items-center gap-2 truncate">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-400" />
            <span className="font-semibold text-slate-100 truncate">{office.name}</span>
            <span className="hidden text-slate-400 sm:inline">• {office.description}</span>
          </div>
          {canHire && (
            <button
              type="button"
              onClick={() => {
                const used = new Set(office.agents.map((a) => a.deskSlot));
                const free = ([0, 1, 2, 3, 4, 5] as DeskSlot[]).find((s) => !used.has(s));
                if (free !== undefined) onSelectEmptyDesk(free);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300 transition hover:bg-amber-500/20"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t(locale, 'topbar.hireAgent')}</span>
              <span className="sm:hidden">+</span>
            </button>
          )}
        </div>

        <div className="relative w-full bg-[#1e2433]">
          <canvas
            ref={canvasRef}
            className="pixelated block aspect-[3/2] w-full max-h-[46vh] object-contain sm:max-h-[56vh] lg:max-h-[62vh]"
          />

          {/* Floating Tooltip */}
          {hoverInfo?.target && (
            <div
              className="pointer-events-none fixed z-40 rounded-lg border border-slate-700 bg-slate-900/95 px-2.5 py-1.5 text-xs shadow-lg"
              style={{ left: hoverInfo.x + 12, top: hoverInfo.y + 12 }}
            >
              {hoveredAgent ? (
                <div>
                  <div className="font-semibold text-white">
                    {hoveredAgent.name} — {hoveredAgent.role}
                  </div>
                  <div className="text-[11px] text-slate-300">
                    {t(locale, `status.${getStepStatusForAgent(hoveredAgent)}` as I18nKey)} •{' '}
                    {t(locale, 'canvas.clickToInspect')}
                  </div>
                </div>
              ) : hoverInfo.target.type === 'empty_desk' ? (
                <div className="font-medium text-amber-300">
                  {t(locale, 'common.desk')} {hoverInfo.target.deskSlot + 1} •{' '}
                  {t(locale, 'canvas.emptyDesk')}
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Quick Agent Roster Strip (great for mobile thumbs & pipeline overview) */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-t border-slate-800/90 bg-slate-900/75 px-3 py-2">
          {sortedAgents.map((agent, idx) => {
            const st = getStepStatusForAgent(agent);
            const selected = agent.id === selectedAgentId;
            const palette = AVATAR_PALETTES[agent.avatarId] ?? AVATAR_PALETTES.cobalt;
            const dotColor =
              st === 'working'
                ? 'bg-sky-400 animate-pulse'
                : st === 'waiting_approval'
                  ? 'bg-amber-400 animate-bounce'
                  : st === 'completed'
                    ? 'bg-emerald-400'
                    : st === 'error'
                      ? 'bg-rose-500'
                      : 'bg-slate-600';

            return (
              <React.Fragment key={agent.id}>
                <button
                  type="button"
                  onClick={() => onSelectAgent(agent.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition ${
                    selected
                      ? 'border-amber-400/70 bg-amber-500/15 text-white'
                      : 'border-slate-700/70 bg-slate-800/70 text-slate-300 hover:border-slate-600 hover:text-white'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-sm border border-white/20"
                    style={{ backgroundColor: palette.shirt }}
                  />
                  <span className="font-medium">{agent.name}</span>
                  <span className="hidden text-[11px] text-slate-400 sm:inline">({agent.role})</span>
                  <span className={`h-2 w-2 rounded-full ${dotColor}`} />
                </button>
                {idx < sortedAgents.length - 1 && (
                  <span className="shrink-0 text-xs text-slate-600">→</span>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Mission Launch Bar */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3 shadow-lg"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <textarea
              value={missionPrompt}
              onChange={(e) => onMissionPromptChange(e.target.value)}
              placeholder={t(locale, 'canvas.missionPlaceholder')}
              rows={2}
              disabled={isBusy}
              className="w-full resize-none rounded-xl border border-slate-700/80 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-amber-400/70 focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2">
            {(office.templateKey === 'dev-squad' || office.templateKey === 'research-studio') && (
              <button
                type="button"
                disabled={isBusy}
                onClick={onUseExamplePrompt}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-400" />
                <span>{t(locale, 'canvas.useExample')}</span>
              </button>
            )}

            {isBusy ? (
              <button
                type="button"
                onClick={onCancel}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-rose-500"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>{t(locale, 'canvas.cancel')}</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!missionPrompt.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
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
