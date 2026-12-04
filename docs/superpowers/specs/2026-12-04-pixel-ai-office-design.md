# Diseño V1 — Pixel AI Office (`PixelOps`)

> [!NOTE]
> Documento de diseño para la V1 de la oficina virtual pixel-art con agentes de IA. Aprobado el **Enfoque A (Local-first + Multi-proveedor BYOK + Modo Demo)** para desplegar en Vercel y escalar luego a herramienta personal/pública.

---

## 1. Intención y el "Por qué"

Construir una aplicación web en **Next.js + TypeScript** que visualiza equipos de agentes de IA trabajando dentro de una **oficina pixel-art 2D en tiempo real**, combinando:
1. **Impacto visual para portafolio y contenido:** una experiencia inmediata, memorable y distinta a un chat genérico, que cualquier visitante puede probar en 1 clic sin registrarse ni gastar API keys.
2. **Utilidad real para el flujo personal del autor:** dos plantillas útiles desde el día uno (**Programación** y **Estudio / Investigación**), con outputs estructurados, revisión humana (*human-in-the-loop*) y exportación en Markdown.
3. **Arquitectura extensible:** cada persona necesita flujos distintos, por lo que agentes y oficinas se modelan como datos configurables (no código hardcodeado), permitiendo editar roles, prompts, modelos y "contratar" nuevos agentes en escritorios libres.

---

## 2. Objetivos, No-Objetivos y Anti-Objetivos

### Objetivos (V1)
- **Oficina pixel-art 2D fluida (60 FPS)** en HTML5 Canvas con mapa en grilla, 6 puestos de escritorio, zona de café/descanso, pizarra de misión y personajes animados con pathfinding en grilla.
- **Desacoplamiento estricto en 3 capas:** Motor de orquestación → Bus de eventos (`OfficeEvent`) → Visualizador Pixel-Art + Panel Inspector práctico.
- **Dos modos de ejecución sobre el mismo motor:**
  - **Modo Demo (default al abrir):** corrida realista con streaming progresivo y pausa de aprobación humana, sin requerir API key.
  - **Modo Real (Multi-proveedor):** ejecución contra modelos reales vía **Vercel AI SDK** (Google Gemini, OpenAI y Anthropic) usando API key configurada por el usuario (BYOK) o variables de entorno en desarrollo local.
- **Dos oficinas plantilla listas para usar:**
  1. **Equipo de Programación (*Dev Squad*):** Arquitecto → Desarrollador → Code Reviewer / QA.
  2. **Estudio e Investigación (*Research Studio*):** Investigador → Sintetizador → Tutor / Evaluador.
- **Personalización real de flujos:** editar agentes (nombre, rol, avatar, proveedor/modelo, `systemPrompt`, toggle de aprobación humana), reordenar pasos, **"+ Contratar agente"** (hasta 6 escritorios), y crear/duplicar oficinas propias.
- **Panel inspector práctico:** lectura cómoda del streaming con bloques de código copiables, control de **Aprobar / Pedir corrección con feedback / Detener**, historial de corridas y exportación del resultado final a Markdown (`.md` o portapapeles).
- **Bilingüe (ES / EN) desde el día uno:** selector `[ES | EN]` en la barra superior (persistido en `localStorage`, por defecto `es`), con diccionario tipado ligero en código que cubre toda la UI, tooltips, las dos plantillas iniciales y los guiones completos del Modo Demo.
- **Persistencia local desacoplada:** interfaz `OfficeRepository` respaldada por `localStorage`, lista para cambiar a Supabase/Postgres en Fase 2 sin tocar el motor ni el canvas.

