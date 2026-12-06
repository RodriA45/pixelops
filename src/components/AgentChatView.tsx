'use client';

import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Play, Send, Sparkles, Square, Trash2 } from 'lucide-react';
import type { AgentConfig, AvatarId, ChatMessage, Locale, RunMode } from '@/lib/types';
import { t } from '@/lib/i18n';
import { MarkdownView } from '@/components/MarkdownView';

const AVATAR_CARD_BG: Record<AvatarId, string> = {
  cobalt: '#60a5fa',
  emerald: '#6ee7b7',
  amber: '#fcd34d',
  violet: '#c4b5fd',
  rose: '#fda4af',
  slate: '#93c5fd',
};

interface AgentChatViewProps {
  agent: AgentConfig;
  locale: Locale;
  mode: RunMode;
  messages: ChatMessage[];
  isStreaming: boolean;
  onSendMessage: (text: string) => void;
  onStopStreaming: () => void;
  onClearThread: () => void;
  onLaunchAsMission: (prompt: string) => void;
}

export function AgentChatView({
  agent,
  locale,
  mode,
  messages,
  isStreaming,
  onSendMessage,
  onStopStreaming,
  onClearThread,
  onLaunchAsMission,
}: AgentChatViewProps) {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, agent.id]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    setInput('');
    onSendMessage(trimmed);
  };

  const quickChips = [
    t(locale, 'chat.quickSummary'),
    t(locale, 'chat.quickRisks'),
    t(locale, 'chat.quickExample'),
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Compact Header Strip */}
      <div
        className="flex shrink-0 items-center justify-between gap-2 border-b px-3.5 py-2.5 sm:px-4"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className="h-9 w-9 shrink-0 overflow-hidden rounded-[10px] border"
            style={{
              backgroundColor: AVATAR_CARD_BG[agent.avatarId] ?? '#60a5fa',
              borderColor: 'rgba(255,255,255,0.22)',
            }}
          >
            <img
              src={`/sprites/${agent.avatarId}-portrait.png`}
              alt={agent.name}
              className="h-full w-full object-contain object-bottom"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="truncate text-[13px] font-bold" style={{ color: 'var(--text)' }}>
                {agent.name}
              </span>
              <span
                className="shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--surface)',
                  color: mode === 'demo' ? 'var(--accent)' : 'var(--ios-green)',
                }}
              >
                {mode === 'demo' ? t(locale, 'chat.demoBadge') : t(locale, 'mode.real')}
              </span>
            </div>
            <div className="truncate text-[11px]" style={{ color: 'var(--muted)' }}>
              {agent.role}
            </div>
          </div>
        </div>

        {messages.length > 0 && !isStreaming && (
          <button
            type="button"
            onClick={onClearThread}
            title={t(locale, 'chat.clear')}
            className="app-btn-secondary inline-flex shrink-0 items-center gap-1 rounded-[8px] px-2.5 py-1 text-[11px] font-medium"
          >
            <Trash2 className="h-3 w-3" />
            <span className="hidden sm:inline">{t(locale, 'chat.clear')}</span>
          </button>
        )}
      </div>

      {/* Scrollable Message Thread */}
      <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3.5 sm:p-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 py-6 text-center">
            <div
              className="flex h-11 w-11 items-center justify-center rounded-2xl border"
              style={{
                borderColor: 'var(--border)',
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent)',
              }}
            >
              <MessageSquare className="h-5 w-5" />
            </div>
            <div className="max-w-xs space-y-1">
              <div className="text-sm font-bold" style={{ color: 'var(--text)' }}>
                {t(locale, 'chat.emptyTitle')}
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                {t(locale, 'chat.emptySubtitle')}
              </p>
            </div>
            <div className="flex max-w-sm flex-wrap justify-center gap-1.5 pt-1">
              {quickChips.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={isStreaming}
                  onClick={() => onSendMessage(chip)}
                  className="app-btn-secondary inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-[11px] font-medium"
                >
                  <Sparkles className="h-3 w-3 shrink-0" style={{ color: 'var(--accent)' }} />
                  <span>{chip}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isUser = msg.role === 'user';
            const isLastStreamingAssistant = !isUser && isStreaming && idx === messages.length - 1;

            if (isUser) {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div
                    className="max-w-[85%] rounded-2xl rounded-tr-sm px-3.5 py-2.5 text-[13px] leading-relaxed shadow-sm"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--accent-fg)',
                    }}
                  >
                    {msg.content}
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="flex flex-col items-start gap-1.5">
                <div
                  className="w-full rounded-2xl rounded-tl-sm border p-3.5 text-[13px]"
                  style={{
                    backgroundColor: 'var(--surface-2)',
                    borderColor: 'var(--border)',
                    color: 'var(--text)',
                  }}
                >
                  {msg.content.trim().length > 0 ? (
                    <MarkdownView content={msg.content} locale={locale} />
                  ) : (
                    <span className="text-xs italic" style={{ color: 'var(--muted)' }}>
                      {t(locale, 'chat.thinking')}
                    </span>
                  )}
                </div>

                {!isLastStreamingAssistant && msg.content.trim().length > 0 && (
                  <div className="flex items-center gap-2 pl-1">
                    <button
                      type="button"
                      onClick={() => {
                        const prevUser = [...messages.slice(0, idx)]
                          .reverse()
                          .find((m) => m.role === 'user')?.content;
                        const missionText = prevUser
                          ? `${prevUser}\n\n[${agent.name} — ${agent.role}]: ${msg.content.slice(0, 320)}`
                          : msg.content.slice(0, 360);
                        onLaunchAsMission(missionText);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition hover:brightness-110"
                      style={{
                        borderColor: 'var(--border)',
                        backgroundColor: 'var(--surface)',
                        color: 'var(--accent)',
                      }}
                    >
                      <Play className="h-2.5 w-2.5 fill-current" />
                      <span>{t(locale, 'chat.sendAsMission')}</span>
                    </button>
                    {msg.usage && (
                      <span className="font-mono text-[10px]" style={{ color: 'var(--muted)' }}>
                        {(msg.usage.inputTokens ?? 0) + (msg.usage.outputTokens ?? 0)} tok
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Pinned Composer */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 border-t p-3 sm:p-3.5"
        style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface)' }}
      >
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit();
              }
            }}
            rows={1}
            placeholder={t(locale, 'chat.placeholder')}
            disabled={isStreaming}
            className="app-input min-h-[38px] max-h-24 flex-1 resize-none rounded-[11px] px-3 py-2 text-[13px] disabled:opacity-60"
          />
          {isStreaming ? (
            <button
              type="button"
              onClick={onStopStreaming}
              aria-label={t(locale, 'canvas.cancel')}
              className="inline-flex h-[38px] shrink-0 items-center gap-1 rounded-[11px] px-3 text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--ios-red)' }}
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim()}
              aria-label={t(locale, 'chat.send')}
              className="app-btn-primary inline-flex h-[38px] shrink-0 items-center gap-1.5 rounded-[11px] px-3.5 text-xs font-semibold disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
