# Pixel AI Office (`PixelOps`) V1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a deployable Next.js + TypeScript bilingual (`es`/`en`), mobile-first 2D pixel-art virtual AI office with Demo & Multi-Provider Real modes, two customizable workflow templates (*Dev Squad* & *Research Studio*), human-in-the-loop approvals, and local-first persistence.

**Architecture:** Three strictly decoupled layers: (1) a deterministic client-side workflow orchestrator (`WorkflowOrchestrator`) driving pluggable `AgentRunner` implementations (`DemoAgentRunner` and `ApiAgentRunner` backed by stateless Next.js Route Handlers + Vercel AI SDK), (2) a typed `OfficeEvent` bus feeding a native HTML5 Canvas 2D pixel-art engine with grid BFS pathfinding and procedural sprites, and (3) a mobile-first React Inspector panel with safe Markdown rendering, approval/revision controls, and a swappable `OfficeRepository` interface backed by `localStorage`.

**Tech Stack:** Next.js (App Router), React 19, TypeScript (strict), Tailwind CSS, Vercel AI SDK (`ai`, `@ai-sdk/google`, `@ai-sdk/openai`, `@ai-sdk/anthropic`), `zod`, `lucide-react`, `react-markdown` + `remark-gfm` (safe Markdown rendering without raw HTML), `vitest` + `@testing-library/react`.

