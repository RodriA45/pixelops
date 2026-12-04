'use client';

import React, { useEffect, useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import type { AgentConfig, AvatarId, DeskSlot, Locale, OfficeConfig } from '@/lib/types';
import { t } from '@/lib/i18n';
import { AVATAR_IDS, createNewAgentConfig } from '@/lib/templates';
import { AVATAR_PALETTES } from '@/lib/canvas/sprites';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <UserPlus className="h-4 w-4 text-amber-400" />
            <span>{t(locale, 'hire.title')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!draft ? (
          <div className="p-5 text-xs text-slate-300">{t(locale, 'hire.officeFull')}</div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 p-5 text-xs">
            <p className="text-slate-400">{t(locale, 'hire.subtitle')}</p>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-slate-300">{t(locale, 'config.agentName')}</span>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-300">{t(locale, 'config.agentRole')}</span>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={draft.role}
                  onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-slate-300">{t(locale, 'hire.deskSlot')}</span>
                <select
                  value={draft.deskSlot}
                  onChange={(e) =>
                    setDraft({ ...draft, deskSlot: Number(e.target.value) as DeskSlot })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-white"
                >
                  {freeSlots.map((slot) => (
                    <option key={slot} value={slot}>
                      {t(locale, 'common.desk')} {slot + 1}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-1">
                <span className="text-slate-300">{t(locale, 'config.avatar')}</span>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {AVATAR_IDS.map((id: AvatarId) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDraft({ ...draft, avatarId: id })}
                      className={`h-7 w-7 rounded-lg border-2 ${
                        draft.avatarId === id ? 'border-amber-400' : 'border-slate-700'
                      }`}
                      style={{ backgroundColor: AVATAR_PALETTES[id].shirt }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <label className="block space-y-1">
              <span className="text-slate-300">{t(locale, 'config.systemPrompt')}</span>
              <textarea
                rows={4}
                required
                value={draft.systemPrompt}
                onChange={(e) => setDraft({ ...draft, systemPrompt: e.target.value })}
                className="w-full rounded-xl border border-slate-700 bg-slate-950 p-2.5 text-white"
              />
            </label>

            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-2.5">
              <input
                type="checkbox"
                checked={draft.requireApproval}
                onChange={(e) => setDraft({ ...draft, requireApproval: e.target.checked })}
                className="h-4 w-4 accent-amber-400"
              />
              <span className="text-slate-200">{t(locale, 'config.requireApproval')}</span>
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-700 px-3.5 py-2 text-slate-300 hover:bg-slate-800"
              >
                {t(locale, 'common.cancel')}
              </button>
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-4 py-2 font-bold text-slate-950 hover:bg-amber-300"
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
