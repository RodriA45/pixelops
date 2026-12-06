'use client';

import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Kanban,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  KanbanColumnId,
  KanbanTask,
  Locale,
  OfficeConfig,
  TaskPriority,
} from '@/lib/types';
import { t, type I18nKey } from '@/lib/i18n';

interface KanbanModalProps {
  open: boolean;
  locale: Locale;
  office: OfficeConfig;
  tasks: KanbanTask[];
  isRunBusy: boolean;
  onClose: () => void;
  onCreateTask: (input: {
    title: string;
    prompt: string;
    priority: TaskPriority;
    assigneeAgentId?: string;
  }) => void;
  onMoveTask: (taskId: string, column: KanbanColumnId) => void;
  onDeleteTask: (taskId: string) => void;
  onLaunchTask: (task: KanbanTask) => void;
}

const COLUMNS: Array<{ id: KanbanColumnId; labelKey: I18nKey; accent: string }> = [
  { id: 'backlog', labelKey: 'kanban.colBacklog', accent: '#94a3b8' },
  { id: 'in_progress', labelKey: 'kanban.colInProgress', accent: '#0a84ff' },
  { id: 'review', labelKey: 'kanban.colReview', accent: '#ff9f0a' },
  { id: 'done', labelKey: 'kanban.colDone', accent: '#30d158' },
];

const PRIORITY_STYLE: Record<TaskPriority, { bg: string; fg: string; key: I18nKey }> = {
  high: { bg: 'rgba(239, 68, 68, 0.14)', fg: '#f87171', key: 'kanban.prioHigh' },
  medium: { bg: 'rgba(245, 158, 11, 0.14)', fg: '#fbbf24', key: 'kanban.prioMedium' },
  low: { bg: 'rgba(56, 189, 248, 0.14)', fg: '#38bdf8', key: 'kanban.prioLow' },
};

