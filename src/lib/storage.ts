import { z } from 'zod';
import type {
  ChatMessage,
  KanbanColumnId,
  KanbanTask,
  Locale,
  OfficeConfig,
  ProviderKeyMap,
  SceneId,
  ThemeMode,
  WorkflowRun,
} from '@/lib/types';
import { createSeededOffices, isBuiltinTemplateKey } from '@/lib/templates';

const OFFICES_STORAGE_KEY = 'pixelops:offices:v1';
const RUNS_STORAGE_KEY = 'pixelops:runs:v1';
const KEYS_STORAGE_KEY = 'pixelops:keys:v1';
const LOCALE_STORAGE_KEY = 'pixelops:locale:v1';
const SCENE_STORAGE_KEY = 'pixelops:scene:v1';
const THEME_STORAGE_KEY = 'pixelops:theme:v1';
const CHAT_STORAGE_KEY = 'pixelops:chats:v1';
const TASKS_STORAGE_KEY = 'pixelops:tasks:v1';
const TASKS_SEEDED_KEY = 'pixelops:tasks-seeded:v1';
const SFX_STORAGE_KEY = 'pixelops:sfx:v1';
const WELCOME_STORAGE_KEY = 'pixelops:welcomed:v1';
const MAX_RUNS = 20;
const MAX_CHAT_MESSAGES = 40;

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

const nonBlank = (max: number) => z.string().trim().min(1).max(max);

const agentConfigSchema = z.object({
  id: z.string().trim().min(1),
  name: nonBlank(60),
  role: nonBlank(60),
  deskSlot: deskSlotSchema,
  avatarId: avatarIdSchema,
  systemPrompt: z.string().trim().min(1),
  provider: providerIdSchema.optional(),
  model: z.string().trim().min(1).optional(),
  requireApproval: z.boolean(),
  order: z.number().int().min(0),
});

const officeConfigSchema = z
  .object({
    id: z.string().trim().min(1),
    name: nonBlank(80),
    description: z.string().max(300),
    templateKey: z
      .enum([
        'creative-studio',
        'business-launch',
        'life-planner',
        'research-studio',
        'dev-squad',
        'custom',
      ])
      .optional(),
    defaultProvider: providerIdSchema,
    defaultModel: z.string().trim().min(1),
    agents: z.array(agentConfigSchema).min(1).max(6),
    createdAt: z.string().min(1),
    updatedAt: z.string().min(1),
  })
  .refine(
    (office) => new Set(office.agents.map((a) => a.deskSlot)).size === office.agents.length,
    { message: 'Each agent in an office must occupy a unique deskSlot (0-5).' }
  )
  .refine(
    (office) => new Set(office.agents.map((a) => a.id)).size === office.agents.length,
    { message: 'Each agent in an office must have a unique id.' }
  );

const officesArraySchema = z
  .array(officeConfigSchema)
  .min(1)
  .refine((offices) => new Set(offices.map((o) => o.id)).size === offices.length, {
    message: 'Each office must have a unique id.',
  });

