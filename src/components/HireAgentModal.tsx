'use client';

import React, { useEffect, useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import type { AgentConfig, AvatarId, DeskSlot, Locale, OfficeConfig } from '@/lib/types';
import { t } from '@/lib/i18n';
import { AVATAR_IDS, createNewAgentConfig } from '@/lib/templates';

const AVATAR_CARD_BG: Record<AvatarId, string> = {
  cobalt: '#60a5fa',
  emerald: '#6ee7b7',
  amber: '#fcd34d',
  violet: '#c4b5fd',
  rose: '#fda4af',
  slate: '#93c5fd',
};

interface HireAgentModalProps {
  open: boolean;
  locale: Locale;
  office: OfficeConfig;
  initialDeskSlot: DeskSlot | null;
  onClose: () => void;
  onHire: (agent: AgentConfig) => void;
}

export function HireAgentModal({
  open,
  locale,
  office,
  initialDeskSlot,
  onClose,
  onHire,
}: HireAgentModalProps) {
  const occupied = new Set(office.agents.map((a) => a.deskSlot));
  const freeSlots = ([0, 1, 2, 3, 4, 5] as DeskSlot[]).filter((s) => !occupied.has(s));

  const [draft, setDraft] = useState<AgentConfig | null>(null);

  useEffect(() => {
    if (!open) return;
    const slot =
      initialDeskSlot !== null && !occupied.has(initialDeskSlot)
        ? initialDeskSlot
        : freeSlots[0];
    if (slot === undefined) {
      setDraft(null);
      return;
    }
    const maxOrder = office.agents.reduce((m, a) => Math.max(m, a.order), -1);
    setDraft(createNewAgentConfig(slot, maxOrder + 1, locale));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialDeskSlot, office.id, locale]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    onHire(draft);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <div className="app-card w-full max-w-md overflow-hidden rounded-[18px]">
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="flex items-center gap-2 text-sm font-bold" style={{ color: 'var(--text)' }}>
            <UserPlus className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <span>{t(locale, 'hire.title')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 transition hover:bg-[var(--surface-hover)]"
            style={{ color: 'var(--muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!draft ? (
          <div className="p-5 text-xs" style={{ color: 'var(--muted)' }}>
            {t(locale, 'hire.officeFull')}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 p-5 text-xs">
            <p style={{ color: 'var(--muted)' }}>{t(locale, 'hire.subtitle')}</p>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-medium" style={{ color: 'var(--text-2)' }}>
                  {t(locale, 'config.agentName')}
                </span>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="app-input w-full rounded-[10px] px-3 py-2"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium" style={{ color: 'var(--text-2)' }}>
                  {t(locale, 'config.agentRole')}
                </span>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={draft.role}
                  onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                  className="app-input w-full rounded-[10px] px-3 py-2"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="font-medium" style={{ color: 'var(--text-2)' }}>
                {t(locale, 'hire.deskSlot')}
              </span>
              <select
                value={draft.deskSlot}
                onChange={(e) =>
                  setDraft({ ...draft, deskSlot: Number(e.target.value) as DeskSlot })
                }
                className="app-input w-full rounded-[10px] px-3 py-2 font-medium"
              >
                {freeSlots.map((slot) => (
                  <option key={slot} value={slot}>
                    {t(locale, 'common.desk')} {slot + 1}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1.5">
              <span className="font-medium" style={{ color: 'var(--text-2)' }}>
                {t(locale, 'config.avatar')}
              </span>
              <div className="grid grid-cols-6 gap-2">
                {AVATAR_IDS.map((id: AvatarId) => {
                  const active = draft.avatarId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDraft({ ...draft, avatarId: id })}
                      className={`aspect-square overflow-hidden rounded-[10px] border-2 transition ${
                        active ? 'scale-[1.04]' : 'opacity-85 hover:opacity-100'
                      }`}
                      style={{
                        backgroundColor: AVATAR_CARD_BG[id],
                        borderColor: active ? 'var(--accent)' : 'transparent',
                        boxShadow: active ? '0 0 0 2px var(--accent-soft)' : undefined,
                      }}
                    >
                      <img
                        src={`/sprites/${id}-portrait.png`}
                        alt={id}
                        className="h-full w-full object-contain object-bottom p-0.5"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block space-y-1">
              <span className="font-medium" style={{ color: 'var(--text-2)' }}>
                {t(locale, 'config.systemPrompt')}
              </span>
              <textarea
                rows={4}
                required
                value={draft.systemPrompt}
                onChange={(e) => setDraft({ ...draft, systemPrompt: e.target.value })}
                className="app-input w-full rounded-[10px] p-2.5"
              />
            </label>

            <div
              onClick={() => setDraft({ ...draft, requireApproval: !draft.requireApproval })}
              role="switch"
              aria-checked={draft.requireApproval}
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === ' ' || e.key === 'Enter') {
                  e.preventDefault();
                  setDraft({ ...draft, requireApproval: !draft.requireApproval });
                }
              }}
              className="flex cursor-pointer items-center justify-between gap-3 py-1 select-none"
            >
              <span style={{ color: 'var(--text)' }}>{t(locale, 'config.requireApproval')}</span>
              <span className="ios-switch" data-checked={draft.requireApproval}>
                <span className="ios-switch-thumb" />
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="app-btn-secondary rounded-[10px] px-4 py-2 font-medium"
              >
                {t(locale, 'common.cancel')}
              </button>
              <button
                type="submit"
                className="app-btn-primary rounded-[10px] px-5 py-2 font-semibold"
              >
                {t(locale, 'hire.submit')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
