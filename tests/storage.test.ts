import { describe, it, expect } from 'vitest';
import {
  LocalStorageRepository,
  exportOfficesJson,
  parseImportedOfficesJson,
  ApiKeyStore,
} from '@/lib/storage';
import { createSeededOffices, createNewAgentConfig, getExamplePrompt } from '@/lib/templates';
import { resolveAgentModel, PROVIDER_CATALOG } from '@/lib/providers';
import type { WorkflowRun } from '@/lib/types';

function createMemoryStorage(options?: { failAfterBytes?: number }): Storage {
  const map = new Map<string, string>();
  const storage: Storage = {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      if (options?.failAfterBytes !== undefined && value.length > options.failAfterBytes) {
        const err = new Error('QuotaExceededError');
        err.name = 'QuotaExceededError';
        throw err;
      }
      map.set(key, value);
    },
  };
  return storage;
}

describe('providers & templates', () => {
  it('exposes curated models for google, openai, and anthropic', () => {
    expect(PROVIDER_CATALOG.google.models.length).toBeGreaterThanOrEqual(2);
    expect(PROVIDER_CATALOG.openai.models.length).toBeGreaterThanOrEqual(2);
    expect(PROVIDER_CATALOG.anthropic.models.length).toBeGreaterThanOrEqual(2);
  });

  it('seeds dev-squad and research-studio in both es and en with valid unique deskSlots', () => {
    for (const locale of ['es', 'en'] as const) {
      const offices = createSeededOffices(locale);
      expect(offices.map((o) => o.templateKey)).toEqual(['dev-squad', 'research-studio']);
      for (const office of offices) {
        expect(office.agents).toHaveLength(3);
        expect(new Set(office.agents.map((a) => a.deskSlot)).size).toBe(3);
      }
      expect(getExamplePrompt('dev-squad', locale).length).toBeGreaterThan(10);
      expect(getExamplePrompt('research-studio', locale).length).toBeGreaterThan(10);
    }
  });

  it('inherits office defaultProvider/defaultModel when agent overrides are omitted', () => {
    const [dev] = createSeededOffices('es');
    expect(resolveAgentModel(dev, dev.agents[0])).toEqual({
      provider: dev.defaultProvider,
      model: dev.defaultModel,
    });
    const custom = { ...dev.agents[0], provider: 'openai' as const, model: 'gpt-5.4-mini' };
    expect(resolveAgentModel(dev, custom)).toEqual({ provider: 'openai', model: 'gpt-5.4-mini' });
  });

  it('creates a valid new hired agent config', () => {
    const agent = createNewAgentConfig(4, 3, 'en');
    expect(agent.deskSlot).toBe(4);
    expect(agent.order).toBe(3);
    expect(agent.systemPrompt.length).toBeGreaterThan(10);
  });
});

describe('LocalStorageRepository & JSON import/export', () => {
  it('recovers gracefully from corrupted JSON in localStorage by seeding defaults', () => {
    const store = createMemoryStorage();
    store.setItem('pixelops:offices:v1', '{broken json');
    const repo = new LocalStorageRepository(store, 'es');
    const offices = repo.listOffices();
    expect(offices).toHaveLength(2);
  });

  it('enforces FIFO limit of 20 workflow runs', () => {
    const repo = new LocalStorageRepository(createMemoryStorage(), 'es');
    for (let i = 0; i < 25; i++) {
      const run: WorkflowRun = {
        id: `run-${i}`,
        officeId: 'dev-squad',
        officeName: 'Dev Squad',
        mode: 'demo',
        prompt: `prompt ${i}`,
        status: 'completed',
        steps: [],
        createdAt: new Date(1700000000000 + i * 1000).toISOString(),
      };
      repo.saveRun(run);
    }
    const runs = repo.listRuns();
    expect(runs).toHaveLength(20);
    expect(runs[0].id).toBe('run-24');
    expect(runs[19].id).toBe('run-5');
  });

  it('handles QuotaExceededError on saveRun by trimming oldest runs without throwing', () => {
    const store = createMemoryStorage({ failAfterBytes: 1200 });
    const repo = new LocalStorageRepository(store, 'es');
    for (let i = 0; i < 5; i++) {
      repo.saveRun({
        id: `big-${i}`,
        officeId: 'dev-squad',
        officeName: 'Dev Squad',
        mode: 'demo',
        prompt: 'x'.repeat(250),
        status: 'completed',
        steps: [],
        createdAt: new Date(1700000000000 + i * 1000).toISOString(),
      });
    }
    const runs = repo.listRuns();
    expect(runs.length).toBeGreaterThan(0);
    expect(runs[0].id).toBe('big-4');
  });

  it('rejects imported JSON with duplicate deskSlot or >6 agents and accepts valid export', () => {
    const [dev] = createSeededOffices('es');
    const dupDesk = {
      ...dev,
      agents: [dev.agents[0], { ...dev.agents[1], deskSlot: dev.agents[0].deskSlot }],
    };
    expect(parseImportedOfficesJson(JSON.stringify([dupDesk])).ok).toBe(false);

    const tooMany = {
      ...dev,
      agents: Array.from({ length: 7 }, (_, i) => ({
        ...dev.agents[0],
        id: `a-${i}`,
        deskSlot: (i % 6) as 0 | 1 | 2 | 3 | 4 | 5,
        order: i,
      })),
    };
    expect(parseImportedOfficesJson(JSON.stringify([tooMany])).ok).toBe(false);
    expect(parseImportedOfficesJson('not json').ok).toBe(false);

    const exported = exportOfficesJson([dev]);
    const parsed = parseImportedOfficesJson(exported);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.offices).toHaveLength(1);
      expect(parsed.offices[0].id).toBe(dev.id);
    }
  });
});

describe('ApiKeyStore', () => {
  it('stores keys in sessionStorage by default and moves to localStorage when remember=true', () => {
    const session = createMemoryStorage();
    const local = createMemoryStorage();
    const store = new ApiKeyStore(session, local);

    store.saveKeys({ google: 'g-key' }, false);
    expect(session.getItem('pixelops:keys:v1')).toContain('g-key');
    expect(local.getItem('pixelops:keys:v1')).toBeNull();
    expect(store.loadKeys()).toEqual({ keys: { google: 'g-key' }, remembered: false });

    store.saveKeys({ google: 'g-key', openai: 'o-key' }, true);
    expect(local.getItem('pixelops:keys:v1')).toContain('o-key');
    expect(session.getItem('pixelops:keys:v1')).toBeNull();
    expect(store.loadKeys()).toEqual({
      keys: { google: 'g-key', openai: 'o-key' },
      remembered: true,
    });

    store.clearKeys();
    expect(store.loadKeys()).toEqual({ keys: {}, remembered: false });
  });
});
