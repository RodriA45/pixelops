import type {
  AgentConfig,
  AvatarId,
  DeskSlot,
  Locale,
  OfficeConfig,
  OfficeTemplateKey,
} from '@/lib/types';
import { PROVIDER_CATALOG } from '@/lib/providers';

export const AVATAR_IDS: AvatarId[] = ['cobalt', 'amber', 'emerald', 'rose', 'violet', 'slate'];

export type BuiltinTemplateKey = Exclude<OfficeTemplateKey, 'custom'>;

export function isBuiltinTemplateKey(
  key?: OfficeTemplateKey
): key is BuiltinTemplateKey {
  return (
    key === 'creative-studio' ||
    key === 'business-launch' ||
    key === 'life-planner' ||
    key === 'research-studio' ||
    key === 'dev-squad'
  );
}

export function getExamplePrompt(
  templateKey: BuiltinTemplateKey,
  locale: Locale
): string {
  switch (templateKey) {
    case 'creative-studio':
      return locale === 'es'
        ? 'Campaña semanal de lanzamiento en redes (Reels, TikTok y carrusel de Instagram) para una cafetería de especialidad de barrio.'
        : 'Launch a 7-day social media campaign (Reels, TikTok, and Instagram carousel) for a neighborhood specialty coffee shop.';
    case 'business-launch':
      return locale === 'es'
        ? 'Plan de lanzamiento de 30 días para un servicio semanal de viandas saludables a domicilio: propuesta de valor, precios y primeros 50 clientes.'
        : '30-day launch plan for a weekly healthy meal-prep delivery service: value proposition, pricing tiers, and first 50 customers.';
    case 'life-planner':
      return locale === 'es'
        ? 'Organizar un viaje de 5 días a Bariloche con presupuesto moderado: itinerario día por día, comidas recomendadas, gastos estimados y checklist de valija.'
        : 'Plan a 5-day trip to Kyoto on a moderate budget: day-by-day itinerary, food spots, budget breakdown, and packing checklist.';
    case 'research-studio':
      return locale === 'es'
        ? 'Armar un plan de estudio de 7 días con técnicas de memoria activa para aprobar un examen difícil sin estudiar a último momento.'
        : 'Build a 7-day active-recall study plan and memory toolkit to ace a tough exam without last-minute cramming.';
    case 'dev-squad':
      return locale === 'es'
        ? 'Diseñar e implementar un rate limiter tipo Token Bucket en TypeScript para proteger una API Next.js, con tests unitarios y casos borde.'
        : 'Design and implement a Token Bucket rate limiter in TypeScript to protect a Next.js API route, including unit tests and edge cases.';
  }
}

