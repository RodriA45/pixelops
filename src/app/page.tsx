'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  FileText,
  KeyRound,
  MessageSquare,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Plus,
  Radio,
  Settings,
  Square,
  X,
} from 'lucide-react';
import type {
  AgentConfig,
  AvatarId,
  ChatMessage,
  DeskSlot,
  KanbanColumnId,
  KanbanTask,
  Locale,
  OfficeConfig,
  ProviderEnvStatus,
  ProviderId,
  ProviderKeyMap,
  RunMode,
  SceneId,
  TaskPriority,
  ThemeMode,
  WorkflowRun,
} from '@/lib/types';
import { t } from '@/lib/i18n';
import { PROVIDER_CATALOG, resolveAgentModel } from '@/lib/providers';
import {
  createNewAgentConfig,
  createSeededOffices,
  getExamplePrompt,
  isBuiltinTemplateKey,
} from '@/lib/templates';
import {
  ApiKeyStore,
  ChatStore,
  LocalStorageRepository,
  TaskStore,
  exportOfficesJson,
  getSafeBrowserStorage,
  loadSavedLocale,
  loadSavedScene,
  loadSavedSfxEnabled,
  loadSavedTheme,
  loadWelcomeDismissed,
  parseImportedOfficesJson,
  saveLocale,
  saveScene,
  saveSfxEnabled,
  saveTheme,
  saveWelcomeDismissed,
} from '@/lib/storage';
import { EventBus, WorkflowOrchestrator } from '@/lib/orchestrator';
import { DemoAgentRunner } from '@/lib/runner';
import { ApiAgentRunner } from '@/lib/api-runner';
import { runApiAgentChat, runDemoAgentChat } from '@/lib/chat-runner';
import { playSfx } from '@/lib/sfx';
import { TopBar } from '@/components/TopBar';
import {
  OfficeViewport3D,
  type OfficeViewport3DHandle,
} from '@/components/OfficeViewport3D';
import { PipelineStrip } from '@/components/PipelineStrip';
import { InspectorPanel, type InspectorTab } from '@/components/InspectorPanel';
import { ApiKeysModal } from '@/components/ApiKeysModal';
import { HireAgentModal } from '@/components/HireAgentModal';
import { HistoryModal } from '@/components/HistoryModal';
import { KanbanModal } from '@/components/KanbanModal';
import { AnalyticsModal } from '@/components/AnalyticsModal';
import { WelcomeModal } from '@/components/WelcomeModal';

interface ToastNotice {
  kind: 'info' | 'error' | 'success';
  message: string;
  action?: { label: string; onClick: () => void };
}

type MobileTab = 'office' | InspectorTab;

const AVATAR_DOCK_BG: Record<AvatarId, string> = {
  cobalt: '#60a5fa',
  emerald: '#6ee7b7',
  amber: '#fcd34d',
  violet: '#c4b5fd',
  rose: '#fda4af',
  slate: '#93c5fd',
};

