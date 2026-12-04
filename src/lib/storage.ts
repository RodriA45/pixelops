import { z } from 'zod';
import type { Locale, OfficeConfig, ProviderKeyMap, WorkflowRun } from '@/lib/types';
import { createSeededOffices } from '@/lib/templates';

const OFFICES_STORAGE_KEY = 'pixelops:offices:v1';
const RUNS_STORAGE_KEY = 'pixelops:runs:v1';
const KEYS_STORAGE_KEY = 'pixelops:keys:v1';
const LOCALE_STORAGE_KEY = 'pixelops:locale:v1';
const MAX_RUNS = 20;

const providerIdSchema = z.enum(['google', 'openai', 'anthropic']);
const deskSlotSchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);
const avatarIdSchema = z.enum(['cobalt', 'amber', 'emerald', 'rose', 'violet', 'slate']);

const agentConfigSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(60),
  role: z.string().min(1).max(60),
  deskSlot: deskSlotSchema,
  avatarId: avatarIdSchema,
  systemPrompt: z.string().min(1),
  provider: providerIdSchema.optional(),
  model: z.string().min(1).optional(),
  requireApproval: z.boolean(),
  order: z.number().int().min(0),
});

const officeConfigSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1).max(80),
    description: z.string().max(300),
    templateKey: z.enum(['dev-squad', 'research-studio', 'custom']).optional(),
    defaultProvider: providerIdSchema,
    defaultModel: z.string().min(1),
    agents: z.array(agentConfigSchema).min(1).max(6),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
  })
  .refine(
    (office) => new Set(office.agents.map((a) => a.deskSlot)).size === office.agents.length,
    { message: 'Each agent in an office must occupy a unique deskSlot (0-5).' }
  );

const officesArraySchema = z.array(officeConfigSchema).min(1);

const stepExecutionSchema = z.object({
  agentId: z.string().min(1),
  agentName: z.string().min(1),
  agentRole: z.string().min(1),
  status: z.enum(['pending', 'running', 'waiting_approval', 'approved', 'error']),
  output: z.string(),
  revisionCount: z.number().int().min(0),
  feedbackHistory: z.array(z.string()),
  startedAt: z.string().optional(),
  finishedAt: z.string().optional(),
  usage: z
    .object({
      inputTokens: z.number().optional(),
      outputTokens: z.number().optional(),
    })
    .optional(),
  errorMessage: z.string().optional(),
});

const workflowRunSchema = z.object({
  id: z.string().min(1),
  officeId: z.string().min(1),
  officeName: z.string().min(1),
  mode: z.enum(['demo', 'real']),
  prompt: z.string(),
  status: z.enum(['running', 'waiting_approval', 'completed', 'cancelled', 'error']),
  steps: z.array(stepExecutionSchema),
  createdAt: z.string().min(1),
  finishedAt: z.string().optional(),
});

const runsArraySchema = z.array(workflowRunSchema);

export interface OfficeRepository {
  listOffices(): OfficeConfig[];
  saveOffice(office: OfficeConfig): OfficeConfig[];
  replaceOffices(offices: OfficeConfig[]): OfficeConfig[];
  deleteOffice(officeId: string): OfficeConfig[];
  resetTemplates(locale: Locale): OfficeConfig[];
  listRuns(): WorkflowRun[];
  saveRun(run: WorkflowRun): WorkflowRun[];
  deleteRun(runId: string): WorkflowRun[];
}

export class LocalStorageRepository implements OfficeRepository {
  constructor(
    private readonly storage: Storage | null,
    private readonly initialLocale: Locale = 'es'
  ) {}