const stepExecutionSchema = z.object({
  agentId: z.string().min(1),
  agentName: z.string().min(1),
  agentRole: z.string().min(1),
  status: z.enum(['pending', 'running', 'waiting_approval', 'approved', 'cancelled', 'error']),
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

function normalizeOffice(office: OfficeConfig): OfficeConfig {
  return {
    ...office,
    id: office.id.trim() || `office-${Date.now()}`,
    name: (office.name.trim() || 'Office').slice(0, 80),
    description: office.description.slice(0, 300),
    defaultModel: office.defaultModel.trim() || 'gemini-3.8-flash',
    agents: office.agents.slice(0, 6).map((a, idx) => ({
      ...a,
      id: a.id.trim() || `agent-${Date.now()}-${idx}`,
      name: (a.name.trim() || `Agent ${idx + 1}`).slice(0, 60),
      role: (a.role.trim() || 'Specialist').slice(0, 60),
      systemPrompt: a.systemPrompt.trim() || 'You are a helpful specialist.',
      model: a.model?.trim() || undefined,
    })),
  };
}

export function getSafeBrowserStorage(kind: 'local' | 'session'): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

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
        this.writeOfficesSafe(seeded);
        return seeded;
      }
      const parsedJson = JSON.parse(raw);
      const strict = officesArraySchema.safeParse(parsedJson);
      if (strict.success) {
        return strict.data;
      }
      // Salvage individually valid offices instead of wiping everything
      if (Array.isArray(parsedJson)) {
        const seenIds = new Set<string>();
        const salvaged: OfficeConfig[] = [];
        for (const item of parsedJson) {
          const single = officeConfigSchema.safeParse(item);
          if (single.success && !seenIds.has(single.data.id)) {
            seenIds.add(single.data.id);
            salvaged.push(single.data);
          }
        }
        if (salvaged.length > 0) {
          this.writeOfficesSafe(salvaged);
          return salvaged;
        }
      }
      const seeded = createSeededOffices(this.initialLocale);
      this.writeOfficesSafe(seeded);
      return seeded;
    } catch {
      const seeded = createSeededOffices(this.initialLocale);
      this.writeOfficesSafe(seeded);
      return seeded;
    }
  }

  saveOffice(office: OfficeConfig): OfficeConfig[] {
    const normalized = normalizeOffice(office);
    const current = this.listOffices();
    const idx = current.findIndex((o) => o.id === normalized.id);
    const updated =
      idx >= 0
        ? current.map((o, i) => (i === idx ? normalized : o))
        : [...current, normalized];
    const validated = officesArraySchema.safeParse(updated);
    if (!validated.success) {
      return current;
    }
    this.writeOfficesSafe(validated.data);
    return validated.data;
  }

  replaceOffices(offices: OfficeConfig[]): OfficeConfig[] {
    const normalized = offices.map(normalizeOffice);
    const validated = officesArraySchema.safeParse(normalized);
    if (!validated.success) {
      return this.listOffices();
    }
    this.writeOfficesSafe(validated.data);
    return validated.data;
  }

  deleteOffice(officeId: string): OfficeConfig[] {
    const remaining = this.listOffices().filter((o) => o.id !== officeId);
    const next = remaining.length > 0 ? remaining : createSeededOffices(this.initialLocale);
    this.writeOfficesSafe(next);
    return next;
  }

  resetTemplates(locale: Locale): OfficeConfig[] {
    const seeded = createSeededOffices(locale);
    const custom = this.listOffices().filter((o) => !isBuiltinTemplateKey(o.templateKey));
    const merged = [...seeded, ...custom];
    this.writeOfficesSafe(merged);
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
    const existing = this.listRuns();
    const deduped = existing.filter((r) => r.id !== run.id);
    let next = [run, ...deduped].slice(0, MAX_RUNS);
    if (!this.storage) return next;

    while (next.length > 0) {
      try {
        this.storage.setItem(RUNS_STORAGE_KEY, JSON.stringify(next));
        return next;
      } catch {
        next = next.slice(0, next.length - 1);
      }
    }
    // Could not fit even a single run; keep existing runs consistent with storage
    return existing;
  }

  deleteRun(runId: string): WorkflowRun[] {
    const next = this.listRuns().filter((r) => r.id !== runId);
    this.writeSafe(RUNS_STORAGE_KEY, JSON.stringify(next));
    return next;
  }

  private writeOfficesSafe(offices: OfficeConfig[]): void {
    if (!this.storage) return;
    const payload = JSON.stringify(offices);
    try {
      this.storage.setItem(OFFICES_STORAGE_KEY, payload);
    } catch {
      // Free space from run history and retry once
      try {
        const runs = this.listRuns();
        if (runs.length > 0) {
          this.storage.setItem(RUNS_STORAGE_KEY, JSON.stringify(runs.slice(0, Math.floor(runs.length / 2))));
        } else {
          this.storage.removeItem(RUNS_STORAGE_KEY);
        }
        this.storage.setItem(OFFICES_STORAGE_KEY, payload);
      } catch {
        // Ignore if storage is strictly unavailable
      }
    }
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

  saveKeys(keys: ProviderKeyMap, rememberInLocalStorage: boolean): ProviderKeyMap {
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
    return cleaned;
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

export function loadSavedScene(storage: Storage | null): SceneId {
  try {
    const v = storage?.getItem(SCENE_STORAGE_KEY);
    if (v === 'tower' || v === 'studio' || v === 'loft') return v;
    return 'tower';
  } catch {
    return 'tower';
  }
}

export function saveScene(storage: Storage | null, scene: SceneId): void {
  try {
    storage?.setItem(SCENE_STORAGE_KEY, scene);
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedTheme(storage: Storage | null): ThemeMode {
  try {
    const v = storage?.getItem(THEME_STORAGE_KEY);
    return v === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(storage: Storage | null, theme: ThemeMode): void {
  try {
    storage?.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

export function loadSavedSfxEnabled(storage: Storage | null): boolean {
  try {
    return storage?.getItem(SFX_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveSfxEnabled(storage: Storage | null, enabled: boolean): void {
  try {
    storage?.setItem(SFX_STORAGE_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export function loadWelcomeDismissed(storage: Storage | null): boolean {
  try {
    return storage?.getItem(WELCOME_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveWelcomeDismissed(storage: Storage | null, dismissed: boolean): void {
  try {
    storage?.setItem(WELCOME_STORAGE_KEY, dismissed ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

const chatMessageSchema = z.object({
  id: z.string().min(1),
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  createdAt: z.string().min(1),
  mode: z.enum(['demo', 'real']).optional(),
  usage: z
    .object({
      inputTokens: z.number().optional(),
      outputTokens: z.number().optional(),
    })
    .optional(),
});

const chatMapSchema = z.record(z.string(), z.array(chatMessageSchema));

export class ChatStore {
  constructor(private readonly storage: Storage | null) {}

  private key(officeId: string, agentId: string): string {
    return `${officeId}:${agentId}`;
  }

  private readAll(): Record<string, ChatMessage[]> {
    if (!this.storage) return {};
    try {
      const raw = this.storage.getItem(CHAT_STORAGE_KEY);
      if (!raw) return {};
      const parsed = chatMapSchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : {};
    } catch {
      return {};
    }
  }

  private writeAll(map: Record<string, ChatMessage[]>): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(CHAT_STORAGE_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage quota errors
    }
  }

  listMessages(officeId: string, agentId: string): ChatMessage[] {
    const map = this.readAll();
    return map[this.key(officeId, agentId)] ?? [];
  }

  saveThread(officeId: string, agentId: string, messages: ChatMessage[]): ChatMessage[] {
    const trimmed = messages.slice(-MAX_CHAT_MESSAGES);
    const map = this.readAll();
    map[this.key(officeId, agentId)] = trimmed;
    this.writeAll(map);
    return trimmed;
  }

  clearThread(officeId: string, agentId: string): void {
    const map = this.readAll();
    delete map[this.key(officeId, agentId)];
    this.writeAll(map);
  }

  countMessagesForOffice(officeId: string): number {
    const prefix = `${officeId}:`;
    const map = this.readAll();
    let count = 0;
    for (const [k, msgs] of Object.entries(map)) {
      if (k.startsWith(prefix)) count += msgs.length;
    }
    return count;
  }
}

const kanbanTaskSchema = z.object({
  id: z.string().min(1),
  officeId: z.string().min(1),
  title: nonBlank(120),
  prompt: nonBlank(4000),
  column: z.enum(['backlog', 'in_progress', 'review', 'done']),
  priority: z.enum(['high', 'medium', 'low']),
  assigneeAgentId: z.string().optional(),
  linkedRunId: z.string().optional(),
  createdAt: z.string().min(1),
  updatedAt: z.string().min(1),
});

const kanbanArraySchema = z.array(kanbanTaskSchema);

function buildSeededTasksForOffice(office: OfficeConfig, locale: Locale): KanbanTask[] {
  const now = new Date().toISOString();
  const a0 = office.agents[0]?.id;
  const a1 = office.agents[1]?.id ?? a0;
  const a2 = office.agents[2]?.id ?? a0;

  if (office.templateKey === 'creative-studio') {
    return locale === 'es'
      ? [
          {
            id: `seed-task-${office.id}-1`,
            officeId: office.id,
            title: 'Campaña semanal para cafetería de especialidad',
            prompt:
              'Campaña semanal de lanzamiento en redes (Reels, TikTok y carrusel de Instagram) para una cafetería de especialidad de barrio.',
            column: 'backlog',
            priority: 'high',
            assigneeAgentId: a0,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `seed-task-${office.id}-2`,
            officeId: office.id,
            title: '3 hooks virales para videos cortos de producto',
            prompt:
              'Escribí 3 ganchos iniciales de 3 segundos y guiones cortos para mostrar un producto artesanal en Reels y TikTok.',
            column: 'backlog',
            priority: 'medium',
            assigneeAgentId: a1,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `seed-task-${office.id}-3`,
            officeId: office.id,
            title: 'Calendario de newsletter mensual',
            prompt:
              'Organizá 4 asuntos atractivos y estructura editorial para un boletín semanal de novedades.',
            column: 'done',
            priority: 'low',
            assigneeAgentId: a2,
            createdAt: now,
            updatedAt: now,
          },
        ]
      : [
          {
            id: `seed-task-${office.id}-1`,
            officeId: office.id,
            title: 'Weekly Campaign for Specialty Coffee Shop',
            prompt:
              'Launch a 7-day social media campaign (Reels, TikTok, and Instagram carousel) for a neighborhood specialty coffee shop.',
            column: 'backlog',
            priority: 'high',
            assigneeAgentId: a0,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `seed-task-${office.id}-2`,
            officeId: office.id,
            title: '3 Short-Form Video Hooks for Product Launch',
            prompt:
              'Write 3 punchy 3-second hooks and concise vertical video scripts for Reels and TikTok.',
            column: 'backlog',
            priority: 'medium',
            assigneeAgentId: a1,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `seed-task-${office.id}-3`,
            officeId: office.id,
            title: 'Monthly Community Newsletter Outline',
            prompt:
              'Draft 4 subject lines and a crisp weekly newsletter format for loyal subscribers.',
            column: 'done',
            priority: 'low',
            assigneeAgentId: a2,
            createdAt: now,
            updatedAt: now,
          },
        ];
  }

  if (office.templateKey === 'business-launch') {
    return locale === 'es'
      ? [
          {
            id: `seed-task-${office.id}-1`,
            officeId: office.id,
            title: 'Plan de 30 días para viandas saludables',
            prompt:
              'Plan de lanzamiento de 30 días para un servicio semanal de viandas saludables a domicilio: propuesta de valor, precios y primeros 50 clientes.',
            column: 'backlog',
            priority: 'high',
            assigneeAgentId: a0,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `seed-task-${office.id}-2`,
            officeId: office.id,
            title: 'Tabla de precios en 3 paquetes simples',
            prompt:
              'Definí 3 planes claros (básico, estándar y premium) para un servicio local con descuentos por suscripción semanal.',
            column: 'backlog',
            priority: 'medium',
            assigneeAgentId: a1,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `seed-task-${office.id}-3`,
            officeId: office.id,
            title: 'Mensaje de bienvenida por WhatsApp',
            prompt:
              'Redactá un mensaje corto y cálido para responder consultas de clientes nuevos con menú y link de pedido.',
            column: 'done',
            priority: 'low',
            assigneeAgentId: a2,
            createdAt: now,
            updatedAt: now,
          },
        ]
      : [
          {
            id: `seed-task-${office.id}-1`,
            officeId: office.id,
            title: '30-Day Launch Plan: Healthy Meal-Prep',
            prompt:
              '30-day launch plan for a weekly healthy meal-prep delivery service: value proposition, pricing tiers, and first 50 customers.',
            column: 'backlog',
            priority: 'high',
            assigneeAgentId: a0,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `seed-task-${office.id}-2`,
            officeId: office.id,
            title: '3-Tier Neighborhood Pricing Structure',
            prompt:
              'Create 3 clear package tiers (starter, weekly, power) with referral perks for local service buyers.',
            column: 'backlog',
            priority: 'medium',
            assigneeAgentId: a1,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `seed-task-${office.id}-3`,
            officeId: office.id,
            title: 'First-Customer Welcome Message',
            prompt:
              'Write a warm, clear DM/WhatsApp auto-reply answering price and delivery questions.',
            column: 'done',
            priority: 'low',
            assigneeAgentId: a2,
            createdAt: now,
            updatedAt: now,
          },
        ];
  }

  if (office.templateKey === 'life-planner') {
    return locale === 'es'
      ? [
          {
            id: `seed-task-${office.id}-1`,
            officeId: office.id,
            title: 'Viaje de 5 días a Bariloche paso a paso',
            prompt:
              'Organizar un viaje de 5 días a Bariloche con presupuesto moderado: itinerario día por día, comidas recomendadas, gastos estimados y checklist de valija.',
            column: 'backlog',
            priority: 'high',
            assigneeAgentId: a0,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `seed-task-${office.id}-2`,
            officeId: office.id,
            title: 'Menú semanal familiar económico (Lun a Vie)',
            prompt:
              'Armá un menú variado de lunes a viernes para 2 personas con lista única de supermercado y compras inteligentes.',
            column: 'backlog',
            priority: 'medium',
            assigneeAgentId: a1,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `seed-task-${office.id}-3`,
            officeId: office.id,
            title: 'Rutina semanal de estudio + entrenamiento',
            prompt:
              'Distribuí bloques realistas de trabajo, gimnasio y descanso sin saturar las tardes.',
            column: 'done',
            priority: 'low',
            assigneeAgentId: a2,
            createdAt: now,
            updatedAt: now,
          },
        ]
      : [
          {
            id: `seed-task-${office.id}-1`,
            officeId: office.id,
            title: '5-Day Kyoto Trip on a Moderate Budget',
            prompt:
              'Plan a 5-day trip to Kyoto on a moderate budget: day-by-day itinerary, food spots, budget breakdown, and packing checklist.',
            column: 'backlog',
            priority: 'high',
            assigneeAgentId: a0,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `seed-task-${office.id}-2`,
            officeId: office.id,
            title: '5-Day Budget Grocery & Dinner Plan',
            prompt:
              'Plan 5 quick weeknight dinners sharing ingredients plus a single categorized grocery list.',
            column: 'backlog',
            priority: 'medium',
            assigneeAgentId: a1,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `seed-task-${office.id}-3`,
            officeId: office.id,
            title: 'Balanced Weekly Focus & Gym Schedule',
            prompt:
              'Map realistic morning focus blocks and evening workouts without burnout.',
            column: 'done',
            priority: 'low',
            assigneeAgentId: a2,
            createdAt: now,
            updatedAt: now,
          },
        ];
  }

  if (office.templateKey === 'research-studio') {
    return locale === 'es'
      ? [
          {
            id: `seed-task-${office.id}-1`,
            officeId: office.id,
            title: 'Guía comparativa: B-Tree vs Hash en PostgreSQL',
            prompt:
              'Explicá paso a paso cuándo usar índices B-Tree vs Hash en PostgreSQL, con ejemplos prácticos en SQL y ejercicios de repaso.',
            column: 'backlog',
            priority: 'high',
            assigneeAgentId: a0,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `seed-task-${office.id}-2`,
            officeId: office.id,
            title: 'Plan de repaso activo sobre Event Loop en JS',
            prompt:
              'Armá una guía concisa sobre el Event Loop (call stack, microtasks, macrotasks) con 5 flashcards y 2 trampas típicas.',
            column: 'backlog',
            priority: 'medium',
            assigneeAgentId: a1,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `seed-task-${office.id}-3`,
            officeId: office.id,
            title: 'Checklist de normalización hasta 3FN',
            prompt:
              'Resumí 1FN, 2FN y 3FN con un ejemplo de tabla de pedidos y casos donde conviene desnormalizar.',
            column: 'done',
            priority: 'low',
            assigneeAgentId: a2,
            createdAt: now,
            updatedAt: now,
          },
        ]
      : [
          {
            id: `seed-task-${office.id}-1`,
            officeId: office.id,
            title: 'PostgreSQL B-Tree vs Hash Study Guide',
            prompt:
              'Explain step by step when to use B-Tree vs Hash indexes in PostgreSQL, with practical SQL examples and active recall exercises.',
            column: 'backlog',
            priority: 'high',
            assigneeAgentId: a0,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `seed-task-${office.id}-2`,
            officeId: office.id,
            title: 'JS Event Loop Flashcards & Pitfalls',
            prompt:
              'Create a concise study guide on the JS Event Loop (call stack, microtasks, macrotasks) with 5 flashcards and 2 common traps.',
            column: 'backlog',
            priority: 'medium',
            assigneeAgentId: a1,
            createdAt: now,
            updatedAt: now,
          },
          {
            id: `seed-task-${office.id}-3`,
            officeId: office.id,
            title: '3NF Database Normalization Checklist',
            prompt:
              'Summarize 1NF, 2NF, and 3NF with an orders schema example and clear criteria for when to denormalize.',
            column: 'done',
            priority: 'low',
            assigneeAgentId: a2,
            createdAt: now,
            updatedAt: now,
          },
        ];
  }

  return locale === 'es'
    ? [
        {
          id: `seed-task-${office.id}-1`,
          officeId: office.id,
          title: 'Rate Limiter Token Bucket en TypeScript',
          prompt:
            'Diseñar e implementar un rate limiter tipo Token Bucket en TypeScript para proteger endpoints Next.js, con tests unitarios.',
          column: 'backlog',
          priority: 'high',
          assigneeAgentId: a0,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: `seed-task-${office.id}-2`,
          officeId: office.id,
          title: 'Middleware de caché con invalidación por tags',
          prompt:
            'Proponer arquitectura e implementación de una capa de caché en memoria con TTL e invalidación por etiquetas para API Routes.',
          column: 'backlog',
          priority: 'medium',
          assigneeAgentId: a1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: `seed-task-${office.id}-3`,
          officeId: office.id,
          title: 'Auditoría de headers de seguridad CSP',
          prompt:
            'Definir una política Content-Security-Policy estricta para Next.js App Router y verificar compatibilidad con WebGL.',
          column: 'done',
          priority: 'low',
          assigneeAgentId: a2,
          createdAt: now,
          updatedAt: now,
        },
      ]
    : [
        {
          id: `seed-task-${office.id}-1`,
          officeId: office.id,
          title: 'TypeScript Token Bucket Rate Limiter',
          prompt:
            'Design and implement an in-memory Token Bucket rate limiter in TypeScript for Next.js API routes, including unit tests.',
          column: 'backlog',
          priority: 'high',
          assigneeAgentId: a0,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: `seed-task-${office.id}-2`,
          officeId: office.id,
          title: 'Tag-Based Cache Middleware Layer',
          prompt:
            'Design and implement a lightweight TTL cache layer with tag-based invalidation and clean unit tests.',
          column: 'backlog',
          priority: 'medium',
          assigneeAgentId: a1,
          createdAt: now,
          updatedAt: now,
        },
        {
          id: `seed-task-${office.id}-3`,
          officeId: office.id,
          title: 'Strict CSP Security Headers Audit',
          prompt:
            'Specify a strict Content-Security-Policy configuration for Next.js App Router compatible with WebGL canvases.',
          column: 'done',
          priority: 'low',
          assigneeAgentId: a2,
          createdAt: now,
          updatedAt: now,
        },
      ];
}

export class TaskStore {
  constructor(private readonly storage: Storage | null) {}

  private readAll(): KanbanTask[] {
    if (!this.storage) return [];
    try {
      const raw = this.storage.getItem(TASKS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = kanbanArraySchema.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : [];
    } catch {
      return [];
    }
  }

  private writeAll(tasks: KanbanTask[]): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota errors
    }
  }

  private readSeededSet(): Set<string> {
    if (!this.storage) return new Set();
    try {
      const raw = this.storage.getItem(TASKS_SEEDED_KEY);
      if (!raw) return new Set();
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? new Set(arr.filter((x): x is string => typeof x === 'string')) : new Set();
    } catch {
      return new Set();
    }
  }

  private markSeeded(officeId: string): void {
    if (!this.storage) return;
    try {
      const s = this.readSeededSet();
      s.add(officeId);
      this.storage.setItem(TASKS_SEEDED_KEY, JSON.stringify(Array.from(s)));
    } catch {
      // Ignore storage errors
    }
  }

  listTasks(office: OfficeConfig, locale: Locale): KanbanTask[] {
    const all = this.readAll();
    const forOffice = all.filter((t) => t.officeId === office.id);
    if (forOffice.length > 0) return forOffice;

    const seededSet = this.readSeededSet();
    if (seededSet.has(office.id)) return [];

    const seeded = buildSeededTasksForOffice(office, locale);
    const merged = [...all, ...seeded];
    this.writeAll(merged);
    this.markSeeded(office.id);
    return seeded;
  }

  saveTask(task: KanbanTask): KanbanTask[] {
    const all = this.readAll();
    const idx = all.findIndex((t) => t.id === task.id);
    const nextAll =
      idx >= 0 ? all.map((t, i) => (i === idx ? task : t)) : [task, ...all];
    this.writeAll(nextAll);
    this.markSeeded(task.officeId);
    return nextAll.filter((t) => t.officeId === task.officeId);
  }

  moveTask(
    officeId: string,
    taskId: string,
    column: KanbanColumnId,
    linkedRunId?: string
  ): KanbanTask[] {
    const now = new Date().toISOString();
    const all = this.readAll().map((t) =>
      t.id === taskId
        ? {
            ...t,
            column,
            linkedRunId: linkedRunId ?? t.linkedRunId,
            updatedAt: now,
          }
        : t
    );
    this.writeAll(all);
    return all.filter((t) => t.officeId === officeId);
  }

  deleteTask(officeId: string, taskId: string): KanbanTask[] {
    const all = this.readAll().filter((t) => t.id !== taskId);
    this.writeAll(all);
    this.markSeeded(officeId);
    return all.filter((t) => t.officeId === officeId);
  }
}
