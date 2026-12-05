'use client';

import React from 'react';
import { GripVertical } from 'lucide-react';
import type { AgentConfig, WorkflowRun } from '@/lib/types';

interface PipelineStripProps {
  agents: AgentConfig[];
  run: WorkflowRun | null;
  selectedAgentId: string | null;
  onSelectAgent: (agentId: string) => void;
}

export function PipelineStrip({
  agents,
  run,
  selectedAgentId,
  onSelectAgent,
}: PipelineStripProps) {
  const sortedAgents = [...agents].sort((a, b) => a.order - b.order);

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

  return (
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
              className="flex min-w-[130px] shrink-0 flex-col items-start rounded-[12px] border px-3.5 py-2 text-left transition-transform active:scale-[0.98] sm:min-w-[152px] sm:px-4 sm:py-2.5"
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
                <span className="truncate text-[13px] font-semibold sm:text-sm" style={{ color: 'var(--text)' }}>
                  {agent.name}
                </span>
                {dotColor && <span className={`h-2 w-2 shrink-0 rounded-full ${dotColor}`} />}
              </div>
              <span className="mt-0.5 truncate text-[11px] sm:text-xs" style={{ color: 'var(--muted)' }}>
                {agent.role}
              </span>
            </button>

            {idx < sortedAgents.length - 1 && (
              <span
                className="shrink-0 font-mono text-xs opacity-60"
                style={{ color: selected ? 'var(--accent)' : 'var(--muted)' }}
              >
                →
              </span>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