export function KanbanModal({
  open,
  locale,
  office,
  tasks,
  isRunBusy,
  onClose,
  onCreateTask,
  onMoveTask,
  onDeleteTask,
  onLaunchTask,
}: KanbanModalProps) {
  const [showNewForm, setShowNewForm] = useState(false);
  const [title, setTitle] = useState('');
  const [prompt, setPrompt] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [assigneeAgentId, setAssigneeAgentId] = useState<string>('');
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<KanbanColumnId | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const agentMap = new Map(office.agents.map((a) => [a.id, a]));

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !prompt.trim()) return;
    onCreateTask({
      title: title.trim(),
      prompt: prompt.trim(),
      priority,
      assigneeAgentId: assigneeAgentId || undefined,
    });
    setTitle('');
    setPrompt('');
    setPriority('medium');
    setAssigneeAgentId('');
    setShowNewForm(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t(locale, 'kanban.title')}
        className="app-card flex max-h-[90vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl"
      >
        {/* Header */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-b px-4 py-3.5 sm:px-6"
          style={{ borderColor: 'var(--border)' }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-sm font-bold sm:text-base" style={{ color: 'var(--text)' }}>
              <Kanban className="h-4 w-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span className="truncate">{t(locale, 'kanban.title')}</span>
              <span
                className="rounded-full border px-2 py-0.5 font-mono text-[11px]"
                style={{
                  borderColor: 'var(--border)',
                  backgroundColor: 'var(--surface-2)',
                  color: 'var(--muted)',
                }}
              >
                {tasks.length}
              </span>
            </div>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--muted)' }}>
              {t(locale, 'kanban.subtitle')}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm((v) => !v)}
              className="app-btn-primary inline-flex items-center gap-1.5 rounded-[10px] px-3 py-1.5 text-xs font-semibold"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t(locale, 'kanban.newTask')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={t(locale, 'common.close')}
              className="rounded-lg p-1.5 transition hover:bg-[var(--surface-hover)]"
              style={{ color: 'var(--muted)' }}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Collapsible New Task Form */}
        {showNewForm && (
          <form
            onSubmit={handleSubmitNew}
            className="shrink-0 space-y-3 border-b px-4 py-3.5 text-xs sm:px-6"
            style={{ borderColor: 'var(--border)', backgroundColor: 'var(--surface-2)' }}
          >
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
              <label className="space-y-1 sm:col-span-2">
                <span className="block font-medium" style={{ color: 'var(--text-2)' }}>
                  {t(locale, 'kanban.taskTitle')}
                </span>
                <input
                  type="text"
                  maxLength={120}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="app-input w-full rounded-[10px] px-3 py-2 text-xs"
                />
              </label>
              <label className="space-y-1">
                <span className="block font-medium" style={{ color: 'var(--text-2)' }}>
                  {t(locale, 'kanban.priority')}
                </span>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="app-input w-full rounded-[10px] px-2.5 py-2 text-xs"
                >
                  <option value="high">{t(locale, 'kanban.prioHigh')}</option>
                  <option value="medium">{t(locale, 'kanban.prioMedium')}</option>
                  <option value="low">{t(locale, 'kanban.prioLow')}</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="block font-medium" style={{ color: 'var(--text-2)' }}>
                  {t(locale, 'kanban.assignee')}
                </span>
                <select
                  value={assigneeAgentId}
                  onChange={(e) => setAssigneeAgentId(e.target.value)}
                  className="app-input w-full rounded-[10px] px-2.5 py-2 text-xs"
                >
                  <option value="">{t(locale, 'kanban.allTeam')}</option>
                  {office.agents.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} ({a.role})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <label className="flex-1 space-y-1">
                <span className="block font-medium" style={{ color: 'var(--text-2)' }}>
                  {t(locale, 'kanban.taskPrompt')}
                </span>
                <textarea
                  rows={2}
                  maxLength={4000}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  required
                  className="app-input w-full resize-none rounded-[10px] px-3 py-2 text-xs"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewForm(false)}
                  className="app-btn-secondary rounded-[10px] px-3 py-2 text-xs font-medium"
                >
                  {t(locale, 'common.cancel')}
                </button>
                <button
                  type="submit"
                  className="app-btn-primary rounded-[10px] px-4 py-2 text-xs font-semibold"
                >
                  {t(locale, 'kanban.add')}
                </button>
              </div>
            </div>
          </form>
        )}

        {/* 4-Column Responsive Kanban Board */}
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
            {COLUMNS.map((col, colIdx) => {
              const colTasks = tasks.filter((item) => item.column === col.id);
              const isDropActive = dragOverCol === col.id;

              return (
                <section
                  key={col.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dragOverCol !== col.id) setDragOverCol(col.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverCol === col.id) setDragOverCol(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData('text/plain') || dragTaskId;
                    if (id) onMoveTask(id, col.id);
                    setDragTaskId(null);
                    setDragOverCol(null);
                  }}
                  className="flex min-h-[260px] flex-col rounded-2xl border p-3 transition-colors"
                  style={{
                    backgroundColor: isDropActive ? 'var(--accent-soft)' : 'var(--surface-2)',
                    borderColor: isDropActive ? 'var(--accent)' : 'var(--border)',
                  }}
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold" style={{ color: 'var(--text)' }}>
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: col.accent }}
                      />
                      <span>{t(locale, col.labelKey)}</span>
                    </div>
                    <span
                      className="rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold"
                      style={{
                        borderColor: 'var(--border)',
                        backgroundColor: 'var(--surface)',
                        color: 'var(--muted)',
                      }}
                    >
                      {colTasks.length}
                    </span>
                  </div>

                  <div className="flex-1 space-y-2.5">
                    {colTasks.length === 0 ? (
                      <div
                        className="flex h-28 items-center justify-center rounded-xl border border-dashed p-3 text-center text-[11px]"
                        style={{ borderColor: 'var(--border-strong)', color: 'var(--muted)' }}
                      >
                        {t(locale, 'kanban.emptyCol')}
                      </div>
                    ) : (
                      colTasks.map((task) => {
                        const prio = PRIORITY_STYLE[task.priority];
                        const assignee = task.assigneeAgentId
                          ? agentMap.get(task.assigneeAgentId)
                          : undefined;

                        return (
                          <div
                            key={task.id}
                            draggable
                            onDragStart={(e) => {
                              setDragTaskId(task.id);
                              e.dataTransfer.setData('text/plain', task.id);
                            }}
                            onDragEnd={() => {
                              setDragTaskId(null);
                              setDragOverCol(null);
                            }}
                            className="cursor-grab rounded-xl border p-3 shadow-sm transition hover:border-[var(--border-strong)] active:cursor-grabbing"
                            style={{
                              backgroundColor: 'var(--surface)',
                              borderColor: 'var(--border)',
                            }}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span
                                className="rounded-md px-2 py-0.5 text-[10px] font-bold uppercase"
                                style={{ backgroundColor: prio.bg, color: prio.fg }}
                              >
                                {t(locale, prio.key)}
                              </span>
                              <button
                                type="button"
                                onClick={() => onDeleteTask(task.id)}
                                aria-label={t(locale, 'history.delete')}
                                className="rounded-md p-1 transition hover:bg-rose-500/15 hover:text-rose-500"
                                style={{ color: 'var(--muted)' }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>

                            <h3
                              className="mt-2 text-xs font-bold leading-snug"
                              style={{ color: 'var(--text)' }}
                            >
                              {task.title}
                            </h3>
                            <p
                              className="mt-1 line-clamp-2 text-[11px] leading-relaxed"
                              style={{ color: 'var(--muted)' }}
                            >
                              {task.prompt}
                            </p>

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-1.5 pt-1">
                              <span
                                className="truncate rounded-md border px-2 py-0.5 text-[10px] font-medium"
                                style={{
                                  borderColor: 'var(--border)',
                                  backgroundColor: 'var(--surface-2)',
                                  color: 'var(--text-2)',
                                }}
                              >
                                {assignee ? assignee.name : t(locale, 'kanban.allTeam')}
                              </span>

                              <div className="flex items-center gap-1">
                                {colIdx > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => onMoveTask(task.id, COLUMNS[colIdx - 1].id)}
                                    title={t(locale, COLUMNS[colIdx - 1].labelKey)}
                                    className="app-btn-secondary inline-flex h-6 w-6 items-center justify-center rounded-md"
                                  >
                                    <ChevronLeft className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                {colIdx < COLUMNS.length - 1 && (
                                  <button
                                    type="button"
                                    onClick={() => onMoveTask(task.id, COLUMNS[colIdx + 1].id)}
                                    title={t(locale, COLUMNS[colIdx + 1].labelKey)}
                                    className="app-btn-secondary inline-flex h-6 w-6 items-center justify-center rounded-md"
                                  >
                                    <ChevronRight className="h-3.5 w-3.5" />
                                  </button>
                                )}
                                {(col.id === 'backlog' || col.id === 'done') && (
                                  <button
                                    type="button"
                                    disabled={isRunBusy}
                                    onClick={() => onLaunchTask(task)}
                                    className="app-btn-primary inline-flex h-6 items-center gap-1 rounded-md px-2 text-[10px] font-semibold disabled:opacity-40"
                                  >
                                    <Play className="h-2.5 w-2.5 fill-current" />
                                    <span>{t(locale, 'kanban.launch')}</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
