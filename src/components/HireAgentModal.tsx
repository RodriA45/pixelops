'use client';

import React, { useEffect, useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import type { AgentConfig, AvatarId, DeskSlot, Locale, OfficeConfig } from '@/lib/types';
import { t } from '@/lib/i18n';
import { AVATAR_IDS, createNewAgentConfig } from '@/lib/templates';
import { AgentAvatar } from '@/components/AgentAvatar';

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1A17]/55 p-4 backdrop-blur-[2px]">
      <div className="studio-frame w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between border-b-2 border-[#2A211B] bg-[#EDE5D4] px-5 py-3.5">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#1F1A17]">
            <UserPlus className="h-4 w-4 text-[#E0532F]" />
            <span>{t(locale, 'hire.title')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="studio-btn-flat bg-[#FBF8F1] p-1 text-[#1F1A17] hover:bg-[#F5EFE2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!draft ? (
          <div className="p-5 text-xs font-medium text-[#5C5044]">
            {t(locale, 'hire.officeFull')}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 p-5 text-xs">
            <p className="text-[#6B5F52]">{t(locale, 'hire.subtitle')}</p>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="font-bold text-[#1F1A17]">{t(locale, 'config.agentName')}</span>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="w-full border-2 border-[#2A211B] bg-[#FFFFFF] px-3 py-2 text-[#1F1A17]"
                />
              </label>
              <label className="space-y-1">
                <span className="font-bold text-[#1F1A17]">{t(locale, 'config.agentRole')}</span>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={draft.role}
                  onChange={(e) => setDraft({ ...draft, role: e.target.value })}
                  className="w-full border-2 border-[#2A211B] bg-[#FFFFFF] px-3 py-2 text-[#1F1A17]"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="font-bold text-[#1F1A17]">{t(locale, 'hire.deskSlot')}</span>
                <select
                  value={draft.deskSlot}
                  onChange={(e) =>
                    setDraft({ ...draft, deskSlot: Number(e.target.value) as DeskSlot })
                  }
                  className="w-full border-2 border-[#2A211B] bg-[#FFFFFF] px-3 py-2 font-semibold text-[#1F1A17]"
                >
                  {freeSlots.map((slot) => (
                    <option key={slot} value={slot}>
                      {t(locale, 'common.desk')} {slot + 1}
                    </option>
                  ))}
                </select>
              </label>

              <div className="space-y-1">
                <span className="font-bold text-[#1F1A17]">{t(locale, 'config.avatar')}</span>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {AVATAR_IDS.map((id: AvatarId) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDraft({ ...draft, avatarId: id })}
                      className={`border-2 p-0.5 ${
                        draft.avatarId === id
                          ? 'border-[#E0532F] bg-[#FFF6D8] shadow-[2px_2px_0_#2A211B]'
                          : 'border-[#D7CCB8] bg-[#F5EFE2] hover:border-[#2A211B]'
                      }`}
                    >
                      <AgentAvatar avatarId={id} size={24} />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <label className="block space-y-1">
              <span className="font-bold text-[#1F1A17]">{t(locale, 'config.systemPrompt')}</span>
              <textarea
                rows={4}
                required
                value={draft.systemPrompt}
                onChange={(e) => setDraft({ ...draft, systemPrompt: e.target.value })}
                className="w-full border-2 border-[#2A211B] bg-[#FFFFFF] p-2.5 text-[#1F1A17]"
              />
            </label>

            <label className="flex cursor-pointer items-center gap-2 border border-[#D7CCB8] bg-[#F5EFE2] p-2.5">
              <input
                type="checkbox"
                checked={draft.requireApproval}
                onChange={(e) => setDraft({ ...draft, requireApproval: e.target.checked })}
                className="h-4 w-4 accent-[#E0532F]"
              />
              <span className="font-medium text-[#1F1A17]">
                {t(locale, 'config.requireApproval')}
              </span>
            </label>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="studio-btn-flat bg-[#F5EFE2] px-3.5 py-2 font-semibold text-[#1F1A17] hover:bg-[#EDE5D4]"
              >
                {t(locale, 'common.cancel')}
              </button>
              <button
                type="submit"
                className="studio-btn bg-[#E0532F] px-4 py-2 font-bold text-[#FBF8F1] hover:bg-[#C84322]"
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