### No-Objetivos (quedan para Fase 2+)
- Autenticación, cuentas de usuario y sincronización automática en la nube entre PC y celular (Supabase/Postgres).
- Conector con GitHub API (leer archivos de repos reales y abrir Pull Requests desde el celular) o sandboxes para ejecutar comandos/tests remotos. En V1 el flujo de Programación opera sobre especificaciones, fragmentos de código y arquitectura dentro de la web.
- Editor libre de planos/muebles de la oficina (el layout base tiene 6 escritorios fijos que se activan al contratar agentes).
- Conversaciones autónomas infinitas entre agentes sin fin definido.
- Multijugador o audio/efectos de sonido obligatorios.

### Anti-Objetivos (lo que haría fallar el proyecto aunque funcione técnicamente)
- **Muro de API Key en el portafolio:** un visitante que abre la web y ve un error de configuración antes de ver trabajar a la oficina.
- **Animación de humo:** personajes moviéndose de forma aleatoria sin relación con el estado real del flujo.
- **UI incómoda para trabajar:** obligar a leer resultados largos en burbujas diminutas sobre el canvas en lugar de un panel limpio y legible.
- **Quema innecesaria de tokens:** rondas de charla de relleno entre agentes que no aportan al entregable.

---

## 3. Enfoques Considerados

| Enfoque | Descripción | Trade-offs | Decisión |
| :--- | :--- | :--- | :--- |
| **A. Local-first + Multi-proveedor BYOK + Modo Demo** | Next.js + Vercel AI SDK en rutas serverless + `localStorage` detrás de una interfaz `OfficeRepository`. | Cero fricción para deploy gratis en Vercel, rápido de construir y fácil de migrar a DB después. Posterga sincronización multi-dispositivo. | **Elegido** |
| **B. Full-stack con Auth + Supabase desde día 1** | Cuentas, Postgres y manejo de keys encriptadas en servidor desde la V1. | Complejidad alta antes de validar la experiencia de la oficina y obliga a mantener doble flujo para demos públicas. | Descartado para V1 |
| **C. App local conectada a disco/terminal** | Agentes leyendo carpetas locales y ejecutando comandos en la PC del usuario. | Más potente para programar localmente, pero impide publicarlo como web interactiva en Vercel para portafolio y público general. | Descartado para V1 |

---

## 4. Experiencia de Usuario y Layout

La aplicación es **bilingüe (ES / EN)** con un selector rápido en la barra superior (por defecto `ES`, guardado en `localStorage`). Todas las etiquetas de la UI, las dos plantillas base y las corridas curadas del Modo Demo existen en ambos idiomas. Si el usuario personaliza o crea una oficina propia, se respetan los textos que él escribió; en Modo Real los agentes responden en el idioma de la tarea ingresada.

### Boceto de pantalla principal (Desktop)

```text
+----------------------------------------------------------------------------------+
| [PixelOps] [Oficina: Dev Squad v] [+ Nueva] [Demo|Real] [ES|EN] [API Keys]       |
+---------------------------------------------------+------------------------------+
|                                                   | [En vivo] [Entregables] [Cfg]|
|   +-------------------------------------------+   |------------------------------|
|   | [Cafetera]   [Pizarra: Sprint actual]     |   | Agente: Desarrollador (PC 2) |
|   |   (o_o)                                   |   | Estado: ● Trabajando (14s)   |
|   |                                           |   | Modelo: gemini / flash       |
|   |  [PC 1]       [PC 2]       [PC 3]         |   |------------------------------|
|   |  Arq (ok)    Dev (*)      QA (idle)       |   | ## Implementación propuesta  |
|   |                                           |   | ```ts                        |
|   |  [PC 4]       [PC 5]       [PC 6]         |   | export function ...          |
|   |  (+libre)    (+libre)     (+libre)        |   | ```                          |
|   +-------------------------------------------+   |                              |
|   [+ Contratar agente]  [Historial]               |------------------------------|
|   +-------------------------------------------+   | [Si espera aprobación:]      |
|   | Contale al equipo qué necesitás hacer...  |   | [Feedback opcional...]       |
|   |                              [Lanzar >>]  |   | [Aprobar] [Pedir cambios]    |
|   +-------------------------------------------+   +------------------------------+
```

