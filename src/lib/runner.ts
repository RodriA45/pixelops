import type {
  AgentConfig,
  Locale,
  OfficeConfig,
  StepExecution,
  TokenUsage,
} from '@/lib/types';
import { getExamplePrompt, isBuiltinTemplateKey } from '@/lib/templates';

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
    'cre-strategist': `## 1. Estrategia Semanal — Cafetería de Especialidad
- **Público objetivo:** Vecinos de 22–40 años, freelancers con laptop y amantes del café artesanal que buscan un spot luminoso.
- **3 Pilares de Contenido:**
  1. **Detrás de cada taza:** Extracción de espresso en cámara lenta, tostadores locales y latte art.
  2. **Ritual de mañana / Home Office:** Promos de desayuno + WiFi rápido sin ruido excesivo.
  3. **Comunidad & Ediciones Limitadas:** Cata abierta de viernes y origen invitado de la semana.

## 2. Calendario de 7 Días
| Día | Formato | Gancho principal |
| :--- | :--- | :--- |
| Lun | Reel (15s) | *"3 señales de que estás tomando café quemado sin saberlo"* |
| Mié | Carrusel IG | *"Guía rápida: qué método elegir según tu gusto (Flat White vs V60)"* |
| Vie | TikTok / Story | *"Vení hoy de 16 a 18 hs: mini cata gratis de grano colombiano"* |
| Dom | Reel Lifestyle | *"Tu mesa de domingo ya tiene reserva: medialunas tibias + espresso doble"* |`,

    'cre-writer': `## 1. Guion Reel / TikTok #1 (18 segundos)
- **Hook (0–3s):** _(Plano detalle cayendo el espresso sobre hielo)_ **"¿Pedís café con leche y te sabe amargo? El secreto está en estos 5 segundos."**
- **Desarrollo (3–14s):** "Cuando el grano se tuesta de más, tapan defectos con amargor. Acá tostamos claro cada martes para que sientas notas reales a chocolate y avellana sin necesidad de azúcar."
- **Cierre / CTA (14–18s):** **"Pasá hoy por la esquina y mencioná este Reel para llevarte tu upgrade a doble shot sin cargo."**

## 2. Carrusel Instagram (5 placas listas para diseñar)
1. **Portada:** *El mapa definitivo para pedir café sin dudar*
2. **Slide 2:** **Flat White** → doble shot corto + microespuma sedosa (intenso y balanceado).
3. **Slide 3:** **Filtrado V60** → limpio, aromático, ideal si te gustan notas frutales.
4. **Slide 4:** **Iced Latte de Vainilla Casera** → sin jarabes artificiales.
5. **Slide 5 (CTA):** Guardá este post y probá el tuyo hoy en el local.`,

    'cre-editor': `## Pulido Final, Horarios y Checklist de Publicación
- **Ajuste de tono:** Cercano, sensorial y directo (sin frases genéricas de agencia). Se unificaron CTAs cortos de una sola acción por pieza.
- **Hashtags sugeridos:** \`#CafeDeEspecialidad #CafeteriaDeBarrio #LatteArt #CoffeeLovers #MañanasDeCafe\`
- **Mejores horarios para publicar:** 08:15–09:30 (camino al trabajo) y 16:00–17:30 (antojo de merienda).
- **Métricas simples a mirar el domingo:**
  1. **Guardados en el carrusel** (mide interés real de visita).
  2. **Canjes de la promo del Reel** en caja.`,

    'biz-analyst': `## 1. Diagnóstico Inicial — Viandas Saludables a Domicilio
- **Cliente ideal:** Profesionales ocupados (26–45 años) que entrenan o trabajan todo el día y quieren comer casero sin cocinar ni pedir comida chatarra.
- **Problema real:** Falta de tiempo para hacer compras y cocinar sano entre semana, sumado al costo alto del delivery diario.
- **Propuesta de valor en 1 frase:** *"Tus 5 almuerzos caseros, frescos y balanceados de la semana, listos en 3 minutos y más baratos que el delivery diario."*
- **Diferenciación:** Menú rotativo semanal con ingredientes reales de estación y envases compostables sin suscripciones atadas.`,

    'biz-strategist': `## 2. Packs, Precios y Canales sin Costo Inicial
- **Estructura de 3 Packs:**
  - **Pack Semana (5 viandas):** Precio base con envío incluido los domingos/lunes.
  - **Pack Dúo / Entrenamiento (10 viandas):** 12% de descuento por volumen (mejor margen operativo).
  - **Prueba Inicial (3 viandas):** Ticket bajo para vencer la desconfianza de la primera compra.
- **Primeros 50 clientes con $0 en pauta:**
  1. **Alianzas locales:** Dejar menú impreso con código de 10% OFF en 5 gimnasios, estudios de pilates y coworkings del barrio.
  2. **WhatsApp Business + Catálogo semanal:** Fotos reales del emplatado cada jueves para cerrar pedidos antes del viernes.`,

    'biz-planner': `## 3. Plan Operativo de 4 Semanas
- **Semana 1 — Validación rápida:** Cocinar 10 packs de prueba para conocidos/vecinos y ajustar porciones, tiempos de frío y feedback de sabor.
- **Semana 2 — Identidad y Pedidos:** Armar link de pedidos simple por WhatsApp, etiquetas impresas con fecha y tabla de costos por receta.
- **Semana 3 — Alianzas de Barrio:** Visitar 5 gimnasios/oficinas con degustación en horario pico y activar código de recomendación *"Traé un amigo"*.
- **Semana 4 — Recurrencia:** Medir tasa de recompra semanal (meta > 45%) y fijar ruta fija de reparto en 2 franjas horarias.`,

    'life-organizer': `## Itinerario Optimizado — 5 Días en Bariloche
- **Día 1 — Llegada y Circuito Chico clásico:** Centro Cívico al mediodía → recorrido en colectivo o bici por Playa Bonita, Campanario (subida en aerosilla) y atardecer en Punto Panorámico.
- **Día 2 — Cerro Catedral o Trekking Refugio Frey:** Mañana de montaña temprana (llevar vianda), regreso tranquilo y chocolates artesanales en Mitre.
- **Día 3 — Navegación Isla Victoria & Bosque de Arrayanes:** Día completo lacustre saliendo desde Puerto Pañuelo.
- **Día 4 — Lago Gutiérrez + Colonia Suiza:** Caminata suave a Cascada de los Duendes por la mañana y almuerzo de feria en Colonia Suiza.
- **Día 5 — Mirador Cerro Otto y compras finales:** Subida en teleférico por la mañana, café en confitería giratoria y traslado al aeropuerto.`,

    'life-researcher': `## Tips Locales, Comida Accesible y Ahorro de Tiempo
- **Imperdibles sin gastar de más:**
  - Subir al **Cerro Campanario** en aerosilla o caminando 35 min: tiene una de las mejores vistas de la Patagonia a menor costo que otros cerros.
  - Cargar tarjeta **SUBE** antes de llegar: la línea 20 y línea 10 conectan Centro, Playa Bonita, Puerto Pañuelo y Colonia Suiza por centavos.
- **Dónde comer rico y moderado:**
  - *Bodegones fuera de la calle Mitre* (3–4 cuadras hacia arriba) para milanesas y trucha sin recargo turístico.
  - Llevar termo y sándwiches los días de excursión larga para almorzar mirando el lago.`,

    'life-budget': `## Presupuesto Estimado (por persona) & Checklist de Valija
| Rubro | Estimado moderado | Tip de ahorro |
| :--- | :--- | :--- |
| Alojamiento (4 noches) | USD 180 – 260 | Elegir cabaña o apart compartido con cocina |
| Comidas y cafés (5 días) | USD 110 – 150 | Desayuno y 2 viandas preparadas en el apart |
| Excursiones + transporte | USD 95 – 130 | Combinar bus público SUBE + 1 navegación clave |
| **Total estimado** | **USD 385 – 540** | Reservar traslados con 2 semanas de anticipación |

### Checklist Listo para Tildar
- [ ] Campera rompe-vientos + buzo térmico (en montaña refresca incluso en verano)
- [ ] Zapatillas de trekking cómodas ya ablandadas + botella reutilizable
- [ ] Tarjeta SUBE con saldo, protector solar y lentes de sol`,

    'res-researcher': `## 1. Mapa Conceptual — Cómo Estudiar para Aprobar Sin Estrés
- **Idea central:** Estudiar releyendo genera *ilusión de fluidez*; recordar activamente (*Active Recall*) y espaciar los repasos multiplica la retención en la mitad de tiempo.
- **Pilares clave:**
  1. **Mapeo inicial (20% del tiempo):** Entender el índice y jerarquía de temas antes de memorizar detalles.
  2. **Recuperación activa (50%):** Cerrar el apunte y explicarlo o responder preguntas sin mirar.
  3. **Simulacro con reloj (30%):** Practicar en condiciones reales de examen.`,

    'res-synthesizer': `## Guía Amigable — Plan Práctico de 7 Días
- **Días 1 y 2:** Dividir todo el programa en 3 bloques (fácil, medio, difícil) y armar resúmenes de 1 sola carilla por unidad.
- **Días 3 y 4:** Empezar siempre por lo difícil; explicar cada concepto en voz alta como si se lo contaras a un amigo (*técnica Feynman*).
- **Días 5 y 6:** Resolver exámenes viejos o ejercicios sin apuntes, corrigiendo en rojo los huecos reales.
- **Día 7 (víspera):** Solo repaso liviano de tarjetas y 8 horas de sueño (dormir consolida la memoria).

### 3 Errores Comunes que Evitar
1. Subrayar el 80% de la hoja con resaltadores.
2. Dejar la práctica de ejercicios para el último día.
3. Estudiar bloques de 4 horas seguidas sin pausas de 10 minutos.`,

    'res-tutor': `## 1. Tarjetas de Repaso Rápido (Flashcards)
1. **P:** ¿Por qué conviene cerrar el apunte al estudiar?
   **R:** Porque forzar al cerebro a buscar el dato fortalece la memoria mucho más que releer.
2. **P:** ¿Cómo sabés si entendiste un tema de verdad?
   **R:** Cuando podés explicarlo simple y con un ejemplo propio sin mirar notas.
3. **P:** ¿Qué hacés primero en un bloque de estudio de 50 minutos?
   **R:** Empezar por el tema más difícil cuando la atención está fresca.

## 2. Mini Rutina Diaria (Bloques Pomodoro)
- **25 min** foco total sin celular → **5 min** pausa → **25 min** práctica de preguntas → **10 min** anotar errores.`,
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
  },
  en: {
    'cre-strategist': `## 1. Weekly Social Strategy — Specialty Coffee Shop
- **Target audience:** Neighborhood remote workers (22–40), morning commuters, and local coffee enthusiasts looking for a warm third place.
- **3 Content Pillars:**
  1. **Craft in Motion:** Slow-mo espresso shots, latte art pours, and beans of the week.
  2. **Morning Ritual & Remote Work:** Quiet breakfast combos and fast WiFi highlights.
  3. **Neighborhood Community:** Weekly Friday cupping sessions and customer favorites.

## 2. 7-Day Launch Calendar
| Day | Format | Core Hook |
| :--- | :--- | :--- |
| Mon | Reel (15s) | *"3 signs your morning coffee beans are over-roasted"* |
| Wed | IG Carousel | *"How to pick your coffee order in 10 seconds (Flat White vs V60)"* |
| Fri | TikTok / Story | *"Today 4–6 PM: free mini tasting flight of our single-origin roast"* |
| Sun | Cozy Reel | *"Your Sunday corner is waiting: warm croissants + double espresso"* |`,

    'cre-writer': `## 1. Short-Form Video Script #1 (18 seconds)
- **Hook (0–3s):** _(Close-up slow-mo espresso poured over ice)_ **"Ordering a latte and getting bitter burnt taste? Here is why in 5 seconds."**
- **Body (3–14s):** "Dark over-roasting hides bean flaws behind bitterness. We roast light every Tuesday so you taste real caramel and hazelnut notes with zero sugar needed."
- **CTA (14–18s):** **"Stop by the corner shop today and mention this Reel for a free double-shot upgrade."**

## 2. Instagram Carousel Copy (5 Slides)
1. **Cover:** *The 10-second guide to ordering specialty coffee*
2. **Slide 2:** **Flat White** → rich double espresso + silky microfoam.
3. **Slide 3:** **Pour-Over V60** → clean, bright, aromatic fruit notes.
4. **Slide 4:** **House Vanilla Iced Latte** → made with real vanilla bean, zero artificial syrup.
5. **Slide 5 (CTA):** Save this post for your next morning walk.`,

    'cre-editor': `## Final Polish, Posting Windows & Success Metrics
- **Tone refinement:** Warm, sensory, and conversational — stripped generic agency clichés and kept a single clear CTA per post.
- **Suggested hashtags:** \`#SpecialtyCoffee #CoffeeShopVibes #LatteArt #MorningRitual #LocalCafe\`
- **Best posting times:** 8:15–9:30 AM (morning commute) and 3:30–5:00 PM (afternoon pick-me-up).
- **Simple weekly KPIs:**
  1. **Carousel saves** (signals real visit intent).
  2. **In-store Reel promo redemptions** at the register.`,

    'biz-analyst': `## 1. Business Snapshot — Healthy Meal-Prep Delivery
- **Ideal customer:** Busy professionals (26–45) who work out or commute all day and want fresh home-style meals without daily cooking or pricey takeout.
- **Core pain point:** Zero weekday time for grocery shopping + prep, paired with delivery fatigue.
- **One-line value proposition:** *"5 chef-cooked, balanced lunches delivered once a week — ready in 3 minutes for less than daily takeout."*
- **Key edge:** Rotating seasonal menu, transparent macros, zero lock-in subscriptions.`,

    'biz-strategist': `## 2. Pricing Tiers & Zero-Ad Acquisition
- **3 Clear Tiers:**
  - **Starter Trial (3 meals):** Low-friction first taste to eliminate buyer hesitation.
  - **Weekday Pack (5 meals):** Core Monday–Friday anchor tier with Sunday/Monday drop-off.
  - **Power Pack (10 meals):** 12% volume discount for couples or athletes (highest margin).
- **First 50 Customers with $0 Ad Spend:**
  1. **Local gym & coworking partnerships:** Leave printed menu cards with a 10% neighborhood code at 5 nearby gyms, pilates studios, and coworking spaces.
  2. **Weekly WhatsApp / Instagram broadcast:** Real plated photos every Thursday to lock orders before Friday evening.`,

    'biz-planner': `## 3. Practical 4-Week Launch Roadmap
- **Week 1 — Kitchen Pilot:** Cook 10 trial packs for friends/neighbors; dial in portion weights, container sealing, and taste feedback.
- **Week 2 — Ordering Flow:** Launch a frictionless order form + food-cost spreadsheet and ingredient batch sheet.
- **Week 3 — Local Outreach:** Drop tasting boxes at 5 local studios/gyms and activate a *"Refer a friend, get 1 free meal"* card.
- **Week 4 — Retention:** Track weekly repeat rate (target > 45%) and lock two fixed delivery windows.`,

    'life-organizer': `## Optimized 5-Day Kyoto Itinerary
- **Day 1 — Old Town & Gion Dusk:** Check in → Nishiki Market lunch → stroll Yasaka Shrine, Ninenzaka, and Gion lantern lanes before dinner.
- **Day 2 — Early Fushimi Inari + Uji Tea:** 7:00 AM hike up Mount Inari (beat crowds) → afternoon matcha tasting in quiet Uji.
- **Day 3 — Arashiyama Bamboo & River:** Early bamboo grove walk → Tenryu-ji gardens → boat or riverside cafe afternoon.
- **Day 4 — Philosopher's Path & Silver Pavilion:** Relaxed canal walk from Ginkaku-ji toward Nanzen-ji aqueduct.
- **Day 5 — Nishiki Souvenirs & Kyoto Station:** Morning castle visit (Nijo) + ceramic gifts before train departure.`,

    'life-researcher': `## Local Gems, Budget Eats & Time-Savers
- **High-impact shortcuts:**
  - Start Fushimi Inari and Arashiyama before **7:30 AM** for peaceful photos without tour buses.
  - Load an **ICOCA / Suica** transit card on your phone so buses and subways take 1 tap.
- **Great value food spots:**
  - Step two blocks off main tourist streets for **teishoku set lunches** ($8–12 USD full meal with soup, rice, and main).
  - Grab convenience-store onigiri + green tea for quick train-platform breakfasts.`,

    'life-budget': `## Estimated Moderate Budget & Packing Checklist
| Category | Estimate (per person) | Smart Savings Tip |
| :--- | :--- | :--- |
| Stay (4 nights) | $240 – $340 | Book a clean business hotel near Kyoto Station or Karasuma |
| Food & coffee (5 days) | $140 – $190 | Teishoku lunch specials + convenience-store breakfasts |
| Transit & temples | $65 – $95 | Use local IC card + walk clustered east-side neighborhoods |
| **Estimated Total** | **$445 – $625** | Prioritize 2–3 paid gardens and free shrine trails |

### Ready-to-Check Packing List
- [ ] Broken-in walking sneakers (15k+ steps/day) + light rain shell
- [ ] Compact power bank + eSIM / transit card ready on phone
- [ ] Small coin pouch + foldable tote for market snacks`,

    'res-researcher': `## 1. Concept Map — High-Retention Study Method
- **Core insight:** Passive rereading builds an *illusion of fluency*; forcing your brain to retrieve answers (**Active Recall**) + spacing sessions locks concepts in half the hours.
- **3 Pillars:**
  1. **Big-Picture Map (20%):** Understand chapter structure before memorizing details.
  2. **Active Recall (50%):** Close your notes and explain or quiz yourself aloud.
  3. **Timed Practice (30%):** Train under real exam constraints.`,

    'res-synthesizer': `## Friendly 7-Day Exam Prep Guide
- **Days 1–2:** Split the syllabus into Easy / Medium / Hard topics and draft 1-page cheat sheets in your own words.
- **Days 3–4:** Always tackle the hardest topic first; explain every idea out loud as if teaching a friend (*Feynman technique*).
- **Days 5–6:** Work through past exam questions with notes closed, marking real gaps in red ink.
- **Day 7 (Day Before):** Light flashcard skim only + 8 hours of sleep to consolidate memory.

### Top 3 Mistakes to Avoid
1. Highlighting 80% of the textbook page.
2. Saving practice problems for the final night.
3. Marathon 4-hour sessions without 10-minute movement breaks.`,

    'res-tutor': `## 1. Quick Active-Recall Flashcards
1. **Q:** Why does closing your notes beat rereading?
   **A:** Retrieving from memory strengthens neural pathways far more than passive recognition.
2. **Q:** How do you test if you truly understand a concept?
   **A:** Explain it in plain words with your own real-world example.
3. **Q:** What goes first in a 50-minute study block?
   **A:** The hardest topic while your focus is freshest.

## 2. Daily Micro-Routine
- **25 min** phone-free focus → **5 min** stretch break → **25 min** closed-book practice questions.`,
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
  },
};

function buildContextualDemoResponse(input: AgentRunInput): string {
  const { agent, prompt, previousSteps, feedback, locale, office } = input;
  const scripted = DEMO_SCRIPTS[locale][agent.id];
  const isBuiltinPrompt =
    isBuiltinTemplateKey(office.templateKey) &&
    prompt.trim().toLowerCase() === getExamplePrompt(office.templateKey, locale).trim().toLowerCase();

  if (scripted && isBuiltinPrompt && !feedback) {
    return scripted;
  }

  const prevSummary =
    previousSteps.length > 0
      ? previousSteps[previousSteps.length - 1].agentRole
      : locale === 'es'
        ? 'la misión inicial'
        : 'the initial mission';

  if (scripted && isBuiltinPrompt && feedback) {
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