  listOffices(): OfficeConfig[] {
    if (!this.storage) {
      return createSeededOffices(this.initialLocale);
    }
    try {
      const raw = this.storage.getItem(OFFICES_STORAGE_KEY);
      if (!raw) {
        const seeded = createSeededOffices(this.initialLocale);
        this.writeSafe(OFFICES_STORAGE_KEY, JSON.stringify(seeded));
        return seeded;
      }
      const parsed = officesArraySchema.safeParse(JSON.parse(raw));
      if (!parsed.success) {
        const seeded = createSeededOffices(this.initialLocale);
        this.writeSafe(OFFICES_STORAGE_KEY, JSON.stringify(seeded));
        return seeded;
      }
      return parsed.data;
    } catch {
      const seeded = createSeededOffices(this.initialLocale);
      this.writeSafe(OFFICES_STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
  }

  saveOffice(office: OfficeConfig): OfficeConfig[] {
    const current = this.listOffices();
    const idx = current.findIndex((o) => o.id === office.id);
    const updated =
      idx >= 0
        ? current.map((o, i) => (i === idx ? office : o))
        : [...current, office];
    this.writeSafe(OFFICES_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  }

  replaceOffices(offices: OfficeConfig[]): OfficeConfig[] {
    this.writeSafe(OFFICES_STORAGE_KEY, JSON.stringify(offices));
    return offices;
  }

  deleteOffice(officeId: string): OfficeConfig[] {
    const remaining = this.listOffices().filter((o) => o.id !== officeId);
    const next = remaining.length > 0 ? remaining : createSeededOffices(this.initialLocale);
    this.writeSafe(OFFICES_STORAGE_KEY, JSON.stringify(next));
    return next;
  }

  resetTemplates(locale: Locale): OfficeConfig[] {
    const seeded = createSeededOffices(locale);
    const custom = this.listOffices().filter(
      (o) => o.templateKey !== 'dev-squad' && o.templateKey !== 'research-studio'
    );
    const merged = [...seeded, ...custom];
    this.writeSafe(OFFICES_STORAGE_KEY, JSON.stringify(merged));
    return merged;
  }

  listRuns(): WorkflowRun[] {
    if (!this.storage) return [];
    try {
      const raw = this.storage.getItem(RUNS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = runsArraySchema.safeParse(JSON.parse(raw));
      if (!parsed.success) return [];
      return parsed.data;
    } catch {
      return [];
    }
  }

  saveRun(run: WorkflowRun): WorkflowRun[] {
    const existing = this.listRuns().filter((r) => r.id !== run.id);
    let next = [run, ...existing].slice(0, MAX_RUNS);
    if (!this.storage) return next;

    while (next.length > 0) {
      try {
        this.storage.setItem(RUNS_STORAGE_KEY, JSON.stringify(next));
        return next;
      } catch {
        // Trim oldest run if quota exceeded
        next = next.slice(0, next.length - 1);
      }
    }
    return next;
  }

  deleteRun(runId: string): WorkflowRun[] {
    const next = this.listRuns().filter((r) => r.id !== runId);
    this.writeSafe(RUNS_STORAGE_KEY, JSON.stringify(next));
    return next;
  }

  private writeSafe(key: string, value: string): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(key, value);
    } catch {
      // Ignore storage write errors gracefully
    }
  }
}

export function exportOfficesJson(offices: OfficeConfig[]): string {
  return JSON.stringify(
    {
      format: 'pixelops-offices-v1',
      exportedAt: new Date().toISOString(),
      offices,
    },
    null,
    2
  );
}

export function parseImportedOfficesJson(
  raw: string
): { ok: true; offices: OfficeConfig[] } | { ok: false; error: string } {
  try {
    const parsedJson = JSON.parse(raw);
    const candidate = Array.isArray(parsedJson) ? parsedJson : parsedJson?.offices;
    const result = officesArraySchema.safeParse(candidate);
    if (!result.success) {
      return {
        ok: false,
        error: result.error.issues.map((i) => i.message).join('; '),
      };
    }
    return { ok: true, offices: result.data };
  } catch {
    return { ok: false, error: 'Malformed JSON.' };
  }
}

export class ApiKeyStore {
  constructor(
    private readonly session: Storage | null,
    private readonly local: Storage | null
  ) {}

  loadKeys(): { keys: ProviderKeyMap; remembered: boolean } {
    const fromLocal = this.readKeyMap(this.local);
    if (fromLocal) {
      return { keys: fromLocal, remembered: true };
    }
    const fromSession = this.readKeyMap(this.session);
    if (fromSession) {
      return { keys: fromSession, remembered: false };
    }
    return { keys: {}, remembered: false };
  }

  saveKeys(keys: ProviderKeyMap, rememberInLocalStorage: boolean): void {
    const cleaned: ProviderKeyMap = {};
    if (keys.google?.trim()) cleaned.google = keys.google.trim();
    if (keys.openai?.trim()) cleaned.openai = keys.openai.trim();
    if (keys.anthropic?.trim()) cleaned.anthropic = keys.anthropic.trim();

    const target = rememberInLocalStorage ? this.local : this.session;
    const other = rememberInLocalStorage ? this.session : this.local;

    try {
      other?.removeItem(KEYS_STORAGE_KEY);
      if (Object.keys(cleaned).length === 0) {
        target?.removeItem(KEYS_STORAGE_KEY);
      } else {
        target?.setItem(KEYS_STORAGE_KEY, JSON.stringify(cleaned));
      }
    } catch {
      // Ignore storage errors
    }
  }

  clearKeys(): void {
    try {
      this.session?.removeItem(KEYS_STORAGE_KEY);
      this.local?.removeItem(KEYS_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }

  private readKeyMap(store: Storage | null): ProviderKeyMap | null {
    if (!store) return null;
    try {
      const raw = store.getItem(KEYS_STORAGE_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object') return null;
      return {
        google: typeof obj.google === 'string' ? obj.google : undefined,
        openai: typeof obj.openai === 'string' ? obj.openai : undefined,
        anthropic: typeof obj.anthropic === 'string' ? obj.anthropic : undefined,
      };
    } catch {
      return null;
    }
  }
}

export function loadSavedLocale(storage: Storage | null): Locale {
  try {
    const v = storage?.getItem(LOCALE_STORAGE_KEY);
    return v === 'en' ? 'en' : 'es';
  } catch {
    return 'es';
  }
}

export function saveLocale(storage: Storage | null, locale: Locale): void {
  try {
    storage?.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage errors
  }
}