En pantallas móviles/angostas, el layout es **mobile-first**: el Canvas queda arriba con altura compacta y relación de aspecto clara, la barra superior colapsa controles secundarios en un menú limpio, y el Panel Inspector debajo mantiene botones táctiles cómodos de **Aprobar / Pedir cambios** con el pulgar. Además, se incluye un botón simple de **Exportar / Importar configuración (JSON)** para llevar oficinas personalizadas entre PC y celular en la V1 (antes de la sincronización en la nube de Fase 2) y metadatos web básicos para agregarlo a la pantalla de inicio del celular (PWA-ready).

### Comportamiento de la Oficina Pixel-Art (Canvas 2D)
- **Mapa:** Grilla de `24 × 16` tiles lógicos (16×16 px base, escalados con entero limpio y `imageSmoothingEnabled = false` para pixel-art nítido).
- **Sprites propios (procedurales en código / offscreen sprite atlas):** 6 diseños de personajes diferenciados (cabello, ropa, accesorio) + mobiliario (escritorios, monitores que se iluminan cuando el agente trabaja, sillas, cafetera con vapor, pizarra, plantas, alfombras). Cero dependencia de licencias externas en V1 y arquitectura lista para cargar spritesheets `.png` si se desea más adelante.
- **Estados visuales mapeados 1:1 a eventos reales:**
  - `idle`: el agente descansa cerca de la cafetera o en su escritorio (animación sutil de respiración).
  - `walking_to_desk`: al iniciar su turno, camina desde la zona de descanso hasta su silla usando pathfinding BFS en la grilla sin atravesar muebles.
  - `working`: sentado, animación de tecleo, monitor encendido con código/texto parpadeando y burbuja pequeña de estado (`...`).
  - `waiting_approval`: el personaje deja de teclear y aparece un globo amarillo `!` sobre su cabeza; el panel derecho resalta los botones de aprobar/pedir cambios.
  - `handoff`: al aprobar o completar su paso, camina brevemente hacia el escritorio del siguiente agente llevando un ícono de documento, y luego vuelve a descansar.
  - `completed`: ícono verde `✓` breve sobre su cabeza y vuelve a zona libre.
  - `error`: ícono rojo `×` sobre su cabeza con opción de reintentar ese paso en el panel.
- **Interacción directa en el Canvas:**
  - Hover sobre un agente o escritorio muestra tooltip (nombre, rol, estado actual).
  - Clic sobre un agente selecciona ese agente en el Panel Inspector.
  - Clic sobre un escritorio vacío (`+`) abre el formulario de **Contratar agente** en ese puesto.

---

## 5. Arquitectura Técnica

```mermaid
flowchart LR
    UI["UI React + Panel Inspector"] <--> Orch["Orquestador Cliente (State Machine)"]
    Orch -->|"emite OfficeEvent"| Bus["Event Bus"]
    Bus --> Canvas["Canvas 2D Pixel-Art + BFS Pathfinding"]
    Orch -->|"Modo Demo"| DemoRunner["DemoAgentRunner (Streaming simulado)"]
    Orch -->|"Modo Real"| ApiRunner["ApiAgentRunner (fetch stream)"]
    ApiRunner -->|"POST /api/agent/run"| Route["Next.js Route Handler + Vercel AI SDK"]
    Route --> Gemini["@ai-sdk/google"]
    Route --> OpenAI["@ai-sdk/openai"]
    Route --> Anthropic["@ai-sdk/anthropic"]
    Orch <--> Repo["OfficeRepository (LocalStorage en V1)"]
```