**Spec:** [pixel-ai-office-design.md](file:///C:/Users/ridri/.gemini/antigravity/brain/426e7bc6-fd83-47f6-a2f8-a98e4d7b8b7a/pixel-ai-office-design.md)

**Target Project Directory:** `C:\Users\ridri\.gemini\antigravity\scratch\pixel-ai-office` (spec & plan will be copied into `docs/superpowers/` during Task 1).

## Global Constraints

- Next.js App Router + strict TypeScript (`tsc --noEmit` must pass cleanly) + Tailwind CSS; zero game-engine dependencies (native HTML5 Canvas 2D with `imageSmoothingEnabled = false` and `requestAnimationFrame` delta-time, paused when tab is hidden).
- Bilingual UI (`es` default, `en` toggle) persisted in `localStorage`; all UI copy, seeded templates (`dev-squad`, `research-studio`), and curated Demo Mode scripts exist in both languages.
- Maximum **6 agents** per office (`deskSlot: 0 | 1 | 2 | 3 | 4 | 5`); maximum **20 workflow runs** retained FIFO in `localStorage`.
- BYOK API keys default to `sessionStorage` with an explicit opt-in checkbox for `localStorage`, are sent via `x-provider-api-key` header, and are **never** logged or persisted on the server.
- Safe Markdown rendering only (no `dangerouslySetInnerHTML`); every AI SDK call verified against installed `node_modules/ai/docs/` (never guess API signatures).
- Mobile-first layout (compact canvas on top, thumb-friendly Approve/Request Changes buttons below) + PWA manifest metadata + JSON Export/Import of office configurations.

## Review Focus

1. **Corrupted or quota-exceeded `localStorage`:** malformed JSON or `QuotaExceededError` on write must recover cleanly (fallback to seeded templates / trim oldest runs) without crashing the app — pinned in Task 2 tests.
2. **Invalid imported office JSON (wrong schema, duplicate `deskSlot`, >6 agents):** import must fail safely with a structured validation error and leave existing offices untouched — pinned in Task 2 tests.
3. **Concurrent/aborted streaming (cancel, double-submit, or revision mid-run):** starting a run while active must be rejected, and cancelling/revising must trigger `AbortController` so stale chunks from an aborted step never leak into state — pinned in Task 3 tests.
4. **Missing or invalid provider API key in Real Mode:** `/api/agent/run` must return structured error responses (400/401/502) without leaking `x-provider-api-key`, transitioning the step cleanly to `error` with one-click retry — pinned in Task 4 tests.
5. **Edge-case BFS pathfinding (identical start/goal, blocked target tile, or occupied desks):** `findPathBFS` must always terminate, never cross solid tiles, and fall back to the nearest walkable adjacent tile when the goal itself is solid (like a desk tile) — pinned in Task 5 tests.

---

## File Structure Overview

- `src/lib/types.ts` — Core domain types (`ProviderId`, `AgentStatus`, `AgentConfig`, `OfficeConfig`, `StepExecution`, `WorkflowRun`, `OfficeEvent`, `Locale`).
- `src/lib/i18n.ts` — Typed bilingual dictionary (`es`, `en`) and `t(locale, key)` helper.
- `src/lib/providers.ts` — Curated provider/model catalog (`google`, `openai`, `anthropic`) + model inheritance resolver.
- `src/lib/templates.ts` — Bilingual seeded templates (`dev-squad`, `research-studio`), example prompts, and default hired-agent factory.
- `src/lib/storage.ts` — `OfficeRepository` interface + `LocalStorageRepository` + `zod` import/export schemas + BYOK key store (`sessionStorage`/`localStorage`).
- `src/lib/runner.ts` — `AgentRunner` interface + `DemoAgentRunner` (curated ES/EN scripts + contextual fallback for custom prompts/agents).
- `src/lib/orchestrator.ts` — `EventBus` + `WorkflowOrchestrator` state machine (run, pause for approval, approve, revise with feedback, retry failed step, cancel).
- `src/lib/api-runner.ts` — `ApiAgentRunner` calling `POST /api/agent/run` with streaming NDJSON parsing and `AbortSignal`.
- `src/app/api/providers/status/route.ts` — `GET` endpoint reporting env-var availability as booleans only.
- `src/app/api/agent/run/route.ts` — `POST` streaming endpoint backed by Vercel AI SDK (`streamText` + Google/OpenAI/Anthropic providers).
- `src/lib/canvas/office-map.ts` — 24×16 grid definition, 6 desk slots, coffee lounge, whiteboard, collision checks, and `findPathBFS`.
- `src/lib/canvas/sprites.ts` — Procedural offscreen pixel-art sprite/tile renderer (6 avatars, furniture, monitor glow, steam, status icons).
- `src/lib/canvas/engine.ts` — `OfficeCanvasEngine` subscribing to `OfficeEvent`, animating characters at 60 FPS, hit-testing clicks/hover.
- `src/components/` — `TopBar.tsx`, `OfficeCanvas.tsx`, `InspectorPanel.tsx`, `MarkdownView.tsx`, `ApiKeysModal.tsx`, `HireAgentModal.tsx`, `HistoryModal.tsx`, `OfficeMenu.tsx`.
- `src/app/` — `layout.tsx`, `globals.css`, `manifest.ts`, `page.tsx`.
- `tests/` — Vitest unit & route tests mirroring `src/lib/` and `src/app/api/`.

---

### Task 1: Project Scaffold, Domain Types & Bilingual i18n

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `src/app/globals.css`, `docs/superpowers/specs/2026-12-04-pixel-ai-office-design.md`, `docs/superpowers/plans/2026-12-04-pixel-ai-office-plan.md`
- Create: `src/lib/types.ts`
- Create: `src/lib/i18n.ts`
- Test: `tests/i18n.test.ts`

**Interfaces:**
- Consumes: none
- Produces:
  - `src/lib/types.ts`: `Locale`, `ProviderId`, `DeskSlot`, `AvatarId`, `AgentStatus`, `AgentConfig`, `OfficeConfig`, `StepStatus`, `StepExecution`, `WorkflowRun`, `OfficeEvent`, `ProviderKeyMap`
  - `src/lib/i18n.ts`: `I18nKey`, `dictionaries: Record<Locale, Record<I18nKey, string>>`, `t(locale: Locale, key: I18nKey): string`

- [ ] **Step 1: Scaffold Next.js + TypeScript + Tailwind + Vitest project**
  Create `C:\Users\ridri\.gemini\antigravity\scratch\pixel-ai-office`, initialize git, install `next`, `react`, `react-dom`, `ai`, `@ai-sdk/google`, `@ai-sdk/openai`, `@ai-sdk/anthropic`, `zod`, `lucide-react`, `react-markdown`, `remark-gfm`, and dev deps (`typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `tailwindcss`, `@tailwindcss/postcss`, `vitest`, `@vitejs/plugin-react`). Configure `vitest.config.ts` with `@/` path alias matching `tsconfig.json`. Copy the approved design doc and this plan into `docs/superpowers/`.

- [ ] **Step 2: Write the failing i18n parity test in `tests/i18n.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { dictionaries, t } from '@/lib/i18n';

describe('i18n dictionaries', () => {
  it('has identical non-empty keys in es and en', () => {
    const esKeys = Object.keys(dictionaries.es).sort();
    const enKeys = Object.keys(dictionaries.en).sort();
    expect(esKeys).toEqual(enKeys);
    expect(esKeys.length).toBeGreaterThan(40);
    for (const key of esKeys) {
      expect(dictionaries.es[key as keyof typeof dictionaries.es].trim().length).toBeGreaterThan(0);
      expect(dictionaries.en[key as keyof typeof dictionaries.en].trim().length).toBeGreaterThan(0);
    }
  });

  it('returns localized string via t()', () => {
    expect(t('es', 'mode.demo')).not.toEqual(t('en', 'mode.demo'));
  });
});
```

- [ ] **Step 3: Run test to verify it fails**
  Run: `npx vitest run tests/i18n.test.ts`
  Expected: FAIL with module not found (`@/lib/i18n`).

- [ ] **Step 4: Implement `src/lib/types.ts` and `src/lib/i18n.ts`**
  Define all domain types matching Section 6 of the spec (`DeskSlot = 0 | 1 | 2 | 3 | 4 | 5`, `AvatarId = 'cobalt' | 'amber' | 'emerald' | 'rose' | 'violet' | 'slate'`, discriminated union `OfficeEvent` covering `run_started`, `agent_walking`, `agent_working`, `agent_chunk`, `agent_waiting_approval`, `agent_handoff`, `agent_completed`, `agent_error`, `run_completed`, `run_cancelled`). Implement `dictionaries` for `'es'` and `'en'` covering top bar, canvas controls, inspector tabs, approval actions, modals, export/import, and error states.

- [ ] **Step 5: Run tests and typecheck**
  Run: `npx vitest run tests/i18n.test.ts` and `npx tsc --noEmit`
  Expected: PASS (0 TS errors).

- [ ] **Step 6: Commit**
  `git add .` and `git commit -m "chore: scaffold pixel-ai-office with domain types and bilingual i18n"`

---

### Task 2: Providers Catalog, Bilingual Templates & LocalStorage Repository

**Files:**
- Create: `src/lib/providers.ts`
- Create: `src/lib/templates.ts`
- Create: `src/lib/storage.ts`
- Test: `tests/storage.test.ts`

**Interfaces:**
- Consumes: `src/lib/types.ts` (`Locale`, `ProviderId`, `DeskSlot`, `AvatarId`, `AgentConfig`, `OfficeConfig`, `WorkflowRun`, `ProviderKeyMap`)
- Produces:
  - `src/lib/providers.ts`: `PROVIDER_CATALOG`, `resolveAgentModel(office: OfficeConfig, agent: AgentConfig): { provider: ProviderId; model: string }`
  - `src/lib/templates.ts`: `createSeededOffices(locale: Locale): OfficeConfig[]`, `getExamplePrompt(templateKey: 'dev-squad' | 'research-studio', locale: Locale): string`, `createNewAgentConfig(deskSlot: DeskSlot, order: number, locale: Locale): AgentConfig`
  - `src/lib/storage.ts`: `OfficeRepository` interface, `LocalStorageRepository`, `exportOfficesJson(offices: OfficeConfig[]): string`, `parseImportedOfficesJson(raw: string): { ok: true; offices: OfficeConfig[] } | { ok: false; error: string }`, `ApiKeyStore` (`loadKeys`, `saveKeys`, `clearKeys`)

- [ ] **Step 1: Write the failing tests in `tests/storage.test.ts`**

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { LocalStorageRepository, exportOfficesJson, parseImportedOfficesJson } from '@/lib/storage';
import { createSeededOffices } from '@/lib/templates';
import { resolveAgentModel } from '@/lib/providers';
import type { WorkflowRun } from '@/lib/types';

// In-memory Storage mock supporting simulated QuotaExceededError
function createMemoryStorage(maxItems?: number): Storage { /* ... */ }

describe('providers & templates', () => {
  it('seeds dev-squad and research-studio in both es and en with valid unique deskSlots', () => {
    for (const locale of ['es', 'en'] as const) {
      const offices = createSeededOffices(locale);
      expect(offices.map((o) => o.templateKey)).toEqual(['dev-squad', 'research-studio']);
      for (const office of offices) {
        expect(office.agents).toHaveLength(3);
        expect(new Set(office.agents.map((a) => a.deskSlot)).size).toBe(3);
      }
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
});

describe('LocalStorageRepository & JSON import/export', () => {
  it('recovers gracefully from corrupted JSON in localStorage by seeding defaults', () => {
    const store = createMemoryStorage();
    store.setItem('pixelops:offices', '{broken json');
    const repo = new LocalStorageRepository(store, 'es');
    expect(repo.listOffices()).toHaveLength(2);
  });

  it('enforces FIFO limit of 20 workflow runs', () => {
    const repo = new LocalStorageRepository(createMemoryStorage(), 'es');
    for (let i = 0; i < 25; i++) {
      repo.saveRun({ id: `run-${i}`, officeId: 'dev', officeName: 'Dev', mode: 'demo', prompt: `p${i}`, status: 'completed', steps: [], createdAt: new Date(i * 1000).toISOString() } as WorkflowRun);
    }
    const runs = repo.listRuns();
    expect(runs).toHaveLength(20);
    expect(runs[0].id).toBe('run-24');
    expect(runs[19].id).toBe('run-5');
  });

  it('rejects imported JSON with duplicate deskSlot or >6 agents without throwing', () => {
    const [dev] = createSeededOffices('es');
    const dup = { ...dev, agents: [dev.agents[0], { ...dev.agents[1], deskSlot: dev.agents[0].deskSlot }] };
    expect(parseImportedOfficesJson(JSON.stringify([dup])).ok).toBe(false);
    const validRaw = exportOfficesJson([dev]);
    const parsed = parseImportedOfficesJson(validRaw);
    expect(parsed.ok).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/storage.test.ts`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/lib/providers.ts`, `src/lib/templates.ts`, and `src/lib/storage.ts`**
  - `PROVIDER_CATALOG` lists curated current model IDs per provider:
    - `google`: `gemini-3.8-flash` (default), `gemini-4-neon`, `gemini-4-argon`
    - `openai`: `gpt-5.4-mini`, `gpt-5.4`, `gpt-5.4-nano`
    - `anthropic`: `claude-sonnet-4.6`, `claude-sonnet-5.5`, `claude-opus-5.5`
  - `createSeededOffices(locale)` returns **Dev Squad** (Architect with `requireApproval: true`, Developer, Code Reviewer & QA) and **Research Studio** (Researcher, Synthesizer with `requireApproval: true`, Tutor & Evaluator) with sharp, non-chatty system prompts.
  - `LocalStorageRepository` wraps all reads in `try/catch` + `zod` schema validation, trims oldest runs when `saveRun` exceeds 20 or hits `QuotaExceededError`. `parseImportedOfficesJson` validates structure, `agents.length <= 6`, `agents.length >= 1`, and unique `deskSlot` values per office.
  - `ApiKeyStore` defaults to `sessionStorage` and supports optional `rememberInLocalStorage` boolean flag.

- [ ] **Step 4: Run tests and typecheck**
  Run: `npx vitest run tests/storage.test.ts` and `npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
  `git add src/lib/providers.ts src/lib/templates.ts src/lib/storage.ts tests/storage.test.ts`
  `git commit -m "feat: add provider catalog, bilingual templates, and resilient local repository"`

---

### Task 3: Workflow Orchestrator State Machine & Demo Runner

**Files:**
- Create: `src/lib/runner.ts`
- Create: `src/lib/orchestrator.ts`
- Test: `tests/orchestrator.test.ts`

**Interfaces:**
- Consumes: `src/lib/types.ts`, `src/lib/providers.ts` (`resolveAgentModel`)
- Produces:
  - `src/lib/runner.ts`:
    - `AgentRunInput` (`{ office, agent, prompt, previousSteps, feedback, locale, signal }`)
    - `AgentRunResult` (`{ text: string; usage?: { inputTokens?: number; outputTokens?: number } }`)
    - `AgentRunner` interface (`run(input: AgentRunInput, onChunk: (delta: string) => void): Promise<AgentRunResult>`)
    - `DemoAgentRunner` class (accepts `{ chunkDelayMs?: number }` so tests run with `0ms` delay)
  - `src/lib/orchestrator.ts`:
    - `EventBus` class (`subscribe(fn: (e: OfficeEvent) => void): () => void`, `emit(e: OfficeEvent): void`)
    - `WorkflowOrchestrator` class with `getRun()`, `start(office, prompt, runner, mode, locale)`, `approve()`, `requestRevision(feedback)`, `retryCurrentStep()`, `cancel()`, `onRunChange(fn)`

- [ ] **Step 1: Write the failing tests in `tests/orchestrator.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { EventBus, WorkflowOrchestrator } from '@/lib/orchestrator';
import { DemoAgentRunner } from '@/lib/runner';
import { createSeededOffices } from '@/lib/templates';
import type { OfficeEvent } from '@/lib/types';

describe('WorkflowOrchestrator', () => {
  it('pauses on requireApproval, supports revision with feedback, then completes remaining steps', async () => {
    const bus = new EventBus();
    const events: OfficeEvent[] = [];
    bus.subscribe((e) => events.push(e));
    const [dev] = createSeededOffices('es'); // agent 0 has requireApproval: true
    const orch = new WorkflowOrchestrator(bus, { handoffDelayMs: 0 });
    const runner = new DemoAgentRunner({ chunkDelayMs: 0 });

    await orch.start(dev, 'Crear un rate limiter en TypeScript', runner, 'demo', 'es');
    expect(orch.getRun()?.status).toBe('waiting_approval');
    expect(orch.getRun()?.steps[0].status).toBe('waiting_approval');

    await orch.requestRevision('Usar token bucket en vez de ventana fija');
    expect(orch.getRun()?.steps[0].revisionCount).toBe(1);
    expect(orch.getRun()?.steps[0].feedbackHistory).toContain('Usar token bucket en vez de ventana fija');

    await orch.approve();
    expect(orch.getRun()?.status).toBe('completed');
    expect(orch.getRun()?.steps.every((s) => s.status === 'approved')).toBe(true);
    expect(events.some((e) => e.type === 'agent_handoff')).toBe(true);
    expect(events.some((e) => e.type === 'run_completed')).toBe(true);
  });

  it('rejects double-start while active and aborts cleanly on cancel without leaking chunks', async () => {
    const bus = new EventBus();
    const orch = new WorkflowOrchestrator(bus);
    const [dev] = createSeededOffices('en');
    // Custom slow runner that honors signal
    // Verify second start() throws or is rejected, and cancel() sets status = 'cancelled'
  });

  it('handles runner errors and allows single-step retry without losing prior approved steps', async () => {
    // Runner fails on step 1 first time, succeeds on retryCurrentStep()
    // Assert step 0 output preserved and final status === 'completed'
  });

  it('DemoAgentRunner generates contextual fallback for custom prompts and newly hired agents', async () => {
    const runner = new DemoAgentRunner({ chunkDelayMs: 0 });
    const [dev] = createSeededOffices('es');
    const hired = { ...dev.agents[0], id: 'custom-sec', name: 'SecBot', role: 'Security Auditor', deskSlot: 3 as const, order: 3 };
    let streamed = '';
    const res = await runner.run(
      { office: dev, agent: hired, prompt: 'Auditar webhook de pagos', previousSteps: [], locale: 'es', signal: new AbortController().signal },
      (d) => { streamed += d; }
    );
    expect(streamed).toContain('Auditar webhook de pagos');
    expect(res.text).toBe(streamed);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/orchestrator.test.ts`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `src/lib/runner.ts` and `src/lib/orchestrator.ts`**
  - `DemoAgentRunner`: ships rich, realistic bilingual (`es`/`en`) curated demo responses for *Dev Squad* (all 3 agents) and *Research Studio* (all 3 agents), plus a contextual fallback generator when `prompt` is custom or `agent.id` is a hired/custom agent. Honors `AbortSignal` between chunks.
  - `WorkflowOrchestrator`: enforces single active run, sorts agents by `order`, emits `run_started` → `agent_walking` → `agent_working` → `agent_chunk` → (`agent_waiting_approval` or `agent_completed` + `agent_handoff`) → `run_completed`. Cancelling calls `abortController.abort()` and ignores late callbacks via run/step generation token.

- [ ] **Step 4: Run tests and typecheck**
  Run: `npx vitest run tests/orchestrator.test.ts` and `npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
  `git add src/lib/runner.ts src/lib/orchestrator.ts tests/orchestrator.test.ts`
  `git commit -m "feat: add workflow orchestrator state machine and bilingual demo runner"`

---

### Task 4: Multi-Provider Streaming API Routes (`Vercel AI SDK`)

**Files:**
- Create: `src/app/api/providers/status/route.ts`
- Create: `src/app/api/agent/run/route.ts`
- Create: `src/lib/api-runner.ts`
- Test: `tests/api-agent-run.test.ts`

**Interfaces:**
- Consumes: `src/lib/types.ts`, `src/lib/providers.ts`, `src/lib/runner.ts` (`AgentRunner`)
- Produces:
  - `GET /api/providers/status` → `200 { google: boolean; openai: boolean; anthropic: boolean }`
  - `POST /api/agent/run` → NDJSON stream (`{"type":"delta","text":"..."}`, `{"type":"usage","inputTokens":N,"outputTokens":M}`, `{"type":"error","message":"..."}`) or structured JSON error (`400`/`401`/`502`)
  - `src/lib/api-runner.ts`: `ApiAgentRunner` implementing `AgentRunner` (takes `getApiKey: (provider: ProviderId) => string | undefined`)

- [ ] **Step 1: Verify installed `ai` SDK docs before writing code**
  Check `node_modules/ai/package.json` and read `streamText` + `createGoogleGenerativeAI` / `createOpenAI` / `createAnthropic` signatures in `node_modules/@ai-sdk/*/dist/` or `node_modules/ai/docs/` per `ai-sdk` skill instructions.

- [ ] **Step 2: Write the failing route & client runner tests in `tests/api-agent-run.test.ts`**

```ts
import { describe, it, expect, vi } from 'vitest';
import { POST } from '@/app/api/agent/run/route';
import { GET as getStatus } from '@/app/api/providers/status/route';

describe('/api/providers/status', () => {
  it('returns only booleans and never exposes raw env key values', async () => {
    const res = await getStatus();
    const json = await res.json();
    expect(typeof json.google).toBe('boolean');
    expect(typeof json.openai).toBe('boolean');
    expect(typeof json.anthropic).toBe('boolean');
  });
});

describe('POST /api/agent/run', () => {
  it('returns 400 on invalid payload', async () => {
    const req = new Request('http://localhost/api/agent/run', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ provider: 'unknown' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it('returns 401 when neither header key nor server env key is present, never echoing keys', async () => {
    const req = new Request('http://localhost/api/agent/run', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        provider: 'openai',
        model: 'gpt-5.4-mini',
        systemPrompt: 'You are a reviewer.',
        userPrompt: 'Review this snippet',
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.code).toBe('MISSING_API_KEY');
  });
});
```

- [ ] **Step 3: Run test to verify it fails**
  Run: `npx vitest run tests/api-agent-run.test.ts`
  Expected: FAIL with module not found.

- [ ] **Step 4: Implement `/api/providers/status`, `/api/agent/run`, and `src/lib/api-runner.ts`**
  - Validate request body with `zod` (`provider`, `model`, `systemPrompt`, `userPrompt`).
  - Resolve API key: `req.headers.get('x-provider-api-key')?.trim() || process.env[ENV_MAP[provider]]`. If missing, return `401 { code: 'MISSING_API_KEY', message: ... }`. Never log the key or include it in error strings.
  - Instantiate provider via `createGoogleGenerativeAI({ apiKey })`, `createOpenAI({ apiKey })`, or `createAnthropic({ apiKey })`, call `streamText({ model, system, prompt, abortSignal: req.signal })`, and stream NDJSON lines (`delta` chunks + final `usage` chunk).
  - Implement `ApiAgentRunner` to assemble context (user task + approved previous steps + revision feedback), call `/api/agent/run` with `x-provider-api-key` and `signal`, parse NDJSON lines cleanly even across arbitrary chunk boundaries, and throw typed errors for clean UI mapping.

- [ ] **Step 5: Run tests and typecheck**
  Run: `npx vitest run tests/api-agent-run.test.ts` and `npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 6: Commit**
  `git add src/app/api/ src/lib/api-runner.ts tests/api-agent-run.test.ts`
  `git commit -m "feat: add multi-provider AI SDK streaming routes and ApiAgentRunner"`

---

### Task 5: Pixel-Art Grid Map, BFS Pathfinding & Procedural Sprite Engine

**Files:**
- Create: `src/lib/canvas/office-map.ts`
- Create: `src/lib/canvas/sprites.ts`
- Create: `src/lib/canvas/engine.ts`
- Test: `tests/office-map.test.ts`

**Interfaces:**
- Consumes: `src/lib/types.ts` (`AgentConfig`, `AgentStatus`, `AvatarId`, `DeskSlot`, `OfficeEvent`)
- Produces:
  - `src/lib/canvas/office-map.ts`: `MAP_COLS = 24`, `MAP_ROWS = 16`, `TILE_SIZE = 16`, `DESK_SLOTS` (6 entries with `{ slot, deskTile, chairTile, handoffTile }`), `LOUNGE_SPOTS`, `isWalkable(col, row): boolean`, `findPathBFS(start: GridPoint, goal: GridPoint): GridPoint[]`, `hitTestGrid(col, row, agents): { type: 'agent'; agentId: string } | { type: 'empty_desk'; deskSlot: DeskSlot } | null`
  - `src/lib/canvas/sprites.ts`: `drawOfficeBackground(ctx)`, `drawDesk(ctx, slot, occupied, monitorActive, time)`, `drawAgentSprite(ctx, px, py, avatarId, state, facing, frame)`, `drawStatusBubble(ctx, px, py, status, time)`
  - `src/lib/canvas/engine.ts`: `OfficeCanvasEngine` class (`attach(canvas)`, `detach()`, `setAgents(agents)`, `setMissionTitle(title)`, `handleEvent(event)`, `setSelectedAgent(id)`, `getHoveredTarget()`)

- [ ] **Step 1: Write the failing pathfinding & hit-test tests in `tests/office-map.test.ts`**

```ts
import { describe, it, expect } from 'vitest';
import { DESK_SLOTS, LOUNGE_SPOTS, MAP_COLS, MAP_ROWS, findPathBFS, isWalkable } from '@/lib/canvas/office-map';

describe('office-map & BFS pathfinding', () => {
  it('defines 6 distinct desks with walkable chair and handoff tiles', () => {
    expect(DESK_SLOTS).toHaveLength(6);
    for (const d of DESK_SLOTS) {
      expect(isWalkable(d.chairTile.col, d.chairTile.row)).toBe(true);
      expect(isWalkable(d.handoffTile.col, d.handoffTile.row)).toBe(true);
    }
  });

  it('finds a valid walkable path from lounge to every desk chair without crossing solid tiles', () => {
    for (const d of DESK_SLOTS) {
      const path = findPathBFS(LOUNGE_SPOTS[0], d.chairTile);
      expect(path.length).toBeGreaterThan(0);
      expect(path[path.length - 1]).toEqual(d.chairTile);
      for (const step of path) {
        expect(step.col).toBeGreaterThanOrEqual(0);
        expect(step.col).toBeLessThan(MAP_COLS);
        expect(step.row).toBeGreaterThanOrEqual(0);
        expect(step.row).toBeLessThan(MAP_ROWS);
        expect(isWalkable(step.col, step.row)).toBe(true);
      }
    }
  });

  it('handles identical start/goal and solid goal tile by targeting nearest walkable neighbor', () => {
    const p = LOUNGE_SPOTS[0];
    expect(findPathBFS(p, p)).toEqual([]);
    const solidDesk = DESK_SLOTS[0].deskTile;
    const toDesk = findPathBFS(LOUNGE_SPOTS[0], solidDesk);
    expect(toDesk.length).toBeGreaterThan(0);
    expect(isWalkable(toDesk[toDesk.length - 1].col, toDesk[toDesk.length - 1].row)).toBe(true);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**
  Run: `npx vitest run tests/office-map.test.ts`
  Expected: FAIL with module not found.

- [ ] **Step 3: Implement `office-map.ts`, `sprites.ts`, and `engine.ts`**
  - `office-map.ts`: warm indie office grid (`24×16`) with perimeter walls, top-left coffee/lounge area, top-center mission whiteboard, 2 rows × 3 columns of desks (`DESK_SLOTS[0..5]`), decorative plants/bookshelves. Pure 4-directional `findPathBFS` with fallback to nearest walkable neighbor when `goal` is solid.
  - `sprites.ts`: crisp pixel-art drawing primitives (warm wood floor, carpets, cream/walnut desks, animated coffee steam, glowing PC monitors with scrolling code lines when active, 6 character sprites with idle breathing, walking leg-cycle, typing arm-cycle, carrying envelope during handoff, and crisp pixel bubbles `!`, `✓`, `×`, `...`).
  - `engine.ts`: `requestAnimationFrame` delta-time loop (clamped `dt <= 0.1s`, paused on `document.hidden`), smooth pixel movement along BFS paths, click & hover coordinate mapping scaled cleanly across responsive sizes.

- [ ] **Step 4: Run tests and typecheck**
  Run: `npx vitest run tests/office-map.test.ts` and `npx tsc --noEmit`
  Expected: PASS.

- [ ] **Step 5: Commit**
  `git add src/lib/canvas/ tests/office-map.test.ts`
  `git commit -m "feat: add 24x16 pixel-art office canvas engine, sprites, and BFS pathfinding"`

---

### Task 6: Bilingual Mobile-First UI, Inspector Panel, Modals & PWA Metadata

**Files:**
- Create: `src/components/MarkdownView.tsx`
- Create: `src/components/TopBar.tsx`
- Create: `src/components/OfficeCanvas.tsx`
- Create: `src/components/InspectorPanel.tsx`
- Create: `src/components/ApiKeysModal.tsx`
- Create: `src/components/HireAgentModal.tsx`
- Create: `src/components/HistoryModal.tsx`
- Create: `src/app/manifest.ts`
- Modify: `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`

**Interfaces:**
- Consumes: All modules from Tasks 1–5 (`types`, `i18n`, `providers`, `templates`, `storage`, `runner`, `api-runner`, `orchestrator`, `canvas/engine`)
- Produces: Complete interactive Next.js App Router application at `/` + `/manifest.webmanifest`.

- [ ] **Step 1: Build `MarkdownView.tsx` and `OfficeCanvas.tsx`**
  - `MarkdownView.tsx`: renders agent output with `react-markdown` + `remark-gfm` (never `dangerouslySetInnerHTML`), styled prose + syntax-clean fenced code blocks with one-click copy button.
  - `OfficeCanvas.tsx`: hosts `<canvas>` wired to `OfficeCanvasEngine`, crisp `image-rendering: pixelated`, hover tooltip pill, click-agent selection, click-empty-desk opens `HireAgentModal` prefilled with that `deskSlot`, plus floating mission prompt bar with quick example prompt button and **Launch / Cancel** button.

- [ ] **Step 2: Build `InspectorPanel.tsx`**
  - 3 clean tabs: **Live / Agent**, **Deliverables**, **Configure Agent**.
  - **Live / Agent:** selected/active agent header (name, role, status badge, resolved provider/model, elapsed time & tokens), streaming `MarkdownView`, and when `waiting_approval`: optional revision feedback input + large thumb-friendly **Approve & Continue** / **Request Revision** buttons; when `error`: clear error banner + **Retry Step** button.
  - **Deliverables:** accordion/cards for every step output + **Copy Final Markdown** and **Download `.md`** buttons.
  - **Configure Agent:** edit `name`, `role`, `avatarId`, `provider`/`model` (inherit office default or override + custom model ID input), `systemPrompt`, `requireApproval` toggle, move step up/down (`order`), and remove agent (if >1 agent remains).

- [ ] **Step 3: Build `TopBar.tsx` and Modals (`ApiKeysModal`, `HireAgentModal`, `HistoryModal`)**
  - `TopBar.tsx`: brand mark (`PixelOps`), office switcher dropdown + create/duplicate/delete + **Export / Import JSON** menu, **Demo | Real** segmented toggle, **ES | EN** language toggle, API Keys button (with status dot), History button, mobile overflow menu so phones stay uncluttered.
  - `ApiKeysModal.tsx`: Google Gemini / OpenAI / Anthropic key inputs, server `.env` availability indicator from `/api/providers/status`, explicit checkbox *"Remember keys in this browser (`localStorage`)"* unchecked by default (`sessionStorage`), clear notice that keys are never stored on the server.
  - `HireAgentModal.tsx`: pick free `deskSlot` (up to 6 total), avatar style preview, name, role, system prompt, approval toggle.
  - `HistoryModal.tsx`: lists up to 20 saved runs from `OfficeRepository`, inspect past run outputs or delete run.

- [ ] **Step 4: Wire `src/app/page.tsx`, `src/app/layout.tsx`, and `src/app/manifest.ts`**
  - Add PWA web manifest (`name: 'PixelOps — Pixel AI Office'`, `display: 'standalone'`, theme colors) and responsive viewport metadata.
  - Wire `LocalStorageRepository`, `EventBus`, `WorkflowOrchestrator`, `DemoAgentRunner`, `ApiAgentRunner`, and locale persistence seamlessly inside `src/app/page.tsx`. Ensure Demo Mode works immediately on first load with zero setup.

- [ ] **Step 5: Run full unit test suite, strict typecheck, and production build**
  Run: `npx vitest run`, `npx tsc --noEmit`, `npm run build`
  Expected: All tests PASS, 0 TS errors, production Next.js build succeeds cleanly.

- [ ] **Step 6: Commit**
  `git add src/components/ src/app/`
  `git commit -m "feat: build bilingual mobile-first pixel office UI, inspector, and modals"`

---

### Task 7: Live Browser Verification (Desktop & Mobile) & Polish

**Files:**
- Modify: any UI/canvas polish fixes discovered during live inspection

**Interfaces:**
- Consumes: Built Next.js app from Task 6
- Produces: Verified production-ready V1 ready to deploy to Vercel.

- [ ] **Step 1: Start local Next.js dev server and inspect in a real browser**
  Verify end-to-end flows on **Desktop (1280×800)** and **Mobile (390×844)**:
  1. First load opens in **Demo Mode** cleanly with 3 animated pixel-art agents on *Dev Squad* and zero console errors.
  2. Click **ES | EN** toggle — UI, template labels, and example prompt switch cleanly.
  3. Launch a Demo run → verify agent 1 walks to desk, monitor lights up, text streams live, pauses at `waiting_approval` with `!` bubble.
  4. Submit revision feedback → verify revision re-runs cleanly; then click **Approve** → verify handoff animation walks to agent 2 and completes through agent 3.
  5. Test **Deliverables** copy/download Markdown, **+ Hire Agent** on empty desk 4 (new pixel character appears), **Switch to Research Studio**, and **Export / Import JSON**.
  6. Test switching to **Real Mode** without a key → verify helpful prompt to open API Keys modal (never a raw crash).

- [ ] **Step 2: Fix any visual or interaction issues found, re-run verification commands**
  Run: `npx vitest run`, `npx tsc --noEmit`, `npm run build`
  Expected: All PASS with zero errors.

- [ ] **Step 3: Final commit**
  `git commit -m "chore: polish pixel office UI and verify desktop/mobile flows"`
