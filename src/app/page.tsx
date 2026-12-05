'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Building2, CheckCircle2, FileText, KeyRound, Radio, Settings, X } from 'lucide-react';
import type {
  AgentConfig,
  DeskSlot,
  Locale,
  OfficeConfig,
  ProviderEnvStatus,
  ProviderId,
  ProviderKeyMap,
  RunMode,
  SceneId,
  ThemeMode,
  WorkflowRun,
} from '@/lib/types';
import { t } from '@/lib/i18n';
import { PROVIDER_CATALOG, resolveAgentModel } from '@/lib/providers';
import { createNewAgentConfig, createSeededOffices, getExamplePrompt } from '@/lib/templates';
import {
  ApiKeyStore,
  LocalStorageRepository,
  exportOfficesJson,
  getSafeBrowserStorage,
  loadSavedLocale,
  loadSavedScene,
  loadSavedTheme,
  parseImportedOfficesJson,
  saveLocale,
  saveScene,
  saveTheme,
} from '@/lib/storage';
import { EventBus, WorkflowOrchestrator } from '@/lib/orchestrator';
import { DemoAgentRunner } from '@/lib/runner';
import { ApiAgentRunner } from '@/lib/api-runner';
import { TopBar } from '@/components/TopBar';
import { OfficeCanvas } from '@/components/OfficeCanvas';
import { PipelineStrip } from '@/components/PipelineStrip';
import { InspectorPanel, type InspectorTab } from '@/components/InspectorPanel';
import { ApiKeysModal } from '@/components/ApiKeysModal';
import { HireAgentModal } from '@/components/HireAgentModal';
import { HistoryModal } from '@/components/HistoryModal';

interface ToastNotice {
  kind: 'info' | 'error' | 'success';
  message: string;
  action?: { label: string; onClick: () => void };
}

type MobileTab = 'office' | InspectorTab;