### Decisión clave: Orquestador por pasos en cliente + API stateless por agente
En vez de ejecutar todo el pipeline multi-agente en una sola request larga del servidor:
1. El **Orquestador en cliente** coordina la secuencia de agentes de la oficina activa (máximo 6 agentes por flujo) y maneja el estado de la corrida (`idle`, `running`, `waiting_approval`, `completed`, `cancelled`, `error`).
2. Por cada agente activo, invoca un `AgentRunner` con el contexto acumulado (tarea inicial del usuario + entregables aprobados de agentes previos + eventual feedback de corrección).
3. En **Modo Real**, `ApiAgentRunner` llama a `POST /api/agent/run`, que usa `streamText` del **Vercel AI SDK** y devuelve un stream de texto + metadatos de uso (tokens si el proveedor los informa).
4. En **Modo Demo**, `DemoAgentRunner` implementa exactamente la misma interfaz `AgentRunner`, devolviendo respuestas ricas y realistas (específicas para *Dev Squad* y *Research Studio*, en español o inglés según el idioma activo) en streaming progresivo para que las animaciones, pausas de aprobación y exportación funcionen de forma idéntica. *(Decisión del diseñador)*: si el usuario escribe un prompt personalizado o contrata/edita un agente estando en Modo Demo, `DemoAgentRunner` usa una plantilla de respuesta contextualizada que interpola la tarea del usuario, el rol del agente y el entregable previo, de modo que el Modo Demo nunca se rompa al experimentar.

**Por qué esto es superior para Vercel y para V1:**
- Evita timeouts de funciones serverless en flujos largos.
- Permite **Human-in-the-loop** real (pausar el tiempo que el usuario necesite para leer y pedir cambios, sin consumir servidor mientras espera).
- Permite reintentar o corregir **un solo paso** fallido sin perder el trabajo de los agentes anteriores.

### Proveedores de IA y Seguridad de API Keys (BYOK)
- **Proveedores soportados en V1:**
  - **Google Gemini** (`@ai-sdk/google`)
  - **OpenAI** (`@ai-sdk/openai`)
  - **Anthropic** (`@ai-sdk/anthropic`)
- **Selección de modelo:** cada proveedor tendrá una lista curada de modelos vigentes (verificados al momento de implementar) más un campo opcional de ID de modelo personalizado para no quedar obsoleto. Cada agente puede usar el modelo por defecto de la oficina o uno específico (ej.: modelo rápido para el Investigador, modelo más potente para el Arquitecto/Reviewer).
- **Manejo seguro de API Keys:**
  - El usuario puede cargar su key por proveedor en el modal de Configuración.
  - Por defecto se guarda en `sessionStorage` (se borra al cerrar pestaña), con un checkbox explícito *"Recordar en este navegador (`localStorage`)"*.
  - Se envía al endpoint `/api/agent/run` en el header `x-provider-api-key` sobre HTTPS; el servidor nunca la almacena ni la imprime en logs.
  - En desarrollo local, si el usuario deja el campo vacío pero configuró `GOOGLE_GENERATIVE_AI_API_KEY`, `OPENAI_API_KEY` o `ANTHROPIC_API_KEY` en `.env.local`, el servidor puede usar esa variable de entorno como fallback (indicándolo en un endpoint liviano `GET /api/providers/status` que solo devuelve booleanos, nunca las keys).

---

## 6. Modelo de Datos Principal