export function createSeededOffices(locale: Locale): OfficeConfig[] {
  const now = new Date().toISOString();
  const isEs = locale === 'es';

  const creativeStudio: OfficeConfig = {
    id: 'office-creative-studio',
    name: isEs ? 'Estudio Creativo & Redes' : 'Creative & Social Studio',
    description: isEs
      ? 'Ideas virales, guiones de video corto y calendario listo para publicar.'
      : 'Viral angles, short-form video scripts, and ready-to-publish content.',
    templateKey: 'creative-studio',
    defaultProvider: 'google',
    defaultModel: PROVIDER_CATALOG.google.defaultModel,
    createdAt: now,
    updatedAt: now,
    agents: [
      {
        id: 'cre-strategist',
        name: isEs ? 'Lucía' : 'Chloe',
        role: isEs ? 'Estratega de Contenido' : 'Content Strategist',
        deskSlot: 0,
        avatarId: 'rose',
        order: 0,
        requireApproval: false,
        systemPrompt: isEs
          ? 'Sos estratega de contenido digital. Definís público objetivo, 3 pilares editoriales y un calendario semanal claro con hooks atractivos. Formato Markdown directo.'
          : 'You are a digital content strategist. Define the target audience, 3 editorial pillars, and a clear weekly calendar with strong hooks in concise Markdown.',
      },
      {
        id: 'cre-writer',
        name: isEs ? 'Martín' : 'Sam',
        role: isEs ? 'Guionista & Copywriter' : 'Scriptwriter & Copy',
        deskSlot: 1,
        avatarId: 'amber',
        order: 1,
        requireApproval: true,
        systemPrompt: isEs
          ? 'Sos guionista y copywriter creativo. Con base en la estrategia, redactás 2 guiones cortos para Reels/TikTok (gancho, desarrollo, CTA) y 1 carrusel completo listo para diseñar.'
          : 'You are a creative scriptwriter and copywriter. Turn the strategy into 2 short-form video scripts (hook, body, CTA) and 1 full Instagram carousel copy.',
      },
      {
        id: 'cre-editor',
        name: isEs ? 'Nina' : 'Zoe',
        role: isEs ? 'Editora de Marca' : 'Brand Editor',
        deskSlot: 2,
        avatarId: 'violet',
        order: 2,
        requireApproval: false,
        systemPrompt: isEs
          ? 'Sos editora creativa. Pulís tono, claridad y ritmo del material anterior, agregás hashtags estratégicos, horarios sugeridos y métricas simples para medir resultados.'
          : 'You are a brand editor. Polish tone, clarity, and pacing, add targeted hashtags, best posting times, and simple success metrics.',
      },
    ],
  };

  const businessLaunch: OfficeConfig = {
    id: 'office-business-launch',
    name: isEs ? 'Emprendimiento & Negocios' : 'Business & Startup Lab',
    description: isEs
      ? 'Propuesta de valor, precios claros y plan de acción para conseguir clientes.'
      : 'Value proposition, clear pricing, and concrete action plan to win customers.',
    templateKey: 'business-launch',
    defaultProvider: 'google',
    defaultModel: PROVIDER_CATALOG.google.defaultModel,
    createdAt: now,
    updatedAt: now,
    agents: [
      {
        id: 'biz-analyst',
        name: isEs ? 'Diego' : 'Marcus',
        role: isEs ? 'Analista de Mercado' : 'Market Analyst',
        deskSlot: 0,
        avatarId: 'slate',
        order: 0,
        requireApproval: false,
        systemPrompt: isEs
          ? 'Sos analista de negocios práctico. Definís cliente ideal, problema principal que resuelve la idea, propuesta de valor en 1 frase y diferenciación frente a alternativas.'
          : 'You are a practical business analyst. Define the ideal customer, core pain point, one-sentence value proposition, and key differentiation.',
      },
      {
        id: 'biz-strategist',
        name: isEs ? 'Carla' : 'Claire',
        role: isEs ? 'Estratega Comercial' : 'Growth Strategist',
        deskSlot: 1,
        avatarId: 'cobalt',
        order: 1,
        requireApproval: true,
        systemPrompt: isEs
          ? 'Sos estratega comercial. Armás la estructura de precios/paquetes, canales de adquisición gratuitos o de bajo costo y mensaje de venta claro.'
          : 'You are a commercial strategist. Design pricing tiers, zero/low-budget acquisition channels, and a persuasive sales pitch.',
      },
      {
        id: 'biz-planner',
        name: isEs ? 'Franco' : 'Leo',
        role: isEs ? 'Planificador Operativo' : 'Operations Planner',
        deskSlot: 2,
        avatarId: 'emerald',
        order: 2,
        requireApproval: false,
        systemPrompt: isEs
          ? 'Sos director de operaciones. Convertís la estrategia en un plan concreto de 4 semanas, metas medibles y checklist de arranque sin tecnicismos innecesarios.'
          : 'You are an operations planner. Turn the strategy into a concrete 4-week roadmap, weekly milestones, and launch checklist.',
      },
    ],
  };

  const lifePlanner: OfficeConfig = {
    id: 'office-life-planner',
    name: isEs ? 'Planificador Personal & Viajes' : 'Personal & Travel Planner',
    description: isEs
      ? 'Itinerarios de viaje, organización semanal y presupuestos sin estrés.'
      : 'Stress-free travel itineraries, weekly routines, and practical budgets.',
    templateKey: 'life-planner',
    defaultProvider: 'google',
    defaultModel: PROVIDER_CATALOG.google.defaultModel,
    createdAt: now,
    updatedAt: now,
    agents: [
      {
        id: 'life-organizer',
        name: isEs ? 'Sol' : 'Mia',
        role: isEs ? 'Organizadora' : 'Organizer',
        deskSlot: 0,
        avatarId: 'amber',
        order: 0,
        requireApproval: false,
        systemPrompt: isEs
          ? 'Sos organizadora personal experta. Estructurás el objetivo día por día o bloque por bloque con tiempos realistas, traslados lógicos y pausas.'
          : 'You are an expert personal organizer. Structure the goal day-by-day or block-by-block with realistic timing and smooth transitions.',
      },
      {
        id: 'life-researcher',
        name: isEs ? 'Julián' : 'Lucas',
        role: isEs ? 'Recomendador Local' : 'Local Scout',
        deskSlot: 1,
        avatarId: 'emerald',
        order: 1,
        requireApproval: true,
        systemPrompt: isEs
          ? 'Sos guía curador. Sumás recomendaciones concretas (lugares imperdibles, opciones gastronómicas accesibles, horarios y tips prácticos para ahorrar tiempo).'
          : 'You are a practical local scout. Enrich the itinerary with must-see spots, affordable food options, timing tips, and smart shortcuts.',
      },
      {
        id: 'life-budget',
        name: isEs ? 'Clara' : 'Hannah',
        role: isEs ? 'Presupuesto & Checklist' : 'Budget & Checklist',
        deskSlot: 2,
        avatarId: 'rose',
        order: 2,
        requireApproval: false,
        systemPrompt: isEs
          ? 'Sos especialista en finanzas prácticas y preparación. Armás tabla de presupuesto estimado por rubro, formas de ahorrar y checklist final listo para tildar.'
          : 'You are a practical budget planner. Create a category-by-category cost breakdown, savings tips, and a ready-to-check packing/prep list.',
      },
    ],
  };

  const researchStudio: OfficeConfig = {
    id: 'office-research-studio',
    name: isEs ? 'Estudio y Aprendizaje' : 'Study & Learning Lab',
    description: isEs
      ? 'Resúmenes claros, ejemplos fáciles y tarjetas para estudiar mejor.'
      : 'Clear summaries, intuitive examples, and flashcards to learn faster.',
    templateKey: 'research-studio',
    defaultProvider: 'google',
    defaultModel: PROVIDER_CATALOG.google.defaultModel,
    createdAt: now,
    updatedAt: now,
    agents: [
      {
        id: 'res-researcher',
        name: isEs ? 'Lucas' : 'Noah',
        role: isEs ? 'Investigador' : 'Researcher',
        deskSlot: 0,
        avatarId: 'violet',
        order: 0,
        requireApproval: false,
        systemPrompt: isEs
          ? 'Sos un investigador didáctico. Desglosá el tema pedido en: 1) Mapa conceptual claro, 2) Bases previas necesarias, 3) Comparativas prácticas, 4) Preguntas clave para profundizar.'
          : 'You are an approachable researcher. Break down the topic into: 1) Clear concept map, 2) Prerequisites, 3) Practical comparisons, 4) Key questions to explore.',
      },
      {
        id: 'res-synthesizer',
        name: isEs ? 'Camila' : 'Elena',
        role: isEs ? 'Sintetizadora' : 'Synthesizer',
        deskSlot: 1,
        avatarId: 'rose',
        order: 1,
        requireApproval: true,
        systemPrompt: isEs
          ? 'Sos educadora experta en síntesis. Transformá la investigación previa en una guía amigable con explicaciones cotidianas, ejemplos concretos y errores comunes a evitar.'
          : 'You are an educational synthesizer. Turn the prior research into a friendly study guide with everyday analogies, concrete examples, and common pitfalls.',
      },
      {
        id: 'res-tutor',
        name: isEs ? 'Tomás' : 'Owen',
        role: isEs ? 'Tutor & Repaso' : 'Tutor & Coach',
        deskSlot: 2,
        avatarId: 'slate',
        order: 2,
        requireApproval: false,
        systemPrompt: isEs
          ? 'Sos tutor de práctica activa. Basado en la guía aprobada, generá 5 preguntas tipo flashcard con respuesta, 3 ejercicios prácticos y un plan corto de repaso.'
          : 'You are an active-recall tutor. Based on the approved guide, generate 5 Q&A flashcards, 3 progressive exercises, and a short review schedule.',
      },
    ],
  };

  const devSquad: OfficeConfig = {
    id: 'office-dev-squad',
    name: isEs ? 'Equipo de Programación' : 'Dev Squad',
    description: isEs
      ? 'Arquitectura, código limpio y revisión QA paso a paso.'
      : 'Architecture, clean implementation, and QA code review step by step.',
    templateKey: 'dev-squad',
    defaultProvider: 'google',
    defaultModel: PROVIDER_CATALOG.google.defaultModel,
    createdAt: now,
    updatedAt: now,
    agents: [
      {
        id: 'dev-architect',
        name: isEs ? 'Sofía' : 'Sophia',
        role: isEs ? 'Arquitecta' : 'Architect',
        deskSlot: 0,
        avatarId: 'cobalt',
        order: 0,
        requireApproval: true,
        systemPrompt: isEs
          ? 'Sos una arquitecta de software senior. Recibís una tarea técnica y entregás un diseño conciso en Markdown: 1) Alcance y decisiones clave, 2) Estructura de archivos e interfaces TypeScript exactas, 3) Casos borde y riesgos. Sin relleno conversacional.'
          : 'You are a senior software architect. Given a technical task, deliver a concise Markdown design: 1) Scope and key decisions, 2) File layout and exact TypeScript interfaces, 3) Edge cases and risks. No conversational filler.',
      },
      {
        id: 'dev-engineer',
        name: isEs ? 'Mateo' : 'Liam',
        role: isEs ? 'Desarrollador' : 'Developer',
        deskSlot: 1,
        avatarId: 'emerald',
        order: 1,
        requireApproval: false,
        systemPrompt: isEs
          ? 'Sos un desarrollador full-stack senior. Tomá el requerimiento y la arquitectura aprobada y escribí una implementación limpia, tipada y lista para producción con bloques de código bien estructurados y breves notas de uso. Sin relleno.'
          : 'You are a senior full-stack engineer. Take the task and approved architecture and write a clean, strictly typed, production-ready implementation with well-structured code blocks and brief usage notes. No filler.',
      },
      {
        id: 'dev-reviewer',
        name: isEs ? 'Valen' : 'Maya',
        role: isEs ? 'Reviewer & QA' : 'Reviewer & QA',
        deskSlot: 2,
        avatarId: 'amber',
        order: 2,
        requireApproval: false,
        systemPrompt: isEs
          ? 'Sos especialista en Code Review y QA. Auditá la implementación previa buscando bugs, race conditions, seguridad y casos borde. Entregá: 1) Hallazgos priorizados, 2) Parches puntuales si hacen falta, 3) Suite de tests unitarios lista para correr.'
          : 'You are a Code Review & QA specialist. Audit the previous implementation for bugs, race conditions, security, and edge cases. Deliver: 1) Prioritized findings, 2) Targeted patches if needed, 3) Ready-to-run unit test suite.',
      },
    ],
  };

  return [creativeStudio, businessLaunch, lifePlanner, researchStudio, devSquad];
}

export function createNewAgentConfig(
  deskSlot: DeskSlot,
  order: number,
  locale: Locale
): AgentConfig {
  const isEs = locale === 'es';
  const avatarId = AVATAR_IDS[deskSlot % AVATAR_IDS.length];
  return {
    id: `agent-${Date.now()}-${deskSlot}`,
    name: isEs ? `Especialista ${deskSlot + 1}` : `Specialist ${deskSlot + 1}`,
    role: isEs ? 'Especialista' : 'Specialist',
    deskSlot,
    avatarId,
    order,
    requireApproval: false,
    systemPrompt: isEs
      ? 'Sos un especialista dentro de un equipo multi-agente. Recibís la tarea del usuario y el trabajo previo del equipo para aportar un entregable concreto, claro y accionable en Markdown.'
      : 'You are a specialist in a multi-agent team. Take the user task and prior team deliverables to contribute a concrete, clear, actionable Markdown deliverable.',
  };
}