export default function HomePage() {
  const [locale, setLocale] = useState<Locale>('es');
  const [scene, setScene] = useState<SceneId>('tower');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [offices, setOffices] = useState<OfficeConfig[]>(() => createSeededOffices('es'));
  const [activeOfficeId, setActiveOfficeId] = useState<string>('office-creative-studio');
  const [mode, setMode] = useState<RunMode>('demo');
  const [missionPrompt, setMissionPrompt] = useState<string>(() =>
    getExamplePrompt('creative-studio', 'es')
  );
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>('cre-strategist');
  const [activeTab, setActiveTab] = useState<InspectorTab>('live');
  const [mobileTab, setMobileTab] = useState<MobileTab>('office');
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [run, setRun] = useState<WorkflowRun | null>(null);
  const [runsHistory, setRunsHistory] = useState<WorkflowRun[]>([]);

  const [keys, setKeys] = useState<ProviderKeyMap>({});
  const [rememberKeys, setRememberKeys] = useState(false);
  const [envStatus, setEnvStatus] = useState<ProviderEnvStatus>({
    google: false,
    openai: false,
    anthropic: false,
  });

  const [keysModalOpen, setKeysModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [kanbanModalOpen, setKanbanModalOpen] = useState(false);
  const [analyticsModalOpen, setAnalyticsModalOpen] = useState(false);
  const [welcomeModalOpen, setWelcomeModalOpen] = useState(false);
  const [hireModalDesk, setHireModalDesk] = useState<DeskSlot | null>(null);
  const [hireModalOpen, setHireModalOpen] = useState(false);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const [sfxEnabled, setSfxEnabled] = useState(false);
  const [tasks, setTasks] = useState<KanbanTask[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isChatStreaming, setIsChatStreaming] = useState(false);

  const bus = useMemo(() => new EventBus(), []);
  const viewport3DRef = useRef<OfficeViewport3DHandle | null>(null);
  const orchestratorRef = useRef<WorkflowOrchestrator | null>(null);
  const repoRef = useRef<LocalStorageRepository | null>(null);
  const keyStoreRef = useRef<ApiKeyStore | null>(null);
  const chatStoreRef = useRef<ChatStore | null>(null);
  const taskStoreRef = useRef<TaskStore | null>(null);
  const activeTaskIdRef = useRef<string | null>(null);
  const chatAbortRef = useRef<AbortController | null>(null);
  const sfxRef = useRef(sfxEnabled);
  sfxRef.current = sfxEnabled;
  const keysRef = useRef<ProviderKeyMap>(keys);
  keysRef.current = keys;

  if (!orchestratorRef.current) {
    orchestratorRef.current = new WorkflowOrchestrator(bus);
  }

  const showToast = useCallback((notice: ToastNotice) => {
    setToast(notice);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Hydrate client storage + provider env status on mount
  useEffect(() => {
    const local = getSafeBrowserStorage('local');
    const session = getSafeBrowserStorage('session');

    const savedLoc = loadSavedLocale(local);
    setLocale(savedLoc);
    document.documentElement.lang = savedLoc;

    const params = new URLSearchParams(window.location.search);
    const urlScene = params.get('scene');
    const savedScene: SceneId =
      urlScene === 'tower' || urlScene === 'studio' || urlScene === 'loft'
        ? urlScene
        : loadSavedScene(local);
    setScene(savedScene);
    document.documentElement.dataset.scene = savedScene;

    const urlTheme = params.get('theme');
    const savedTheme: ThemeMode =
      urlTheme === 'dark' || urlTheme === 'light'
        ? urlTheme
        : loadSavedTheme(local);
    setTheme(savedTheme);
    document.documentElement.dataset.theme = savedTheme;

    const urlTab = params.get('tab');
    if (
      urlTab === 'live' ||
      urlTab === 'chat' ||
      urlTab === 'deliverables' ||
      urlTab === 'config'
    ) {
      setActiveTab(urlTab);
      setMobileTab(urlTab);
    } else if (urlTab === 'office') {
      setMobileTab('office');
    }

    const urlDrawer = params.get('drawer');
    if (urlDrawer === '1' || urlDrawer === 'true') {
      setDrawerOpen(true);
    } else if (urlDrawer === '0' || urlDrawer === 'false') {
      setDrawerOpen(false);
    }

    const urlFocus = params.get('focus');
    const urlWelcome = params.get('welcome');

    if (
      urlWelcome === '1' ||
      (!loadWelcomeDismissed(local) && urlWelcome !== '0' && !urlFocus && !urlTab)
    ) {
      setWelcomeModalOpen(true);
    }

    setSfxEnabled(loadSavedSfxEnabled(local));
    chatStoreRef.current = new ChatStore(local);
    taskStoreRef.current = new TaskStore(local);

    const repo = new LocalStorageRepository(local, savedLoc);
    repoRef.current = repo;
    const loadedOffices = repo.listOffices();
    setOffices(loadedOffices);
    const firstOffice = loadedOffices[0];
    if (firstOffice) {
      setActiveOfficeId(firstOffice.id);
      const focusId = urlFocus ?? firstOffice.agents[0]?.id ?? null;
      setSelectedAgentId(focusId);
      setTasks(taskStoreRef.current.listTasks(firstOffice, savedLoc));
      if (focusId) {
        setChatMessages(chatStoreRef.current.listMessages(firstOffice.id, focusId));
      }
      if (isBuiltinTemplateKey(firstOffice.templateKey)) {
        setMissionPrompt(getExamplePrompt(firstOffice.templateKey, savedLoc));
      }
    }
    if (urlFocus) {
      requestAnimationFrame(() => {
        viewport3DRef.current?.flyToAgent(urlFocus, true);
      });
      setTimeout(() => {
        viewport3DRef.current?.flyToAgent(urlFocus, true);
      }, 250);
    }
    setRunsHistory(repo.listRuns());

    const keyStore = new ApiKeyStore(session, local);
    keyStoreRef.current = keyStore;
    const loadedKeys = keyStore.loadKeys();
    setKeys(loadedKeys.keys);
    setRememberKeys(loadedKeys.remembered);

    fetch('/api/providers/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: ProviderEnvStatus | null) => {
        if (data) setEnvStatus(data);
      })
      .catch(() => {});
  }, []);

  // Subscribe to orchestrator updates + auto-focus active agent
  useEffect(() => {
    const orch = orchestratorRef.current!;
    const unsubRun = orch.onRunChange((nextRun) => {
      setRun(nextRun);
      if (nextRun) {
        const linkedTaskId = activeTaskIdRef.current;
        if (linkedTaskId && taskStoreRef.current) {
          if (nextRun.status === 'running') {
            setTasks(taskStoreRef.current.moveTask(nextRun.officeId, linkedTaskId, 'in_progress', nextRun.id));
          } else if (nextRun.status === 'waiting_approval') {
            setTasks(taskStoreRef.current.moveTask(nextRun.officeId, linkedTaskId, 'review', nextRun.id));
          } else if (nextRun.status === 'completed') {
            setTasks(taskStoreRef.current.moveTask(nextRun.officeId, linkedTaskId, 'done', nextRun.id));
            activeTaskIdRef.current = null;
          } else if (nextRun.status === 'cancelled' || nextRun.status === 'error') {
            activeTaskIdRef.current = null;
          }
        }
        if (
          nextRun.status === 'completed' ||
          nextRun.status === 'cancelled' ||
          nextRun.status === 'error'
        ) {
          const updated = repoRef.current?.saveRun(nextRun);
          if (updated) setRunsHistory(updated);
        }
      }
    });

    const unsubEvents = bus.subscribe((event) => {
      if (
        event.type === 'agent_working' ||
        event.type === 'agent_waiting_approval' ||
        event.type === 'agent_error'
      ) {
        setSelectedAgentId(event.agentId);
        setActiveTab('live');
        setDrawerOpen(true);
      }

      if (event.type === 'run_started') playSfx('start', sfxRef.current);
      else if (event.type === 'agent_handoff') playSfx('handoff', sfxRef.current);
      else if (event.type === 'agent_waiting_approval') playSfx('approval', sfxRef.current);
      else if (event.type === 'run_completed') playSfx('complete', sfxRef.current);
    });

    return () => {
      unsubRun();
      unsubEvents();
    };
  }, [bus]);

  // Escape returns 3D camera to panoramic overview
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' &&
        !keysModalOpen &&
        !historyModalOpen &&
        !hireModalOpen &&
        !kanbanModalOpen &&
        !analyticsModalOpen &&
        !welcomeModalOpen
      ) {
        viewport3DRef.current?.flyToPreset('overview');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [keysModalOpen, historyModalOpen, hireModalOpen, kanbanModalOpen, analyticsModalOpen, welcomeModalOpen]);

  const activeOffice = useMemo(
    () => offices.find((o) => o.id === activeOfficeId) ?? offices[0],
    [offices, activeOfficeId]
  );

  // Sync per-office Kanban tasks & per-agent 1-on-1 chat thread when selection changes
  useEffect(() => {
    if (!activeOffice || !taskStoreRef.current) return;
    setTasks(taskStoreRef.current.listTasks(activeOffice, locale));
  }, [activeOffice, locale]);

  useEffect(() => {
    chatAbortRef.current?.abort();
    chatAbortRef.current = null;
    setIsChatStreaming(false);
    if (!activeOffice || !selectedAgentId || !chatStoreRef.current) {
      setChatMessages([]);
      return;
    }
    setChatMessages(chatStoreRef.current.listMessages(activeOffice.id, selectedAgentId));
  }, [activeOffice, selectedAgentId]);

  const hasAnyKeyOrEnv =
    Boolean(keys.google || keys.openai || keys.anthropic) ||
    envStatus.google ||
    envStatus.openai ||
    envStatus.anthropic;

  const handleSceneChange = (nextScene: SceneId) => {
    setScene(nextScene);
    document.documentElement.dataset.scene = nextScene;
    saveScene(getSafeBrowserStorage('local'), nextScene);
  };

  const handleThemeChange = (nextTheme: ThemeMode) => {
    setTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;
    saveTheme(getSafeBrowserStorage('local'), nextTheme);
  };

  const handleLocaleChange = (nextLocale: Locale) => {
    if (nextLocale === locale) return;
    setLocale(nextLocale);
    document.documentElement.lang = nextLocale;
    saveLocale(getSafeBrowserStorage('local'), nextLocale);

    const prevSeeded = createSeededOffices(locale);
    const nextSeeded = createSeededOffices(nextLocale);
    const nextMap = new Map(nextSeeded.map((o) => [o.id, o]));
    const prevMap = new Map(prevSeeded.map((o) => [o.id, o]));

    const updatedOffices = offices.map((office) => {
      const targetSeed = nextMap.get(office.id);
      const oldSeed = prevMap.get(office.id);
      if (!targetSeed || !oldSeed) return office;

      const localizedAgents = office.agents.map((agent) => {
        const oldAgent = oldSeed.agents.find((a) => a.id === agent.id);
        const newAgent = targetSeed.agents.find((a) => a.id === agent.id);
        if (!oldAgent || !newAgent) return agent;
        return {
          ...agent,
          name: agent.name === oldAgent.name ? newAgent.name : agent.name,
          role: agent.role === oldAgent.role ? newAgent.role : agent.role,
          systemPrompt:
            agent.systemPrompt === oldAgent.systemPrompt
              ? newAgent.systemPrompt
              : agent.systemPrompt,
        };
      });

      return {
        ...office,
        name: office.name === oldSeed.name ? targetSeed.name : office.name,
        description:
          office.description === oldSeed.description ? targetSeed.description : office.description,
        agents: localizedAgents,
      };
    });

    setOffices(updatedOffices);
    repoRef.current?.replaceOffices(updatedOffices);

    if (activeOffice && isBuiltinTemplateKey(activeOffice.templateKey)) {
      const prevEx = getExamplePrompt(activeOffice.templateKey, locale);
      if (missionPrompt.trim() === prevEx.trim()) {
        setMissionPrompt(getExamplePrompt(activeOffice.templateKey, nextLocale));
      }
    }
  };

  const handleSelectOffice = (officeId: string) => {
    orchestratorRef.current?.clearRun();
    setActiveOfficeId(officeId);
    const target = offices.find((o) => o.id === officeId);
    if (target) {
      setSelectedAgentId(target.agents[0]?.id ?? null);
      if (isBuiltinTemplateKey(target.templateKey)) {
        setMissionPrompt(getExamplePrompt(target.templateKey, locale));
      } else {
        setMissionPrompt('');
      }
    }
  };

  const persistOffice = (updated: OfficeConfig) => {
    const withTime = { ...updated, updatedAt: new Date().toISOString() };
    const next = repoRef.current
      ? repoRef.current.saveOffice(withTime)
      : offices.map((o) => (o.id === withTime.id ? withTime : o));
    setOffices(next);
  };

  const handleCreateOffice = () => {
    orchestratorRef.current?.clearRun();
    const now = new Date().toISOString();
    const id = `office-custom-${Date.now()}`;
    const firstAgent = createNewAgentConfig(0, 0, locale);
    const created: OfficeConfig = {
      id,
      name: `${t(locale, 'office.defaultNewName')} ${offices.length + 1}`.slice(0, 80),
      description:
        locale === 'es'
          ? 'Oficina personalizada con tus propios agentes.'
          : 'Custom office tailored to your own workflow.',
      templateKey: 'custom',
      defaultProvider: 'google',
      defaultModel: PROVIDER_CATALOG.google.defaultModel,
      agents: [firstAgent],
      createdAt: now,
      updatedAt: now,
    };
    const next = repoRef.current ? repoRef.current.saveOffice(created) : [...offices, created];
    setOffices(next);
    setActiveOfficeId(created.id);
    setSelectedAgentId(firstAgent.id);
    setActiveTab('config');
    setDrawerOpen(true);
  };

  const handleDuplicateOffice = () => {
    if (!activeOffice) return;
    orchestratorRef.current?.clearRun();
    const now = new Date().toISOString();
    const baseName = activeOffice.name.slice(0, 72).trim();
    const copy: OfficeConfig = {
      ...structuredClone(activeOffice),
      id: `office-copy-${Date.now()}`,
      name: `${baseName} (Copy)`,
      templateKey: 'custom',
      createdAt: now,
      updatedAt: now,
    };
    const next = repoRef.current ? repoRef.current.saveOffice(copy) : [...offices, copy];
    setOffices(next);
    setActiveOfficeId(copy.id);
    setSelectedAgentId(copy.agents[0]?.id ?? null);
  };

  const handleDeleteOffice = () => {
    if (!activeOffice || offices.length <= 1) return;
    orchestratorRef.current?.clearRun();
    const next = repoRef.current
      ? repoRef.current.deleteOffice(activeOffice.id)
      : offices.filter((o) => o.id !== activeOffice.id);
    setOffices(next);
    if (next[0]) {
      setActiveOfficeId(next[0].id);
      setSelectedAgentId(next[0].agents[0]?.id ?? null);
    }
  };

  const handleResetTemplates = () => {
    orchestratorRef.current?.clearRun();
    const next = repoRef.current
      ? repoRef.current.resetTemplates(locale)
      : createSeededOffices(locale);
    setOffices(next);
    setActiveOfficeId(next[0].id);
    setSelectedAgentId(next[0].agents[0]?.id ?? null);
  };

  const handleExportJson = () => {
    const json = exportOfficesJson(offices);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pixelops-offices-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast({ kind: 'success', message: t(locale, 'office.exportSuccess') });
  };

  const handleImportJsonFile = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseImportedOfficesJson(text);
      if (!parsed.ok) {
        showToast({ kind: 'error', message: `${t(locale, 'office.importError')} (${parsed.error})` });
        return;
      }
      orchestratorRef.current?.clearRun();
      const next = repoRef.current ? repoRef.current.replaceOffices(parsed.offices) : parsed.offices;
      setOffices(next);
      setActiveOfficeId(next[0].id);
      setSelectedAgentId(next[0].agents[0]?.id ?? null);
      showToast({ kind: 'success', message: t(locale, 'office.importSuccess') });
    } catch {
      showToast({ kind: 'error', message: t(locale, 'office.importError') });
    }
  };

  const launchWorkflowWithPrompt = async (promptToRun: string, linkedTaskId: string | null = null) => {
    if (!activeOffice || !promptToRun.trim()) return;

    if (mode === 'real') {
      const missingProviders = new Set<ProviderId>();
      for (const agent of activeOffice.agents) {
        const { provider } = resolveAgentModel(activeOffice, agent);
        if (!keys[provider]?.trim() && !envStatus[provider]) {
          missingProviders.add(provider);
        }
      }
      if (missingProviders.size > 0) {
        showToast({
          kind: 'error',
          message: t(locale, 'keys.missingForReal'),
          action: {
            label: t(locale, 'keys.openSettings'),
            onClick: () => setKeysModalOpen(true),
          },
        });
        return;
      }
    }

    activeTaskIdRef.current = linkedTaskId;
    const runner =
      mode === 'demo'
        ? new DemoAgentRunner({ chunkDelayMs: 30, chunkSize: 12 })
        : new ApiAgentRunner((provider) => keysRef.current[provider]);

    setActiveTab('live');
    setDrawerOpen(true);
    try {
      await orchestratorRef.current?.start(activeOffice, promptToRun, runner, mode, locale);
    } catch (err) {
      activeTaskIdRef.current = null;
      showToast({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Unable to start workflow.',
      });
    }
  };

  const handleLaunch = async () => {
    await launchWorkflowWithPrompt(missionPrompt, null);
  };

  const handleToggleSfx = () => {
    const next = !sfxEnabled;
    setSfxEnabled(next);
    saveSfxEnabled(getSafeBrowserStorage('local'), next);
    if (next) playSfx('chat', true);
  };

  const handleSendChatMessage = async (text: string) => {
    if (!activeOffice || !selectedAgentId || isChatStreaming) return;
    const agent = activeOffice.agents.find((a) => a.id === selectedAgentId);
    if (!agent) return;

    if (mode === 'real') {
      const { provider } = resolveAgentModel(activeOffice, agent);
      if (!keys[provider]?.trim() && !envStatus[provider]) {
        showToast({
          kind: 'error',
          message: t(locale, 'keys.missingForReal'),
          action: {
            label: t(locale, 'keys.openSettings'),
            onClick: () => setKeysModalOpen(true),
          },
        });
        return;
      }
    }

    const now = new Date().toISOString();
    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: now,
      mode,
    };
    const assistantId = `msg-a-${Date.now() + 1}`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: now,
      mode,
    };

    const threadWithUser = [...chatMessages, userMsg];
    setChatMessages([...threadWithUser, assistantPlaceholder]);
    setIsChatStreaming(true);

    const ctrl = new AbortController();
    chatAbortRef.current = ctrl;
    bus.emit({ type: 'agent_chat_reply', agentId: agent.id, phase: 'start' });

    const latestOutput = run?.steps.find((s) => s.agentId === agent.id)?.output;
    let accumulated = '';

    try {
      const input = {
        office: activeOffice,
        agent,
        messages: threadWithUser,
        latestOutput,
        locale,
        mode,
        getApiKey: (provider: ProviderId) => keysRef.current[provider],
        signal: ctrl.signal,
      };
      const onChunk = (delta: string) => {
        accumulated += delta;
        setChatMessages((prev) =>
          prev.map((m) => (m.id === assistantId ? { ...m, content: accumulated } : m))
        );
      };

      const res =
        mode === 'demo'
          ? await runDemoAgentChat(input, onChunk)
          : await runApiAgentChat(input, onChunk);

      const finalMessages: ChatMessage[] = [
        ...threadWithUser,
        {
          id: assistantId,
          role: 'assistant',
          content: res.text || accumulated,
          createdAt: new Date().toISOString(),
          mode,
          usage: res.usage,
        },
      ];
      const saved =
        chatStoreRef.current?.saveThread(activeOffice.id, agent.id, finalMessages) ?? finalMessages;
      setChatMessages(saved);
      playSfx('chat', sfxRef.current);
      bus.emit({ type: 'agent_chat_reply', agentId: agent.id, phase: 'done' });
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        const partial = accumulated.trim()
          ? [...threadWithUser, { ...assistantPlaceholder, content: accumulated }]
          : threadWithUser;
        const saved =
          chatStoreRef.current?.saveThread(activeOffice.id, agent.id, partial) ?? partial;
        setChatMessages(saved);
      } else {
        setChatMessages(threadWithUser);
        showToast({
          kind: 'error',
          message: err instanceof Error ? err.message : 'Unable to reach agent chat.',
        });
      }
    } finally {
      chatAbortRef.current = null;
      setIsChatStreaming(false);
    }
  };

  const handleStopChat = () => {
    chatAbortRef.current?.abort();
  };

  const handleClearChat = () => {
    if (!activeOffice || !selectedAgentId) return;
    chatStoreRef.current?.clearThread(activeOffice.id, selectedAgentId);
    setChatMessages([]);
  };

  const handleLaunchPromptFromChat = (promptText: string) => {
    if (isBusy) {
      showToast({
        kind: 'info',
        message:
          locale === 'es'
            ? 'Detené el flujo actual antes de lanzar una nueva misión.'
            : 'Stop the current workflow before launching a new mission.',
      });
      return;
    }
    setMissionPrompt(promptText);
    setMobileTab('live');
    void launchWorkflowWithPrompt(promptText, null);
  };

  const handleCreateTask = (input: {
    title: string;
    prompt: string;
    priority: TaskPriority;
    assigneeAgentId?: string;
  }) => {
    if (!activeOffice || !taskStoreRef.current) return;
    const now = new Date().toISOString();
    const next = taskStoreRef.current.saveTask({
      id: `task-${Date.now()}`,
      officeId: activeOffice.id,
      title: input.title,
      prompt: input.prompt,
      column: 'backlog',
      priority: input.priority,
      assigneeAgentId: input.assigneeAgentId,
      createdAt: now,
      updatedAt: now,
    });
    setTasks(next);
  };

  const handleMoveTask = (taskId: string, column: KanbanColumnId) => {
    if (!activeOffice || !taskStoreRef.current) return;
    setTasks(taskStoreRef.current.moveTask(activeOffice.id, taskId, column));
  };

  const handleDeleteTask = (taskId: string) => {
    if (!activeOffice || !taskStoreRef.current) return;
    setTasks(taskStoreRef.current.deleteTask(activeOffice.id, taskId));
  };

  const handleLaunchTaskFromKanban = (task: KanbanTask) => {
    if (isBusy) return;
    setKanbanModalOpen(false);
    setMissionPrompt(task.prompt);
    setMobileTab('live');
    if (taskStoreRef.current && activeOffice) {
      setTasks(taskStoreRef.current.moveTask(activeOffice.id, task.id, 'in_progress'));
    }
    void launchWorkflowWithPrompt(task.prompt, task.id);
  };

  const handleHireAgent = (agent: AgentConfig) => {
    if (!activeOffice || activeOffice.agents.length >= 6) return;
    persistOffice({
      ...activeOffice,
      agents: [...activeOffice.agents, agent],
    });
    setSelectedAgentId(agent.id);
    setActiveTab('config');
    setDrawerOpen(true);
  };

  const handleUpdateAgent = (updatedAgent: AgentConfig) => {
    if (!activeOffice) return;
    persistOffice({
      ...activeOffice,
      agents: activeOffice.agents.map((a) => (a.id === updatedAgent.id ? updatedAgent : a)),
    });
    showToast({
      kind: 'success',
      message: locale === 'es' ? 'Agente actualizado.' : 'Agent updated.',
    });
  };

  const handleMoveAgent = (agentId: string, direction: 'up' | 'down') => {
    if (!activeOffice) return;
    const sorted = [...activeOffice.agents].sort((a, b) => a.order - b.order);
    const idx = sorted.findIndex((a) => a.id === agentId);
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;
    [sorted[idx], sorted[swapIdx]] = [sorted[swapIdx], sorted[idx]];
    const reindexed = sorted.map((a, order) => ({ ...a, order }));
    persistOffice({ ...activeOffice, agents: reindexed });
  };

  const handleRemoveAgent = (agentId: string) => {
    if (!activeOffice || activeOffice.agents.length <= 1) return;
    const remaining = activeOffice.agents
      .filter((a) => a.id !== agentId)
      .sort((a, b) => a.order - b.order)
      .map((a, order) => ({ ...a, order }));
    persistOffice({ ...activeOffice, agents: remaining });
    setSelectedAgentId(remaining[0]?.id ?? null);
  };

  const handleUpdateOfficeDefaults = (provider: ProviderId, model: string) => {
    if (!activeOffice) return;
    persistOffice({ ...activeOffice, defaultProvider: provider, defaultModel: model });
  };

  const handleSaveKeys = (nextKeys: ProviderKeyMap, remember: boolean) => {
    const cleaned = keyStoreRef.current?.saveKeys(nextKeys, remember) ?? nextKeys;
    setKeys(cleaned);
    setRememberKeys(remember);
  };

  const handleClearKeys = () => {
    keyStoreRef.current?.clearKeys();
    setKeys({});
    setRememberKeys(false);
  };

  const handleMobileTabChange = (tab: MobileTab) => {
    setMobileTab(tab);
    if (tab !== 'office') {
      setActiveTab(tab);
    }
  };

  const handleFocusAgent = (agentId: string) => {
    setSelectedAgentId(agentId);
    setDrawerOpen(true);
    viewport3DRef.current?.flyToAgent(agentId);
  };

  const handleOpenHireModal = (slot?: DeskSlot) => {
    if (!activeOffice) return;
    const used = new Set(activeOffice.agents.map((a) => a.deskSlot));
    const free = slot ?? ([0, 1, 2, 3, 4, 5] as DeskSlot[]).find((s) => !used.has(s));
    if (free !== undefined) {
      setHireModalDesk(free);
      setHireModalOpen(true);
    }
  };

  if (!activeOffice) return null;

  const sortedAgents = [...activeOffice.agents].sort((a, b) => a.order - b.order);
  const isBusy = run?.status === 'running' || run?.status === 'waiting_approval';
  const hasDeliverables = Boolean(run?.steps.some((s) => s.output.trim().length > 0));
  const openTasksCount = tasks.filter((item) => item.column !== 'done').length;
  const totalChatMessages = chatStoreRef.current?.countMessagesForOffice(activeOffice.id) ?? chatMessages.length;
  const canHire = activeOffice.agents.length < 6;
  const hasExamplePrompt = isBuiltinTemplateKey(activeOffice.templateKey);

  const getStepStatusForAgent = (agentId: string) => {
    if (!run || run.status === 'cancelled') return 'idle' as const;
    const step = run.steps.find((s) => s.agentId === agentId);
    if (!step) return 'idle' as const;
    if (step.status === 'running') return 'working' as const;
    if (step.status === 'waiting_approval') return 'waiting_approval' as const;
    if (step.status === 'approved') return 'completed' as const;
    if (step.status === 'error') return 'error' as const;
    return 'idle' as const;
  };

  return (
    <div
      data-theme={theme}
      data-scene={scene}
      className="flex h-dvh w-full flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      <TopBar
        locale={locale}
        theme={theme}
        offices={offices}
        activeOfficeId={activeOffice.id}
        mode={mode}
        hasAnyKeyOrEnv={hasAnyKeyOrEnv}
        openTasksCount={openTasksCount}
        sfxEnabled={sfxEnabled}
        onThemeChange={handleThemeChange}
        onSelectOffice={handleSelectOffice}
        onCreateOffice={handleCreateOffice}
        onDuplicateOffice={handleDuplicateOffice}
        onDeleteOffice={handleDeleteOffice}
        onResetTemplates={handleResetTemplates}
        onExportJson={handleExportJson}
        onImportJsonFile={handleImportJsonFile}
        onModeChange={setMode}
        onLocaleChange={handleLocaleChange}
        onOpenApiKeys={() => setKeysModalOpen(true)}
        onOpenHistory={() => setHistoryModalOpen(true)}
        onOpenKanban={() => setKanbanModalOpen(true)}
        onOpenAnalytics={() => setAnalyticsModalOpen(true)}
        onToggleSfx={handleToggleSfx}
        onOpenGuide={() => setWelcomeModalOpen(true)}
      />

      {/* Floating Toast Notification */}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-40 mx-auto max-w-xl px-4">
          <div
            className={`pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-xl backdrop-blur-xl ${
              toast.kind === 'error'
                ? 'border-rose-500/40 bg-rose-950/90 text-rose-100'
                : toast.kind === 'success'
                  ? 'border-emerald-500/40 bg-emerald-950/90 text-emerald-100'
                  : 'border-sky-500/40 bg-slate-900/90 text-sky-100'
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.kind === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span>{toast.message}</span>
            </div>
            <div className="flex items-center gap-2">
              {toast.action && (
                <button
                  type="button"
                  onClick={() => {
                    toast.action?.onClick();
                    setToast(null);
                  }}
                  className="app-btn-primary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>{toast.action.label}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setToast(null)}
                className="rounded-md p-1 hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Full-Viewport 3D Command Workspace */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        {/* 100% Full-Screen Interactive WebGL 3D Office */}
        <div
          className={`h-full w-full ${
            mobileTab === 'office' ? 'block' : 'hidden lg:block'
          }`}
        >
          <OfficeViewport3D
            ref={viewport3DRef}
            office={activeOffice}
            scene={scene}
            theme={theme}
            locale={locale}
            bus={bus}
            run={run}
            selectedAgentId={selectedAgentId}
            missionPrompt={missionPrompt}
            rightInset={drawerOpen ? 430 : 0}
            onSceneChange={handleSceneChange}
            onSelectAgent={(id) => {
              setSelectedAgentId(id);
              setDrawerOpen(true);
            }}
            onSelectEmptyDesk={(slot) => handleOpenHireModal(slot)}
          />
        </div>

        {/* Desktop Floating Drawer Toggle Pill (when inspector is collapsed) */}
        {!drawerOpen && (
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="app-card absolute right-4 top-16 z-20 hidden items-center gap-2 rounded-[12px] px-3.5 py-2 text-xs font-semibold shadow-xl lg:inline-flex"
            style={{ color: 'var(--text)' }}
          >
            <PanelRightOpen className="h-4 w-4" style={{ color: 'var(--accent)' }} />
            <span>{locale === 'es' ? 'Abrir panel' : 'Open panel'}</span>
          </button>
        )}

        {/* Desktop Floating Glass Inspector Drawer (Slides cleanly over right side of 3D world) */}
        <aside
          aria-hidden={!drawerOpen}
          className={`absolute bottom-4 right-4 top-16 z-20 hidden w-[410px] flex-col transition-all duration-200 xl:w-[445px] lg:flex ${
            drawerOpen
              ? 'visible translate-x-0 opacity-100'
              : 'pointer-events-none invisible translate-x-[115%] opacity-0'
          }`}
        >
          <div className="relative flex h-full min-h-0 flex-col">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              title={locale === 'es' ? 'Ocultar panel para ver 3D completo' : 'Hide panel'}
              className="app-btn-secondary absolute -left-10 top-2.5 z-30 inline-flex h-8 w-8 items-center justify-center rounded-[10px] shadow-lg backdrop-blur-xl"
            >
              <PanelRightClose className="h-4 w-4" />
            </button>

            <InspectorPanel
              office={activeOffice}
              locale={locale}
              run={run}
              selectedAgentId={selectedAgentId}
              activeTab={activeTab}
              mode={mode}
              chatMessages={chatMessages}
              isChatStreaming={isChatStreaming}
              onTabChange={(tab) => {
                setActiveTab(tab);
                setMobileTab(tab);
              }}
              onApprove={() => {
                void orchestratorRef.current?.approve();
              }}
              onRequestRevision={(fb) => {
                void orchestratorRef.current?.requestRevision(fb);
              }}
              onRetryStep={() => {
                void orchestratorRef.current?.retryCurrentStep();
              }}
              canRetryStep={orchestratorRef.current?.canRetryCurrentStep() ?? false}
              onUpdateAgent={handleUpdateAgent}
              onMoveAgent={handleMoveAgent}
              onRemoveAgent={handleRemoveAgent}
              onUpdateOfficeDefaults={handleUpdateOfficeDefaults}
              onSendChatMessage={(txt) => void handleSendChatMessage(txt)}
              onStopChat={handleStopChat}
              onClearChat={handleClearChat}
              onLaunchPromptFromChat={handleLaunchPromptFromChat}
            />
          </div>
        </aside>

        {/* Floating Bottom Command Bar + macOS Agent Dock (David Chavarin style!) */}
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-[66px] z-20 flex flex-col items-center gap-2 px-2 lg:bottom-4 lg:items-start lg:px-5 ${
            mobileTab === 'office' ? 'flex' : 'hidden lg:flex'
          } ${drawerOpen ? 'lg:pr-[440px] xl:pr-[480px]' : ''}`}
        >
          {/* Floating Mission Composer Pill */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!isBusy) void handleLaunch();
            }}
            className="app-card pointer-events-auto flex w-full max-w-[780px] flex-col gap-2 rounded-[16px] px-3.5 py-2.5 shadow-2xl sm:flex-row sm:items-center"
          >
            <input
              type="text"
              value={missionPrompt}
              onChange={(e) => setMissionPrompt(e.target.value)}
              placeholder={t(locale, 'canvas.missionPlaceholder')}
              disabled={isBusy}
              className="min-w-0 flex-1 truncate bg-transparent px-1 py-1 text-[13px] outline-none placeholder:text-[var(--muted)] focus:text-clip disabled:opacity-60 sm:text-sm"
              style={{ color: 'var(--text)' }}
            />
            <div className="flex shrink-0 items-center justify-end gap-2">
              {hasExamplePrompt && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    if (isBuiltinTemplateKey(activeOffice.templateKey)) {
                      setMissionPrompt(getExamplePrompt(activeOffice.templateKey, locale));
                    }
                  }}
                  className="app-btn-secondary rounded-[10px] px-3 py-1.5 text-xs font-medium disabled:opacity-50"
                >
                  {t(locale, 'canvas.useExample')}
                </button>
              )}

              {isBusy ? (
                <button
                  type="button"
                  onClick={() => orchestratorRef.current?.cancel()}
                  className="inline-flex items-center gap-1.5 rounded-[10px] px-4 py-1.5 text-xs font-semibold text-white"
                  style={{ backgroundColor: 'var(--ios-red)' }}
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>{t(locale, 'canvas.cancel')}</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!missionPrompt.trim()}
                  className="app-btn-primary inline-flex items-center gap-1.5 rounded-[10px] px-4 py-1.5 text-xs font-semibold disabled:opacity-50"
                >
                  <Play className="h-3 w-3 fill-current" />
                  <span>{t(locale, 'canvas.launch')}</span>
                </button>
              )}
            </div>
          </form>

          {/* macOS-Style Floating Agent Avatar Dock */}
          <div
            role="region"
            aria-label={locale === 'es' ? 'Barra de agentes' : 'Agent dock'}
            className="app-card pointer-events-auto flex max-w-full items-center gap-1 overflow-x-auto rounded-[18px] px-1.5 py-1.5 shadow-2xl sm:gap-1.5 sm:px-2.5 sm:py-2"
          >
            {sortedAgents.map((agent) => {
              const st = getStepStatusForAgent(agent.id);
              const selected = agent.id === selectedAgentId;
              const dotColor =
                st === 'working'
                  ? 'bg-sky-400 animate-pulse'
                  : st === 'waiting_approval'
                    ? 'bg-amber-400 animate-bounce'
                    : st === 'completed'
                      ? 'bg-emerald-400'
                      : st === 'error'
                        ? 'bg-rose-500'
                        : null;

              return (
                <button
                  key={agent.id}
                  type="button"
                  onClick={() => handleFocusAgent(agent.id)}
                  className="group relative flex shrink-0 items-center gap-1.5 rounded-[12px] border px-1.5 py-1.5 text-left transition-transform hover:-translate-y-0.5 active:scale-95 sm:gap-2 sm:px-2.5"
                  style={
                    selected
                      ? {
                          backgroundColor: 'var(--accent-soft)',
                          borderColor: 'var(--accent)',
                        }
                      : {
                          backgroundColor: 'var(--surface-2)',
                          borderColor: 'var(--border)',
                        }
                  }
                >
                  <span
                    className="relative h-6 w-6 shrink-0 overflow-hidden rounded-[7px] border sm:h-8 sm:w-8 sm:rounded-[9px]"
                    style={{
                      backgroundColor: AVATAR_DOCK_BG[agent.avatarId] ?? '#60a5fa',
                      borderColor: 'rgba(255,255,255,0.22)',
                    }}
                  >
                    <img
                      src={`/sprites/${agent.avatarId}-portrait.png`}
                      alt={agent.name}
                      className="h-full w-full object-contain object-bottom"
                    />
                    {dotColor && (
                      <span
                        className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full ring-2 ring-slate-950 ${dotColor}`}
                      />
                    )}
                  </span>
                  <div className="min-w-0 pr-0.5 sm:pr-1">
                    <div
                      className="truncate text-[11px] font-semibold leading-tight sm:text-xs"
                      style={{ color: 'var(--text)' }}
                    >
                      {agent.name}
                    </div>
                    <div
                      className="max-w-[54px] truncate text-[9.5px] leading-tight sm:max-w-[120px] sm:text-[10px]"
                      style={{ color: 'var(--muted)' }}
                    >
                      {agent.role}
                    </div>
                  </div>
                </button>
              );
            })}

            {canHire && (
              <button
                type="button"
                onClick={() => handleOpenHireModal()}
                aria-label={t(locale, 'topbar.hireAgent')}
                className="app-btn-secondary inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[12px] px-2 text-xs font-semibold sm:h-11 sm:px-3"
              >
                <Plus className="h-4 w-4" style={{ color: 'var(--accent)' }} />
                <span className="hidden sm:inline">{t(locale, 'topbar.hireShort')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Full-Height Inspector View (< lg when not on 'office' tab) */}
        <div
          className={`absolute inset-0 z-20 flex flex-col gap-3 overflow-y-auto px-3.5 pb-[76px] pt-3.5 lg:hidden ${
            mobileTab !== 'office' ? 'flex' : 'hidden'
          }`}
          style={{ backgroundColor: 'var(--bg)' }}
        >
          <div className="shrink-0">
            <PipelineStrip
              agents={activeOffice.agents}
              run={run}
              selectedAgentId={selectedAgentId}
              onSelectAgent={(id) => setSelectedAgentId(id)}
            />
          </div>
          <div className="min-h-0 flex-1">
            <InspectorPanel
              office={activeOffice}
              locale={locale}
              run={run}
              selectedAgentId={selectedAgentId}
              activeTab={activeTab}
              mode={mode}
              chatMessages={chatMessages}
              isChatStreaming={isChatStreaming}
              onTabChange={(tab) => {
                setActiveTab(tab);
                setMobileTab(tab);
              }}
              onApprove={() => {
                void orchestratorRef.current?.approve();
              }}
              onRequestRevision={(fb) => {
                void orchestratorRef.current?.requestRevision(fb);
              }}
              onRetryStep={() => {
                void orchestratorRef.current?.retryCurrentStep();
              }}
              canRetryStep={orchestratorRef.current?.canRetryCurrentStep() ?? false}
              onUpdateAgent={handleUpdateAgent}
              onMoveAgent={handleMoveAgent}
              onRemoveAgent={handleRemoveAgent}
              onUpdateOfficeDefaults={handleUpdateOfficeDefaults}
              onSendChatMessage={(txt) => void handleSendChatMessage(txt)}
              onStopChat={handleStopChat}
              onClearChat={handleClearChat}
              onLaunchPromptFromChat={handleLaunchPromptFromChat}
            />
          </div>
        </div>
      </main>

      {/* Mobile Native-Style Bottom Tab Navigation (< lg) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t backdrop-blur-2xl lg:hidden"
        style={{
          backgroundColor: 'var(--surface)',
          borderColor: 'var(--border)',
          paddingBottom: 'env(safe-area-inset-bottom)',
        }}
      >
        {(
          [
            {
              id: 'office' as const,
              label: t(locale, 'nav.office'),
              icon: Building2,
              dot: false,
            },
            {
              id: 'live' as const,
              label: t(locale, 'inspector.tabLive'),
              icon: Radio,
              dot: isBusy,
            },
            {
              id: 'chat' as const,
              label: t(locale, 'inspector.tabChat'),
              icon: MessageSquare,
              dot: isChatStreaming,
            },
            {
              id: 'deliverables' as const,
              label: t(locale, 'inspector.tabDeliverablesShort'),
              icon: FileText,
              dot: hasDeliverables,
            },
            {
              id: 'config' as const,
              label: t(locale, 'inspector.tabConfigShort'),
              icon: Settings,
              dot: false,
            },
          ] as const
        ).map((item) => {
          const active = mobileTab === item.id;
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleMobileTabChange(item.id)}
              className="relative flex flex-col items-center justify-center gap-1 px-1 py-2.5 text-[10.5px] font-medium"
              style={{
                color: active ? 'var(--accent)' : 'var(--muted)',
                fontWeight: active ? 600 : 500,
              }}
            >
              {active && (
                <span
                  className="absolute inset-x-2.5 top-0 h-[2.5px] rounded-b-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
              )}
              <span className="relative">
                <Icon className="h-[18px] w-[18px]" />
                {item.dot && (
                  <span
                    className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full"
                    style={{
                      backgroundColor:
                        item.id === 'live' && run?.status === 'waiting_approval'
                          ? 'var(--ios-orange)'
                          : 'var(--accent)',
                    }}
                  />
                )}
              </span>
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modals */}
      <WelcomeModal
        open={welcomeModalOpen}
        locale={locale}
        offices={offices}
        activeOfficeId={activeOffice.id}
        onSelectOffice={handleSelectOffice}
        onOpenApiKeys={() => setKeysModalOpen(true)}
        onClose={() => {
          setWelcomeModalOpen(false);
          saveWelcomeDismissed(getSafeBrowserStorage('local'), true);
        }}
      />

      <KanbanModal
        open={kanbanModalOpen}
        locale={locale}
        office={activeOffice}
        tasks={tasks}
        isRunBusy={isBusy}
        onClose={() => setKanbanModalOpen(false)}
        onCreateTask={handleCreateTask}
        onMoveTask={handleMoveTask}
        onDeleteTask={handleDeleteTask}
        onLaunchTask={handleLaunchTaskFromKanban}
      />

      <AnalyticsModal
        open={analyticsModalOpen}
        locale={locale}
        office={activeOffice}
        runs={runsHistory}
        activeRun={run}
        tasks={tasks}
        totalChatMessages={totalChatMessages}
        onClose={() => setAnalyticsModalOpen(false)}
        onSelectRun={(historical) => {
          orchestratorRef.current?.loadHistoricalRun(historical);
          setActiveTab('deliverables');
          setMobileTab('deliverables');
          setDrawerOpen(true);
        }}
      />
      <ApiKeysModal
        open={keysModalOpen}
        locale={locale}
        initialKeys={keys}
        initialRemember={rememberKeys}
        envStatus={envStatus}
        onClose={() => setKeysModalOpen(false)}
        onSave={handleSaveKeys}
        onClearAll={handleClearKeys}
      />

      <HireAgentModal
        open={hireModalOpen}
        locale={locale}
        office={activeOffice}
        initialDeskSlot={hireModalDesk}
        onClose={() => setHireModalOpen(false)}
        onHire={handleHireAgent}
      />

      <HistoryModal
        open={historyModalOpen}
        locale={locale}
        runs={runsHistory}
        onClose={() => setHistoryModalOpen(false)}
        onSelectRun={(historical) => {
          orchestratorRef.current?.loadHistoricalRun(historical);
          setActiveTab('deliverables');
          setMobileTab('deliverables');
          setDrawerOpen(true);
        }}
        onDeleteRun={(runId) => {
          const next = repoRef.current?.deleteRun(runId);
          if (next) setRunsHistory(next);
        }}
      />
    </div>
  );
}