```ts
type ProviderId = 'google' | 'openai' | 'anthropic';

type AgentStatus =
  | 'idle'
  | 'walking_to_desk'
  | 'working'
  | 'waiting_approval'
  | 'handoff'
  | 'completed'
  | 'error';

interface AgentConfig {
  id: string;
  name: string;
  role: string;
  deskSlot: 0 | 1 | 2 | 3 | 4 | 5;
  avatarId: string; // 6 estilos pixel-art predefinidos
  systemPrompt: string;
  provider?: ProviderId; // opcional: si se omite, hereda defaultProvider de la oficina
  model?: string;        // opcional: si se omite, hereda defaultModel de la oficina
  requireApproval: boolean; // pausa human-in-the-loop al terminar este agente
  order: number;
}

interface OfficeConfig {
  id: string;
  name: string;
  description: string;
  templateKey?: 'dev-squad' | 'research-studio' | 'custom';
  defaultProvider: ProviderId;
  defaultModel: string;
  agents: AgentConfig[];
  createdAt: string;
  updatedAt: string;
}

interface StepExecution {
  agentId: string;
  agentName: string;
  agentRole: string;
  status: 'pending' | 'running' | 'waiting_approval' | 'approved' | 'error';
  output: string;
  revisionCount: number;
  feedbackHistory: string[];
  startedAt?: string;
  finishedAt?: string;
  usage?: { inputTokens?: number; outputTokens?: number };
  errorMessage?: string;
}

interface WorkflowRun {
  id: string;
  officeId: string;
  officeName: string;
  mode: 'demo' | 'real';
  prompt: string;
  status: 'running' | 'waiting_approval' | 'completed' | 'cancelled' | 'error';
  steps: StepExecution[];
  createdAt: string;
  finishedAt?: string;
}
```

### Plantillas iniciales incluidas
1. **Equipo de Programación (*Dev Squad*):**
   - **Arquitecto (PC 1):** analiza el requerimiento, define alcance, estructura de archivos, interfaces clave y riesgos. *(Aprobación humana activada por defecto para validar el diseño antes de escribir código).*
   - **Desarrollador (PC 2):** recibe el requerimiento + arquitectura aprobada y escribe la implementación limpia y comentada.
   - **Code Reviewer & QA (PC 3):** revisa bugs, casos borde, seguridad y propone casos de prueba concretos.
2. **Estudio e Investigación (*Research Studio*):**
   - **Investigador (PC 1):** desglosa el tema en pilares fundamentales, mapa conceptual, conceptos prerequisito y preguntas clave.
   - **Sintetizador (PC 2):** transforma el mapa en una guía de estudio clara con explicaciones intuitivas, ejemplos prácticos y errores comunes. *(Aprobación humana activada por defecto).*
   - **Tutor / Evaluador (PC 3):** genera flashcards (pregunta/respuesta), un mini examen de autoevaluación y un plan breve de repaso.

---

## 7. Restricciones y Calidad

- **Stack:** Next.js (App Router) + TypeScript estricto + Tailwind CSS + Vercel AI SDK (`ai`, `@ai-sdk/google`, `@ai-sdk/openai`, `@ai-sdk/anthropic`) + `zod` + renderizador seguro de Markdown (con resaltado de código, sin HTML crudo inseguro).
- **Sin dependencias pesadas de juegos:** HTML5 Canvas nativo con `requestAnimationFrame` y delta-time, pausando la animación cuando la pestaña no está visible.
- **Límites defensivos:** máximo 6 agentes por oficina, máximo 20 corridas guardadas en historial `localStorage` (FIFO) para evitar desbordar cuota, soporte de `AbortController` para cancelar un streaming activo al instante.
- **Verificación:** tests unitarios (Vitest) para pathfinding BFS, máquina de estados del orquestador (incluyendo aprobación, pedido de revisión y cancelación) y repositorio `localStorage`; además de `tsc --noEmit`, `npm run build` y prueba visual en navegador del flujo completo.

---

## 8. Qué queda a criterio del implementador (Builder)

- Paleta exacta de colores del pixel-art (se recomienda estética cálida tipo oficina indie moderna: pisos de madera clara, escritorios crema/nogal, acentos azul/ámbar/esmeralda, buena legibilidad de etiquetas sobre el canvas).
- Librería específica para renderizado de Markdown + bloques de código y para íconos UI (ej. `lucide-react`).
- Textos exactos de las corridas precargadas del **Modo Demo** para las dos plantillas (deben ser realistas, útiles y mostrar un caso real de programación y uno de estudio/investigación).
- Ubicación del nuevo proyecto en el sistema de archivos: `C:\Users\ridri\.gemini\antigravity\scratch\pixel-ai-office` (dado que actualmente no hay un workspace activo).