export default function HomePage() {
  const [locale, setLocale] = useState<Locale>('es');
  const [scene, setScene] = useState<SceneId>('tower');
  const [theme, setTheme] = useState<ThemeMode>('dark');
  const [offices, setOffices] = useState<OfficeConfig[]>(() => createSeededOffices('es'));
  const [activeOfficeId, setActiveOfficeId] = useState<string>('office-dev-squad');
  const [mode, setMode] = useState<RunMode>('demo');
  const [missionPrompt, setMissionPrompt] = useState<string>(() =>
    getExamplePrompt('dev-squad', 'es')
  );
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>('dev-architect');
  const [activeTab, setActiveTab] = useState<InspectorTab>('live');
  const [mobileTab, setMobileTab] = useState<MobileTab>('office');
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
  const [hireModalDesk, setHireModalDesk] = useState<DeskSlot | null>(null);
  const [hireModalOpen, setHireModalOpen] = useState(false);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const bus = useMemo(() => new EventBus(), []);
  const orchestratorRef = useRef<WorkflowOrchestrator | null>(null);
  const repoRef = useRef<LocalStorageRepository | null>(null);
  const keyStoreRef = useRef<ApiKeyStore | null>(null);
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
    if (urlTab === 'live' || urlTab === 'deliverables' || urlTab === 'config') {
      setActiveTab(urlTab);
      setMobileTab(urlTab);
    } else if (urlTab === 'office') {
      setMobileTab('office');
    }

    const repo = new LocalStorageRepository(local, savedLoc);
    repoRef.current = repo;
    const loadedOffices = repo.listOffices();
    setOffices(loadedOffices);
    const firstOffice = loadedOffices[0];
    if (firstOffice) {
      setActiveOfficeId(firstOffice.id);
      setSelectedAgentId(firstOffice.agents[0]?.id ?? null);
      if (firstOffice.templateKey === 'dev-squad' || firstOffice.templateKey === 'research-studio') {
        setMissionPrompt(getExamplePrompt(firstOffice.templateKey, savedLoc));
      }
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
      .catch(() => {
        // Ignore status check error
      });
  }, []);

  // Subscribe to orchestrator updates + auto-focus active agent
  useEffect(() => {
    const orch = orchestratorRef.current!;
    const unsubRun = orch.onRunChange((nextRun) => {
      setRun(nextRun);
      if (
        nextRun &&
        (nextRun.status === 'completed' ||
          nextRun.status === 'cancelled' ||
          nextRun.status === 'error')
      ) {
        const updated = repoRef.current?.saveRun(nextRun);
        if (updated) setRunsHistory(updated);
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
      }
    });

    return () => {
      unsubRun();
      unsubEvents();
    };
  }, [bus]);

  const activeOffice = useMemo(
    () => offices.find((o) => o.id === activeOfficeId) ?? offices[0],
    [offices, activeOfficeId]
  );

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

    // Localize built-in templates if their names match the previous seeded names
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

    if (
      activeOffice &&
      (activeOffice.templateKey === 'dev-squad' || activeOffice.templateKey === 'research-studio')
    ) {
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
      if (target.templateKey === 'dev-squad' || target.templateKey === 'research-studio') {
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

  const handleLaunch = async () => {
    if (!activeOffice || !missionPrompt.trim()) return;

    if (mode === 'real') {
      // Check every agent's resolved provider has either a BYOK key or server env key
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

    const runner =
      mode === 'demo'
        ? new DemoAgentRunner({ chunkDelayMs: 36, chunkSize: 7 })
        : new ApiAgentRunner((provider) => keysRef.current[provider]);

    setActiveTab('live');
    try {
      await orchestratorRef.current?.start(activeOffice, missionPrompt, runner, mode, locale);
    } catch (err) {
      showToast({
        kind: 'error',
        message: err instanceof Error ? err.message : 'Unable to start workflow.',
      });
    }
  };

  const handleHireAgent = (agent: AgentConfig) => {
    if (!activeOffice || activeOffice.agents.length >= 6) return;
    persistOffice({
      ...activeOffice,
      agents: [...activeOffice.agents, agent],
    });
    setSelectedAgentId(agent.id);
    setActiveTab('config');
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

  const isRunActiveOrWaiting =
    run?.status === 'running' || run?.status === 'waiting_approval';
  const hasDeliverables = Boolean(run?.steps.some((s) => s.output.trim().length > 0));

  if (!activeOffice) return null;

  return (
    <div
      data-theme={theme}
      data-scene={scene}
      className="flex min-h-dvh w-full flex-col overflow-x-hidden lg:h-dvh lg:overflow-hidden"
      style={{ backgroundColor: 'var(--bg)', color: 'var(--text)' }}
    >
      <TopBar
        locale={locale}
        theme={theme}
        offices={offices}
        activeOfficeId={activeOffice.id}
        mode={mode}
        hasAnyKeyOrEnv={hasAnyKeyOrEnv}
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
      />

      {/* Toast Notification Banner */}
      {toast && (
        <div className="mx-auto mt-3 w-full max-w-[1780px] px-4 sm:px-7">
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-sm ${
              toast.kind === 'error'
                ? 'border-rose-500/35 bg-rose-500/10 text-rose-500'
                : toast.kind === 'success'
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-500'
                  : 'border-sky-500/35 bg-sky-500/10 text-sky-500'
            }`}
          >
            <div className="flex items-center gap-2">
              {toast.kind === 'error' ? (
                <AlertCircle className="h-4 w-4 shrink-0" />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span style={{ color: 'var(--text)' }}>{toast.message}</span>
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
                className="rounded-md p-1 transition hover:bg-black/10"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Responsive Split Workspace */}
      <main className="mx-auto grid w-full max-w-[1780px] min-h-0 flex-1 grid-cols-1 gap-4 px-3.5 pb-[76px] pt-3.5 sm:gap-4 sm:p-5 lg:grid-cols-12 lg:overflow-hidden lg:px-6 lg:py-3.5">
        <section
          className={`min-h-0 min-w-0 lg:col-span-7 lg:h-full xl:col-span-8 ${
            mobileTab === 'office' ? 'block' : 'hidden lg:block'
          }`}
        >
          <OfficeCanvas
            office={activeOffice}
            scene={scene}
            locale={locale}
            bus={bus}
            run={run}
            selectedAgentId={selectedAgentId}
            missionPrompt={missionPrompt}
            onSceneChange={handleSceneChange}
            onMissionPromptChange={setMissionPrompt}
            onUseExamplePrompt={() => {
              if (
                activeOffice.templateKey === 'dev-squad' ||
                activeOffice.templateKey === 'research-studio'
              ) {
                setMissionPrompt(getExamplePrompt(activeOffice.templateKey, locale));
              }
            }}
            onLaunch={handleLaunch}
            onCancel={() => orchestratorRef.current?.cancel()}
            onSelectAgent={(id) => {
              setSelectedAgentId(id);
            }}
            onSelectEmptyDesk={(slot) => {
              setHireModalDesk(slot);
              setHireModalOpen(true);
            }}
          />
        </section>

        <section
          className={`min-h-0 min-w-0 space-y-3 lg:col-span-5 lg:h-full lg:space-y-0 xl:col-span-4 ${
            mobileTab !== 'office' ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Mobile Shared Agent Pipeline Strip when inspecting Live / Deliverables / Config */}
          <div className="lg:hidden">
            <PipelineStrip
              agents={activeOffice.agents}
              run={run}
              selectedAgentId={selectedAgentId}
              onSelectAgent={(id) => setSelectedAgentId(id)}
            />
          </div>

          <InspectorPanel
            office={activeOffice}
            locale={locale}
            run={run}
            selectedAgentId={selectedAgentId}
            activeTab={activeTab}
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
          />
        </section>
      </main>

      {/* Mobile Native-Style Bottom Tab Navigation (< lg) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t backdrop-blur-2xl lg:hidden"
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
              dot: isRunActiveOrWaiting,
            },
            {
              id: 'deliverables' as const,
              label: t(locale, 'inspector.tabDeliverables'),
              icon: FileText,
              dot: hasDeliverables,
            },
            {
              id: 'config' as const,
              label: t(locale, 'inspector.tabConfig'),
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
              className="relative flex flex-col items-center justify-center gap-1 py-2.5 text-[11px] font-medium"
              style={{
                color: active ? 'var(--accent)' : 'var(--muted)',
                fontWeight: active ? 600 : 500,
              }}
            >
              {active && (
                <span
                  className="absolute inset-x-3 top-0 h-[2.5px] rounded-b-full"
                  style={{ backgroundColor: 'var(--accent)' }}
                />
              )}
              <span className="relative">
                <Icon className="h-[19px] w-[19px]" />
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
        }}
        onDeleteRun={(runId) => {
          const next = repoRef.current?.deleteRun(runId);
          if (next) setRunsHistory(next);
        }}
      />
    </div>
  );
}
