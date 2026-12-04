import type {
  AgentConfig,
  Locale,
  OfficeConfig,
  StepExecution,
  TokenUsage,
} from '@/lib/types';
import { getExamplePrompt } from '@/lib/templates';

export interface AgentRunInput {
  office: OfficeConfig;
  agent: AgentConfig;
  prompt: string;
  previousSteps: StepExecution[];
  feedback?: string;
  locale: Locale;
  signal: AbortSignal;
}

export interface AgentRunResult {
  text: string;
  usage?: TokenUsage;
}

export interface AgentRunner {
  run(input: AgentRunInput, onChunk: (delta: string) => void): Promise<AgentRunResult>;
}

const DEMO_SCRIPTS: Record<Locale, Record<string, string>> = {
  es: {
    'dev-architect': `## 1. Alcance y Decisiones Clave
- **Algoritmo:** *Token Bucket* en memoria con recarga continua (\`tokens += elapsed * refillRate\`), ideal para absorber ráfagas cortas sin bloquear tráfico legítimo.
- **Extensibilidad:** Abstraer el almacén tras una interfaz \`RateLimitStore\` para comenzar en memoria (V1) y migrar a Redis/Upstash sin cambiar el middleware.

## 2. Estructura e Interfaces TypeScript
\`\`\`ts
export interface RateLimitConfig {
  capacity: number;        // máximo de tokens en el balde
  refillPerSecond: number; // tokens agregados por segundo
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

export interface TokenBucketLimiter {
  consume(key: string, cost?: number, nowMs?: number): RateLimitDecision;
}
\`\`\`

## 3. Casos Borde y Riesgos
1. **Reloj retrocediendo o \`nowMs\` desordenado:** usar \`Math.max(0, nowMs - bucket.lastRefillMs)\`.
2. **Fuga de memoria por muchas IPs:** limpiar entradas inactivas (TTL) o limitar el tamaño máximo del \`Map\`.
3. **Costo mayor a la capacidad:** rechazar determinísticamente con \`allowed: false\`.`,

    'dev-engineer': `## Implementación — \`src/lib/token-bucket.ts\`
\`\`\`ts
export interface RateLimitConfig {
  capacity: number;
  refillPerSecond: number;
  maxEntries?: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

interface BucketState {
  tokens: number;
  lastRefillMs: number;
}

export class TokenBucketLimiter {
  private readonly buckets = new Map<string, BucketState>();
  private readonly maxEntries: number;

  constructor(private readonly config: RateLimitConfig) {
    if (config.capacity <= 0 || config.refillPerSecond <= 0) {
      throw new Error('capacity and refillPerSecond must be positive');
    }
    this.maxEntries = config.maxEntries ?? 10_000;
  }

  consume(key: string, cost = 1, nowMs = Date.now()): RateLimitDecision {
    const state = this.buckets.get(key) ?? {
      tokens: this.config.capacity,
      lastRefillMs: nowMs,
    };

    const elapsedSec = Math.max(0, nowMs - state.lastRefillMs) / 1000;
    const refilled = Math.min(
      this.config.capacity,
      state.tokens + elapsedSec * this.config.refillPerSecond
    );

    if (refilled < cost) {
      const deficit = cost - refilled;
      const retryAfterMs = Math.ceil((deficit / this.config.refillPerSecond) * 1000);
      this.touch(key, { tokens: refilled, lastRefillMs: nowMs });
      return { allowed: false, remaining: Math.floor(refilled), retryAfterMs };
    }

    const nextTokens = refilled - cost;
    this.touch(key, { tokens: nextTokens, lastRefillMs: nowMs });
    return { allowed: true, remaining: Math.floor(nextTokens), retryAfterMs: 0 };
  }

  private touch(key: string, state: BucketState): void {
    this.buckets.delete(key);
    this.buckets.set(key, state);
    if (this.buckets.size > this.maxEntries) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) this.buckets.delete(oldestKey);
    }
  }
}
\`\`\`

### Uso en un Route Handler de Next.js
\`\`\`ts
const limiter = new TokenBucketLimiter({ capacity: 10, refillPerSecond: 2 });
const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'anon';
const decision = limiter.consume(ip);
if (!decision.allowed) {
  return Response.json(
    { error: 'Too many requests' },
    { status: 429, headers: { 'Retry-After': String(Math.ceil(decision.retryAfterMs / 1000)) } }
  );
}
\`\`\``,

    'dev-reviewer': `## 1. Hallazgos de Auditoría (QA & Seguridad)
- **[Importante] Validación de \`cost\`:** Si alguien llama \`consume(key, 0)\` o con \`cost < 0\`, el balde podría sumar tokens indebidamente. Validar \`if (cost <= 0) throw new RangeError('cost must be > 0')\`.
- **[Medio] Entorno Serverless (Vercel):** Un \`Map\` en memoria se reinicia entre invocaciones frías; documentar claramente que para multi-instancia conviene reemplazar por Upstash Redis.
- **[OK] Evicción LRU:** El patrón \`delete + set\` acota la memoria frente a ataques de rotación de IPs.

## 2. Suite de Tests Unitarios (\`Vitest\`)
\`\`\`ts
import { describe, it, expect } from 'vitest';
import { TokenBucketLimiter } from '@/lib/token-bucket';

describe('TokenBucketLimiter', () => {
  it('permite ráfagas hasta la capacidad y rechaza el exceso', () => {
    const limiter = new TokenBucketLimiter({ capacity: 2, refillPerSecond: 1 });
    expect(limiter.consume('ip-1', 1, 1000).allowed).toBe(true);
    expect(limiter.consume('ip-1', 1, 1000).allowed).toBe(true);
    const blocked = limiter.consume('ip-1', 1, 1000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBe(1000);
  });

  it('recarga tokens con el paso del tiempo sin superar capacity', () => {
    const limiter = new TokenBucketLimiter({ capacity: 2, refillPerSecond: 1 });
    limiter.consume('ip-1', 2, 1000);
    const next = limiter.consume('ip-1', 1, 5000);
    expect(next.allowed).toBe(true);
    expect(next.remaining).toBe(1);
  });
});
\`\`\``,

    'res-researcher': `## 1. Mapa Conceptual — Índices en PostgreSQL
- **B-Tree (por defecto):** Árbol balanceado de páginas ordenadas. Soporta igualdad (\`=\`), rangos (\`<\`, \`>\`, \`BETWEEN\`), ordenamiento (\`ORDER BY\`) y búsquedas por prefijo (\`LIKE 'abc%'\`).
- **Hash:** Tabla hash de 32 bits que mapea el valor directo a un bucket. **Solo** soporta igualdad exacta (\`=\`).

## 2. Conceptos Prerequisito
- **Heap vs. Index:** La tabla guarda tuplas sin orden garantizado (*heap*); el índice guarda punteros (*CTID*) hacia esas páginas.
- **Selectividad:** Un índice solo conviene si filtra una fracción chica de filas; si no, el planificador elige *Sequential Scan*.

## 3. Comparativa Clave
| Dimensión | B-Tree | Hash |
| :--- | :--- | :--- |
| Operadores | \`=, <, <=, >, >=, BETWEEN, IS NULL\` | Solo \`=\` |
| \`ORDER BY\` sin sort extra | Sí | No |
| Columnas compuestas | Sí | No |
| Tamaño con strings largos | Más grande (guarda el valor) | Más compacto (guarda hash de 4 bytes) |`,

    'res-synthesizer': `## Guía Rápida para Dominar B-Tree vs Hash

### La intuición en una frase
- Pensá en **B-Tree** como el índice alfabético de una enciclopedia: encontrás un tema exacto *y* todos los vecinos en orden.
- Pensá en **Hash** como un casillero con número secreto: vas directo a una coincidencia exacta, pero no podés pedir "todos los casilleros entre A y F".

### Ejemplos prácticos en SQL
\`\`\`sql
-- Caso 1: B-Tree (95% de los casos: fechas, IDs, rangos y orden)
CREATE INDEX idx_orders_created_at ON orders (created_at DESC);

-- Caso 2: Hash (solo igualdad exacta sobre valores largos como URLs o hashes)
CREATE INDEX idx_links_url_hash ON short_links USING HASH (original_url);
\`\`\`

### Los 3 errores más comunes
1. **Usar Hash "porque suena más rápido":** En PostgreSQL moderno, B-Tree casi iguala la velocidad en igualdad y además habilita *Index-Only Scans* y ordenamiento.
2. **Crear índices sin verificar con \`EXPLAIN (ANALYZE, BUFFERS)\`:** Un índice que nunca se usa igual frena cada \`INSERT\` y \`UPDATE\`.
3. **Olvidar el orden en índices compuestos B-Tree:** Un índice en \`(user_id, created_at)\` acelera filtros por \`user_id\`, pero no uno que solo filtre por \`created_at\`.`,

    'res-tutor': `## 1. Flashcards de Repaso Activo
1. **P:** ¿Qué operadores soporta un índice Hash en PostgreSQL?
   **R:** Únicamente igualdad exacta (\`=\`).
2. **P:** ¿Por qué un índice B-Tree puede evitar un paso de \`Sort\`?
   **R:** Porque sus entradas ya están almacenadas en orden ascendente/descendente.
3. **P:** ¿Cuándo puede un índice Hash ocupar menos disco que un B-Tree?
   **R:** Cuando indexás textos muy largos (ej. URLs), ya que solo guarda el hash de 4 bytes.
4. **P:** ¿Puede un índice Hash ser \`UNIQUE\` o compuesto?
   **R:** No en PostgreSQL; para eso se usa B-Tree.
5. **P:** ¿Qué comando usás para comprobar si tu índice realmente se está usando?
   **R:** \`EXPLAIN (ANALYZE, BUFFERS) SELECT ...\`.

## 2. Ejercicios Prácticos
- **Nivel 1:** Tenés \`SELECT * FROM users WHERE email = $1\`. ¿Elegirías B-Tree o Hash? *(Pista: probablemente necesitás unicidad).*
- **Nivel 2:** Una tabla de eventos crece 1M de filas/día y consultás \`WHERE tenant_id = $1 AND created_at >= now() - interval '7 days'\`. Diseñá el índice compuesto correcto.

## 3. Plan de Repaso (15 min)
- **Min 0-5:** Respondé las 5 flashcards sin mirar las respuestas.
- **Min 5-12:** Probá ambos índices en una tabla local de 100k filas con \`EXPLAIN ANALYZE\`.
- **Min 12-15:** Anotá una regla personal de cuándo elegir B-Tree por defecto.`,
  },
  en: {
    'dev-architect': `## 1. Scope & Key Decisions
- **Algorithm:** In-memory *Token Bucket* with continuous refill (\`tokens += elapsed * refillRate\`), absorbing short bursts while capping sustained rate.
- **Extensibility:** Keep storage behind a clean \`RateLimitStore\` contract so V1 runs in memory and V2 swaps in Upstash Redis without touching route handlers.

## 2. File Layout & TypeScript Interfaces
\`\`\`ts
export interface RateLimitConfig {
  capacity: number;        // max burst tokens
  refillPerSecond: number; // sustained refill rate
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

export interface TokenBucketLimiter {
  consume(key: string, cost?: number, nowMs?: number): RateLimitDecision;
}
\`\`\`

## 3. Edge Cases & Risks
1. **Non-monotonic timestamps:** guard elapsed time with \`Math.max(0, nowMs - state.lastRefillMs)\`.
2. **Unbounded IP growth:** cap map entries with simple LRU eviction.
3. **Cost > capacity:** fail deterministically with \`allowed: false\`.`,

    'dev-engineer': `## Implementation — \`src/lib/token-bucket.ts\`
\`\`\`ts
export interface RateLimitConfig {
  capacity: number;
  refillPerSecond: number;
  maxEntries?: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
}

interface BucketState {
  tokens: number;
  lastRefillMs: number;
}

export class TokenBucketLimiter {
  private readonly buckets = new Map<string, BucketState>();
  private readonly maxEntries: number;

  constructor(private readonly config: RateLimitConfig) {
    if (config.capacity <= 0 || config.refillPerSecond <= 0) {
      throw new Error('capacity and refillPerSecond must be positive');
    }
    this.maxEntries = config.maxEntries ?? 10_000;
  }

  consume(key: string, cost = 1, nowMs = Date.now()): RateLimitDecision {
    const state = this.buckets.get(key) ?? {
      tokens: this.config.capacity,
      lastRefillMs: nowMs,
    };

    const elapsedSec = Math.max(0, nowMs - state.lastRefillMs) / 1000;
    const refilled = Math.min(
      this.config.capacity,
      state.tokens + elapsedSec * this.config.refillPerSecond
    );

    if (refilled < cost) {
      const deficit = cost - refilled;
      const retryAfterMs = Math.ceil((deficit / this.config.refillPerSecond) * 1000);
      this.touch(key, { tokens: refilled, lastRefillMs: nowMs });
      return { allowed: false, remaining: Math.floor(refilled), retryAfterMs };
    }

    const nextTokens = refilled - cost;
    this.touch(key, { tokens: nextTokens, lastRefillMs: nowMs });
    return { allowed: true, remaining: Math.floor(nextTokens), retryAfterMs: 0 };
  }

  private touch(key: string, state: BucketState): void {
    this.buckets.delete(key);
    this.buckets.set(key, state);
    if (this.buckets.size > this.maxEntries) {
      const oldestKey = this.buckets.keys().next().value;
      if (oldestKey !== undefined) this.buckets.delete(oldestKey);
    }
  }
}
\`\`\`

### Next.js Route Handler Usage
\`\`\`ts
const limiter = new TokenBucketLimiter({ capacity: 10, refillPerSecond: 2 });
const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'anon';
const decision = limiter.consume(ip);
if (!decision.allowed) {
  return Response.json(
    { error: 'Too many requests' },
    { status: 429, headers: { 'Retry-After': String(Math.ceil(decision.retryAfterMs / 1000)) } }
  );
}
\`\`\``,

    'dev-reviewer': `## 1. Code Review & Security Findings
- **[Important] Guard \`cost <= 0\`:** A zero or negative cost would silently mint tokens or bypass throttling. Add \`if (cost <= 0) throw new RangeError('cost must be > 0')\`.
- **[Medium] Serverless cold starts:** An in-memory \`Map\` is per-instance; document Upstash Redis as the production multi-region backing store.
- **[Good] Bounded LRU eviction:** \`delete + set\` prevents memory exhaustion under IP-rotation spikes.

## 2. Unit Test Suite (\`Vitest\`)
\`\`\`ts
import { describe, it, expect } from 'vitest';
import { TokenBucketLimiter } from '@/lib/token-bucket';

describe('TokenBucketLimiter', () => {
  it('allows burst up to capacity and blocks overflow with retryAfterMs', () => {
    const limiter = new TokenBucketLimiter({ capacity: 2, refillPerSecond: 1 });
    expect(limiter.consume('ip-1', 1, 1000).allowed).toBe(true);
    expect(limiter.consume('ip-1', 1, 1000).allowed).toBe(true);
    const blocked = limiter.consume('ip-1', 1, 1000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterMs).toBe(1000);
  });

  it('refills tokens over elapsed time capped at capacity', () => {
    const limiter = new TokenBucketLimiter({ capacity: 2, refillPerSecond: 1 });
    limiter.consume('ip-1', 2, 1000);
    const next = limiter.consume('ip-1', 1, 5000);
    expect(next.allowed).toBe(true);
    expect(next.remaining).toBe(1);
  });
});
\`\`\``,

    'res-researcher': `## 1. Concept Map — PostgreSQL Indexes
- **B-Tree (default):** Balanced ordered tree supporting equality (\`=\`), ranges (\`<\`, \`>\`, \`BETWEEN\`), sorting (\`ORDER BY\`), and prefix scans (\`LIKE 'abc%'\`).
- **Hash:** 32-bit hash bucket map supporting **only** exact equality (\`=\`).

## 2. Prerequisites
- **Heap vs. Index:** Table rows live unordered in heap pages; indexes store tuple pointers (*CTID*) to locate matching pages quickly.
- **Selectivity:** Indexes shine when filtering a small fraction of rows; otherwise Postgres picks a *Sequential Scan*.

## 3. Core Trade-off Table
| Dimension | B-Tree | Hash |
| :--- | :--- | :--- |
| Operators | \`=, <, <=, >, >=, BETWEEN, IS NULL\` | \`=\` only |
| Avoids \`Sort\` for \`ORDER BY\` | Yes | No |
| Multi-column & \`UNIQUE\` | Yes | No |
| Size on long text columns | Larger (stores value) | Smaller (stores 4-byte hash) |`,

    'res-synthesizer': `## Study Guide: B-Tree vs Hash in PostgreSQL

### One-Line Mental Model
- **B-Tree** is like a sorted encyclopedia index: jump straight to an entry *and* scan neighbors in order.
- **Hash** is like a locker number lookup: instant exact match, zero ordering.

### Practical SQL Examples
\`\`\`sql
-- Case 1: B-Tree (95% default choice: dates, IDs, ranges, sorting)
CREATE INDEX idx_orders_created_at ON orders (created_at DESC);

-- Case 2: Hash (exact equality on very wide text columns like URLs)
CREATE INDEX idx_links_url_hash ON short_links USING HASH (original_url);
\`\`\`

### Top 3 Learner Misconceptions
1. **Picking Hash because "O(1) sounds faster":** Modern Postgres B-Tree matches Hash closely for equality and unlocks *Index-Only Scans*.
2. **Skipping \`EXPLAIN (ANALYZE, BUFFERS)\`:** Unused indexes still slow down every \`INSERT\` and \`UPDATE\`.
3. **Wrong leading column in composite B-Tree:** An index on \`(user_id, created_at)\` helps queries filtering \`user_id\`, not \`created_at\` alone.`,

    'res-tutor': `## 1. Active-Recall Flashcards
1. **Q:** Which operator does a PostgreSQL Hash index support?
   **A:** Exact equality (\`=\`) only.
2. **Q:** Why can a B-Tree index eliminate a \`Sort\` node?
   **A:** Index entries are already maintained in sorted order.
3. **Q:** When can a Hash index be significantly smaller than B-Tree?
   **A:** When indexing long strings (like URLs), because it stores only a 4-byte hash.
4. **Q:** Can a Hash index enforce \`UNIQUE\` or span multiple columns?
   **A:** No — use B-Tree for both.
5. **Q:** How do you verify an index is actually used?
   **A:** Run \`EXPLAIN (ANALYZE, BUFFERS) SELECT ...\`.

## 2. Progressive Practice
- **Level 1:** Query \`SELECT * FROM users WHERE email = $1\`. B-Tree or Hash? *(Hint: uniqueness!)*
- **Level 2:** 1M events/day queried by \`WHERE tenant_id = $1 AND created_at >= now() - interval '7 days'\`. Design the composite index.

## 3. 15-Minute Review Plan
- **Min 0-5:** Answer all 5 flashcards from memory.
- **Min 5-12:** Benchmark both indexes locally on 100k rows with \`EXPLAIN ANALYZE\`.
- **Min 12-15:** Write down your personal default rule of thumb.`,
  },
};

