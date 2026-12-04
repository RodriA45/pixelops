import type { AvatarId, DeskSlot, Locale, OfficeConfig, AgentConfig } from '@/lib/types';
import { PROVIDER_CATALOG } from '@/lib/providers';

export const AVATAR_IDS: AvatarId[] = ['cobalt', 'amber', 'emerald', 'rose', 'violet', 'slate'];

export function getExamplePrompt(
  templateKey: 'dev-squad' | 'research-studio',
  locale: Locale
): string {
  if (templateKey === 'dev-squad') {
    return locale === 'es'
      ? 'Diseñar e implementar un rate limiter tipo Token Bucket en TypeScript para proteger una API Next.js, con tests unitarios y casos borde.'
      : 'Design and implement a Token Bucket rate limiter in TypeScript to protect a Next.js API route, including unit tests and edge cases.';
  }
  return locale === 'es'
    ? 'Quiero estudiar y dominar cómo funcionan los índices B-Tree vs Hash en PostgreSQL: cuándo usar cada uno, errores comunes y preguntas de práctica.'
    : 'I want to study and master how B-Tree vs Hash indexes work in PostgreSQL: when to use each, common pitfalls, and practice questions.';
}

export function createSeededOffices(locale: Locale): OfficeConfig[] {
  const now = new Date().toISOString();
  const isEs = locale === 'es';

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

  const researchStudio: OfficeConfig = {
    id: 'office-research-studio',
    name: isEs ? 'Estudio e Investigación' : 'Research Studio',
    description: isEs
      ? 'Investigación estructurada, guía de estudio clara y autoevaluación.'
      : 'Structured research, clear study guide, and self-assessment.',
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
          ? 'Sos un investigador técnico riguroso. Desglosá el tema pedido en: 1) Mapa conceptual y pilares clave, 2) Conceptos prerequisito, 3) Comparativas o trade-offs fundamentales, 4) Preguntas abiertas a profundizar. Formato Markdown claro.'
          : 'You are a rigorous technical researcher. Break down the topic into: 1) Concept map and core pillars, 2) Prerequisites, 3) Key comparisons or trade-offs, 4) Open questions worth exploring. Clear Markdown format.',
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
          ? 'Sos una educadora experta en síntesis. Transformá la investigación previa en una guía de estudio clara y memorable: explicaciones intuitivas, ejemplos prácticos concretos, una tabla resumen y los 3 errores comunes que comete quien aprende este tema.'
          : 'You are an expert educational synthesizer. Turn the prior research into a clear, memorable study guide: intuitive explanations, concrete practical examples, a quick reference table, and the top 3 misconceptions learners make.',
      },
      {
        id: 'res-tutor',
        name: isEs ? 'Tomás' : 'Owen',
        role: isEs ? 'Tutor & Evaluador' : 'Tutor & Evaluator',
        deskSlot: 2,
        avatarId: 'slate',
        order: 2,
        requireApproval: false,
        systemPrompt: isEs
          ? 'Sos un tutor de práctica activa. Basado en la guía aprobada, generá: 1) 5 flashcards (Pregunta / Respuesta breve), 2) 3 ejercicios prácticos de dificultad progresiva con pista y solución, 3) Un mini plan de repaso de 15 minutos.'
          : 'You are an active-recall tutor. Based on the approved guide, create: 1) 5 flashcards (Question / Concise Answer), 2) 3 progressive practical exercises with hints and solutions, 3) A concise 15-minute review plan.',
      },
    ],
  };

  return [devSquad, researchStudio];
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
