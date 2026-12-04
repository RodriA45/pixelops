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
import { setCanvasFonts } from '@/lib/canvas/sprites';
import { AgentAvatar } from '@/components/AgentAvatar';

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
    const styles = getComputedStyle(document.documentElement);
    const monoFont = styles.getPropertyValue('--font-mono');
    const pixelFont = styles.getPropertyValue('--font-pixel');
    setCanvasFonts(monoFont, pixelFont);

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
    const boardTitle = locale === 'es' ? 'MISIÓN' : 'MISSION';
    engineRef.current?.setLabels(missionLabel, boardTitle);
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
    <div className="flex min-w-0 flex-col gap-3.5">
      {/* Framed Indie-Studio Pixel Window */}
      <div className="studio-frame overflow-hidden">
        {/* Window Title Bar */}
        <div className="flex items-center justify-between gap-2 border-b-2 border-[#2A211B] bg-[#EDE5D4] px-3 py-2 text-xs">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="hidden items-center gap-1 sm:flex" aria-hidden="true">
              <span className="h-2.5 w-2.5 border border-[#2A211B] bg-[#E0532F]" />
              <span className="h-2.5 w-2.5 border border-[#2A211B] bg-[#E6B33A]" />
              <span className="h-2.5 w-2.5 border border-[#2A211B] bg-[#4E8F48]" />
            </div>
            <span className="truncate font-bold text-[#1F1A17]">{office.name}</span>
            <span className="hidden truncate text-[#6B5F52] md:inline">
              — {office.description}
            </span>
          </div>

          {canHire && (
            <button
              type="button"
              onClick={() => {
                const used = new Set(office.agents.map((a) => a.deskSlot));
                const free = ([0, 1, 2, 3, 4, 5] as DeskSlot[]).find((s) => !used.has(s));
                if (free !== undefined) onSelectEmptyDesk(free);
              }}
              className="studio-btn inline-flex shrink-0 items-center gap-1.5 bg-[#FBF8F1] px-2.5 py-1 text-[11px] font-bold text-[#1F1A17] hover:bg-[#FFF6D8]"
            >
              <UserPlus className="h-3.5 w-3.5 text-[#E0532F]" />
              <span>{t(locale, 'topbar.hireAgent')}</span>
            </button>
          )}
        </div>

        {/* Pixel-Art Office Stage */}
        <div className="relative w-full bg-[#4A3C31]">
          <canvas
            ref={canvasRef}
            className="pixelated mx-auto block aspect-[3/2] w-full object-contain"
          />

          {/* Floating Tooltip */}
          {hoverInfo?.target && clampedTooltipPos && (
            <div
              className="studio-frame-sm pointer-events-none fixed z-40 max-w-[210px] px-2.5 py-1.5 text-xs"
              style={{ left: clampedTooltipPos.left, top: clampedTooltipPos.top }}
            >
              {hoveredAgent ? (
                <div>
                  <div className="font-bold text-[#1F1A17]">
                    {hoveredAgent.name}{' '}
                    <span className="font-normal text-[#6B5F52]">· {hoveredAgent.role}</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-[#6B5F52]">
                    {t(locale, `status.${getStepStatusForAgent(hoveredAgent)}` as I18nKey)} ·{' '}
                    {t(locale, 'canvas.clickToInspect')}
                  </div>
                </div>
              ) : hoverInfo.target.type === 'empty_desk' ? (
                <div className="font-semibold text-[#E0532F]">
                  {t(locale, 'common.desk')} {hoverInfo.target.deskSlot + 1} ·{' '}
                  {t(locale, 'canvas.emptyDesk')}
                </div>
              ) : null}
            </div>
          )}
        </div>

        {/* Agent Pipeline Roster Strip (with real pixel portraits!) */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-t-2 border-[#2A211B] bg-[#F5EFE2] px-3 py-2">
          {sortedAgents.map((agent, idx) => {
            const st = getStepStatusForAgent(agent);
            const selected = agent.id === selectedAgentId;
            const dotColor =
              st === 'working'
                ? 'bg-[#3E6FB0] animate-pulse'
                : st === 'waiting_approval'
                  ? 'bg-[#D9962B] animate-bounce'
                  : st === 'completed'
                    ? 'bg-[#2E7D4F]'
                    : st === 'error'
                      ? 'bg-[#C0392B]'
                      : 'bg-[#C7BCA8]';

            return (
              <React.Fragment key={agent.id}>
                <button
                  type="button"
                  onClick={() => onSelectAgent(agent.id)}
                  className={`inline-flex shrink-0 items-center gap-2 border-2 px-2 py-1 text-xs transition ${
                    selected
                      ? 'border-[#2A211B] bg-[#FFF6D8] text-[#1F1A17] shadow-[2px_2px_0_#2A211B]'
                      : 'border-[#D7CCB8] bg-[#FBF8F1] text-[#3B332C] hover:border-[#2A211B]'
                  }`}
                >
                  <AgentAvatar
                    avatarId={agent.avatarId}
                    size={22}
                    className="border border-[#2A211B]/30 bg-[#EDE5D4]"
                  />
                  <span className="font-bold">{agent.name}</span>
                  <span className="hidden text-[11px] text-[#6B5F52] sm:inline">
                    {agent.role}
                  </span>
                  <span className={`h-2 w-2 rounded-full border border-[#2A211B]/40 ${dotColor}`} />
                </button>
                {idx < sortedAgents.length - 1 && (
                  <span className="shrink-0 font-mono text-xs font-bold text-[#A59886]">→</span>
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Mission Composer Bar */}
      <form onSubmit={handleSubmit} className="studio-frame p-3">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <textarea
              value={missionPrompt}
              onChange={(e) => onMissionPromptChange(e.target.value)}
              placeholder={t(locale, 'canvas.missionPlaceholder')}
              rows={2}
              disabled={isBusy}
              className="w-full resize-none border-2 border-[#2A211B] bg-[#F5EFE2] px-3 py-2 text-sm leading-snug text-[#1F1A17] placeholder-[#8C7E6D] focus:bg-[#FFFFFF] focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
            {(office.templateKey === 'dev-squad' || office.templateKey === 'research-studio') && (
              <button
                type="button"
                disabled={isBusy}
                onClick={onUseExamplePrompt}
                className="studio-btn inline-flex flex-1 items-center justify-center gap-1.5 bg-[#F5EFE2] px-3 py-2 text-xs font-bold text-[#1F1A17] hover:bg-[#EDE5D4] disabled:opacity-50 sm:flex-initial"
              >
                <Sparkles className="h-3.5 w-3.5 text-[#E0532F]" />
                <span>{t(locale, 'canvas.useExample')}</span>
              </button>
            )}

            {isBusy ? (
              <button
                type="button"
                onClick={onCancel}
                className="studio-btn inline-flex flex-1 items-center justify-center gap-1.5 bg-[#C0392B] px-4 py-2 text-xs font-bold text-[#FBF8F1] hover:bg-[#A93226] sm:flex-initial"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span>{t(locale, 'canvas.cancel')}</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!missionPrompt.trim()}
                className="studio-btn inline-flex flex-1 items-center justify-center gap-1.5 bg-[#E0532F] px-4 py-2 text-xs font-bold text-[#FBF8F1] hover:bg-[#C84322] disabled:cursor-not-allowed disabled:opacity-50 sm:flex-initial"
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