function buildContextualDemoResponse(input: AgentRunInput): string {
  const { agent, prompt, previousSteps, feedback, locale, office } = input;
  const isDefaultTemplatePrompt =
    (office.templateKey === 'dev-squad' || office.templateKey === 'research-studio') &&
    prompt.trim().toLowerCase() === getExamplePrompt(office.templateKey, locale).trim().toLowerCase();

  const scripted = DEMO_SCRIPTS[locale][agent.id];
  if (scripted && (isDefaultTemplatePrompt || previousSteps.length >= 0) && !feedback && isDefaultTemplatePrompt) {
    return scripted;
  }

  const prevSummary =
    previousSteps.length > 0
      ? previousSteps[previousSteps.length - 1].agentRole
      : locale === 'es'
        ? 'la misión inicial'
        : 'the initial mission';

  if (scripted && isDefaultTemplatePrompt && feedback) {
    const note =
      locale === 'es'
        ? `> **Revisión aplicada según tu feedback:** _"${feedback}"_\n\n`
        : `> **Revision applied from your feedback:** _"${feedback}"_\n\n`;
    return `${note}${scripted}`;
  }

  if (locale === 'es') {
    const revisionBanner = feedback
      ? `> **Ajuste aplicado:** Se incorporó tu feedback: _"${feedback}"_\n\n`
      : '';
    return `${revisionBanner}## Entregable — ${agent.role} (${agent.name})

**Misión recibida:** ${prompt}
**Contexto tomado de:** ${prevSummary}

### Análisis y Plan de Acción
1. **Objetivo clave:** Aterrizar _"${prompt.slice(0, 90)}"_ desde la perspectiva de **${agent.role}**.
2. **Entregable concreto:**
   - Definición clara de alcance, criterios de éxito y supuestos principales.
   - Propuesta estructurada lista para que el siguiente especialista (o vos) la ejecute sin ambigüedades.
3. **Checklist de verificación:**
   - [x] Alineado con las instrucciones del rol (${agent.role}).
   - [x] Sin pasos redundantes ni pérdida de contexto.

> _Modo Demo activo: conectá una API Key en **API Keys** y cambiá a **Modo Real** para ejecutar este mismo flujo con Gemini, OpenAI o Anthropic._`;
  }

  const revisionBanner = feedback
    ? `> **Revision applied:** Incorporated your feedback: _"${feedback}"_\n\n`
    : '';
  return `${revisionBanner}## Deliverable — ${agent.role} (${agent.name})

**Mission:** ${prompt}
**Building on:** ${prevSummary}

### Analysis & Action Plan
1. **Core objective:** Address _"${prompt.slice(0, 90)}"_ from the **${agent.role}** perspective.
2. **Concrete deliverable:**
   - Clear scope, success criteria, and primary technical/conceptual trade-offs.
   - Actionable structure ready for handoff to the next specialist or direct use.
3. **Verification checklist:**
   - [x] Aligned with configured role instructions (${agent.role}).
   - [x] Concise, structured, and ready to export as Markdown.

> _Demo Mode active: add an API Key under **API Keys** and switch to **Real Mode** to run this exact workflow on Gemini, OpenAI, or Anthropic._`;
}

function delayWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  if (ms <= 0) {
    if (signal.aborted) {
      return Promise.reject(new DOMException('Aborted', 'AbortError'));
    }
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

export class DemoAgentRunner implements AgentRunner {
  private readonly chunkDelayMs: number;
  private readonly chunkSize: number;

  constructor(options?: { chunkDelayMs?: number; chunkSize?: number }) {
    this.chunkDelayMs = options?.chunkDelayMs ?? 18;
    this.chunkSize = options?.chunkSize ?? 18;
  }

  async run(input: AgentRunInput, onChunk: (delta: string) => void): Promise<AgentRunResult> {
    const fullText = buildContextualDemoResponse(input);
    let offset = 0;

    while (offset < fullText.length) {
      if (input.signal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      const next = fullText.slice(offset, offset + this.chunkSize);
      offset += this.chunkSize;
      onChunk(next);
      await delayWithAbort(this.chunkDelayMs, input.signal);
    }

    const approxOut = Math.max(40, Math.round(fullText.length / 4));
    const approxIn = Math.max(60, Math.round((input.prompt.length + input.agent.systemPrompt.length) / 4));
    return {
      text: fullText,
      usage: { inputTokens: approxIn, outputTokens: approxOut },
    };
  }
}
