# PixelOps

Interactive 3D virtual office for orchestrating multi-step AI agent teams in the browser. Run workflows in zero-cost Demo Mode with zero signup, or connect your own Gemini, OpenAI, or Anthropic API key.

![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js)
![Three.js](https://img.shields.io/badge/Three.js-0.187-000000?style=flat-square&logo=three.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vercel AI SDK](https://img.shields.io/badge/Vercel%20AI%20SDK-latest-000000?style=flat-square&logo=vercel)
![Demo Mode](https://img.shields.io/badge/Demo%20Mode-%240%20Free-16A34A?style=flat-square)

[English](#english) | [Español](#espanol) | [Live Demo](https://pixelops-navy.vercel.app) | [Deploy on Vercel](https://vercel.com/new/clone?repository-url=https://github.com/RodriA45/pixelops)

---

## Architecture Overview

```mermaid
flowchart LR
  subgraph Browser["Browser Client (Zero Backend DB)"]
    UI["Workspace UI + Kanban + 1-on-1 Chat"]
    Engine["Three.js 3D Engine (Penthouse / Estudio / Maqueta)"]
    Store["localStorage (Offices, Tasks, Chats, History, BYOK Keys)"]
    UI <--> Engine
    UI <--> Store
  end

  subgraph Server["Next.js App Router API (Stateless)"]
    RunAPI["POST /api/agent/run"]
    ChatAPI["POST /api/agent/chat"]
    StatusAPI["GET /api/providers/status"]
  end

  subgraph Execution["Execution Backends"]
    Demo["Built-in Demo Runner ($0 deterministic scripts)"]
    SDK["Vercel AI SDK (Gemini Free Tier / OpenAI / Anthropic)"]
  end

  UI -->|"Step / Chat + Optional BYOK Header"| RunAPI
  UI -->|"Direct Agent Message"| ChatAPI
  UI --> StatusAPI
  RunAPI --> Demo
  RunAPI --> SDK
  ChatAPI --> Demo
  ChatAPI --> SDK
```

---

<a id="english"></a>
## English

PixelOps renders an interactive WebGL office where specialized AI agents work at stationed desks, hand off deliverables step by step, pause for human-in-the-loop approval when requested, and communicate both in pipeline workflows and 1-on-1 chat threads.

### Key Capabilities

- **Multi-stage Agent Orchestration:** Run sequential pipelines across custom or prebuilt teams with live status transitions (`idle`, `working`, `waiting_approval`, `done`) reflected in the 3D scene.
- **Human-in-the-Loop Gates:** Inspect outputs between stages, request revisions with inline feedback, or approve delivery to trigger the next handoff.
- **1-on-1 Agent Chat:** Message any agent directly inside the inspector panel with shared mission context and 3D desk reaction cues.
- **Synchronized Kanban Board:** Manage missions across backlog, in-progress, review, and done columns with drag-and-drop and one-click workflow launch.
- **Live Token & Cost Analytics:** Track simulated (`$0`) vs. real API runs, token usage, per-agent leaderboard stats, and recent mission logs.
- **Bilingual UI & Theme Support:** Switch between Spanish (`ES`) and English (`EN`), Light and Dark mode, desktop and mobile (`390px+`) layouts, plus optional synthesized Web Audio feedback (muted by default).

### 3D Environments

| Scene | Architectural Style | Visual Highlights |
| --- | --- | --- |
| **Penthouse** | Dark glass high-rise executive suite | Lit city skyline towers, dark wood desks, monitor wall, lounge sofa, coffee bar, and executive glass room |
| **Estudio** | Daylight modern loft | Wood flooring, exterior trees and roads, open collaboration ping-pong table, glass partition, and command screen |
| **Maqueta** | Tactile brick studio diorama | Studio backdrop, reception area, round strategy table, hinged interior door, and modular brick perimeter walls |

### Starter Workspaces (5 Templates)

| Template Key | Focus | Included Agents |
| --- | --- | --- |
| `creative-studio` | Content strategy, short-form video scripts, and copywriting | Creative Strategist, Scriptwriter, Editor |
| `business-launch` | Value proposition, pricing model, and launch playbook | Product Strategist, Growth Marketer, Operations Lead |
| `life-planner` | Day-by-day travel itineraries, budgets, and checklists | Trip Planner, Budget Analyst, Logistics Coordinator |
| `research-studio` | Structured topic synthesis, Feynman breakdowns, and flashcards | Lead Researcher, Synthesizer, Study Coach |
| `dev-squad` | Software architecture, TypeScript implementation, and QA review | Architect, Developer, Reviewer & QA |

### Execution Modes & Providers

| Mode | Auth Requirement | Cost | Notes |
| --- | --- | --- | --- |
| **Demo Mode** | None | `$0` | Runs deterministic bilingual workflows immediately in any browser with zero setup |
| **Google Gemini** | BYOK or `GOOGLE_GENERATIVE_AI_API_KEY` | Free tier available | Recommended live option via Google AI Studio (no credit card required on free tier) |
| **OpenAI** | BYOK or `OPENAI_API_KEY` | Pay-as-you-go | Uses user-provided or server-configured key via `@ai-sdk/openai` |
| **Anthropic** | BYOK or `ANTHROPIC_API_KEY` | Pay-as-you-go | Uses user-provided or server-configured key via `@ai-sdk/anthropic` |

<details>
<summary>Repository Layout</summary>

```text
src/
  app/
    api/
      agent/chat/route.ts       # Direct 1-on-1 agent conversation endpoint
      agent/run/route.ts        # Sequential workflow step execution endpoint
      providers/status/route.ts # Server-side env var availability check (never leaks keys)
    globals.css                 # Light/Dark CSS tokens and layout styling
    layout.tsx                  # Root layout, metadata, fonts
    manifest.ts                 # PWA web app manifest
    page.tsx                    # Main client shell
  components/                   # HUD, Inspector, 3D Viewport, Kanban, Analytics, Chat, Modals
  lib/
    three/                      # Procedural Three.js scenes, characters, furniture, camera framing
    analytics.ts                # Token/cost metrics aggregation
    api-runner.ts               # Client request layer for step & provider execution
    chat-runner.ts              # 1-on-1 agent chat execution helper
    i18n.ts                     # Bilingual dictionary (es / en)
    orchestrator.ts             # Multi-step state machine and handoff coordination
    providers.ts                # Provider/model catalog and Vercel AI SDK adapter
    runner.ts                   # Built-in Demo Mode responses and server execution dispatch
    sfx.ts                      # Synthesized Web Audio sound cues
    storage.ts                  # localStorage persistence (offices, tasks, chats, history)
    templates.ts                # 5 starter general-audience workspace definitions
tests/                          # Vitest test suite (44 tests covering state, i18n, layout, API)
```

</details>

<details>
<summary>Privacy and BYOK Key Handling</summary>

- All workspaces, tasks, chat histories, and API keys are stored locally in the browser via `localStorage`.
- When running in Real Mode with a browser-supplied key, the key is sent over HTTPS in request headers exclusively for that stateless API call and is never logged or persisted on the server.
- No database or external auth service is required to run or host the application.

</details>

<details>
<summary>Local Development & Verification</summary>

Requirements: Node.js 20+ and npm.

```bash
git clone https://github.com/RodriA45/pixelops.git
cd pixelops
npm install
npm run dev
```

Open `http://localhost:3000`. On Windows, you can also run `iniciar-pixelops.bat` after `npm install`.

Verification commands:

```bash
npm run typecheck   # TypeScript strict check (tsc --noEmit)
npm test            # Vitest suite
npm run build       # Production Next.js bundle check
```

Optional environment variables (`.env.local`, copied from `.env.example`) if you want to provide shared server-side keys instead of browser BYOK:

```env
GOOGLE_GENERATIVE_AI_API_KEY=
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
```

</details>

### One-Click Free Deploy (Vercel Hobby)

PixelOps requires zero database setup and zero mandatory environment variables.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/RodriA45/pixelops)

1. Click **Deploy with Vercel** (or import `RodriA45/pixelops` from `vercel.com/new`).
2. Keep the default **Next.js** framework preset.
3. Deploy on the Hobby plan (`$0`) — Demo Mode works out of the box, and visitors can optionally add their own free Google AI Studio key from the in-app settings modal.

---

<a id="espanol"></a>
## Español

PixelOps es una oficina virtual 3D en el navegador para coordinar equipos de agentes de IA paso a paso. Funciona de inmediato en **Modo Demo (`$0`) sin registro ni tarjeta**, y también permite conectar tu propia API key de Google Gemini (capa gratuita en Google AI Studio), OpenAI o Anthropic.

### Capacidades principales

- **Orquestación de agentes por etapas:** Ejecutá flujos secuenciales con transiciones en vivo en la escena 3D (`libre`, `trabajando`, `esperando aprobación`, `listo`).
- **Control humano entre pasos:** Revisá los entregables de cada agente, pedí ajustes con comentarios o aprobá para pasar la posta al siguiente miembro del equipo.
- **Chat directo 1-a-1 por agente:** Conversá con cualquier agente desde el panel lateral manteniendo el contexto de la oficina y activando reacciones visuales en su escritorio 3D.
- **Tablero Kanban sincronizado:** Organizá misiones entre columnas (*Pendiente*, *En curso*, *En revisión*, *Hecho*) con drag-and-drop y lanzamiento directo del flujo 3D.
- **Métricas en tiempo real:** Visualizá consumo estimado, tokens, ranking por agente y comparativa entre corridas Demo (`$0`) y Modo Real.
- **Bilingüe y responsive:** Interfaz completa en español (`ES`) e inglés (`EN`), tema claro/oscuro, soporte móvil (`390px+`) y efectos de sonido Web Audio opcionales (silenciados por defecto).

### Escenarios 3D disponibles

| Escena | Estilo arquitectónico | Detalles incluidos |
| --- | --- | --- |
| **Penthouse** | Suite ejecutiva nocturna en rascacielos | Torres iluminadas de fondo, escritorios oscuros, pared de monitoreo, sillón lounge, barra de café y oficina vidriada |
| **Estudio** | Loft moderno con luz de día | Piso de madera, árboles y calles exteriores, mesa de ping-pong, tabique vidriado y pantalla central |
| **Maqueta** | Estudio táctil estilo bloques de ladrillo | Fondo de estudio, recepción, mesa circular de estrategia, puerta interior abatible y muros perimetrales modulares |

### Plantillas iniciales (5 espacios de trabajo)

| Clave | Enfoque | Equipo incluido |
| --- | --- | --- |
| `creative-studio` | Estrategia de contenido, guiones cortos y redacción | Estratega Creativo, Guionista, Editor |
| `business-launch` | Propuesta de valor, precios y plan de lanzamiento | Estratega de Producto, Growth Marketer, Operaciones |
| `life-planner` | Itinerarios día por día, presupuestos y listas de viaje | Planificador de Viajes, Analista de Presupuesto, Logística |
| `research-studio` | Resúmenes estructurados, técnica Feynman y flashcards | Investigador Principal, Sintetizador, Tutor |
| `dev-squad` | Arquitectura de software, código TypeScript y revisión QA | Arquitecta, Desarrollador, Reviewer & QA |

### Modos de ejecución y proveedores

| Modo | Credenciales | Costo | Detalles |
| --- | --- | --- | --- |
| **Modo Demo** | Ninguna | `$0` | Simula flujos completos y chat bilingüe al instante sin configurar claves |
| **Google Gemini** | BYOK o `GOOGLE_GENERATIVE_AI_API_KEY` | Capa gratuita disponible | Opción real recomendada usando Google AI Studio (sin tarjeta en tier gratuito) |
| **OpenAI** | BYOK o `OPENAI_API_KEY` | Según consumo | Ejecuta con clave propia del navegador o variable del servidor vía `@ai-sdk/openai` |
| **Anthropic** | BYOK o `ANTHROPIC_API_KEY` | Según consumo | Ejecuta con clave propia del navegador o variable del servidor vía `@ai-sdk/anthropic` |

<details>
<summary>Estructura del repositorio</summary>

```text
src/
  app/
    api/
      agent/chat/route.ts       # Endpoint de chat directo 1-a-1 con cada agente
      agent/run/route.ts        # Endpoint de ejecución paso a paso del flujo
      providers/status/route.ts # Verifica qué proveedores existen en el servidor sin exponer claves
    globals.css                 # Tokens visuales (modo claro/oscuro) y estilos globales
    layout.tsx                  # Layout principal, tipografías y metadatos
    manifest.ts                 # Manifiesto PWA
    page.tsx                    # Interfaz principal de cliente
  components/                   # HUD, Inspector, Viewport 3D, Kanban, Métricas, Chat y Modales
  lib/
    three/                      # Escenas 3D procedurales, personajes, mobiliario y encuadres de cámara
    analytics.ts                # Cálculo de métricas de tokens y costos
    api-runner.ts               # Cliente para ejecución de pasos y chequeo de proveedores
    chat-runner.ts              # Cliente para chat 1-a-1
    i18n.ts                     # Diccionario completo ES / EN
    orchestrator.ts             # Máquina de estados del flujo multi-agente
    providers.ts                # Catálogo de modelos y adaptador Vercel AI SDK
    runner.ts                   # Respuestas Demo y ejecución real en servidor
    sfx.ts                      # Sonidos sintetizados vía Web Audio API
    storage.ts                  # Persistencia local en navegador (oficinas, tareas, chats, historial)
    templates.ts                # Definición de las 5 oficinas iniciales
tests/                          # Suite Vitest (44 tests de estado, i18n, layout 3D y API)
```

</details>

<details>
<summary>Privacidad y manejo de API Keys (BYOK)</summary>

- Las oficinas, tareas Kanban, chats y claves cargadas por el usuario se guardan únicamente en el `localStorage` de su navegador.
- En Modo Real, la clave viaja por HTTPS en los encabezados de cada petición hacia rutas stateless de Next.js y nunca se almacena en base de datos ni logs del servidor.
- No requiere cuentas de usuario ni infraestructura externa de persistencia.

</details>

<details>
<summary>Instalación local y pruebas</summary>

Requisitos: Node.js 20+ y npm.

```bash
git clone https://github.com/RodriA45/pixelops.git
cd pixelops
npm install
npm run dev
```

Abrí `http://localhost:3000`. En Windows también podés ejecutar `iniciar-pixelops.bat` luego de `npm install`.

Comandos de verificación:

```bash
npm run typecheck   # Validación estricta de TypeScript
npm test            # Suite de tests en Vitest
npm run build       # Compilación de producción Next.js
```

Variables opcionales en `.env.local` (basado en `.env.example`) si preferís dejar claves compartidas en el servidor:

```env
GOOGLE_GENERATIVE_AI_API_KEY=
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
```

</details>

### Deploy gratuito en Vercel

No necesita base de datos ni variables de entorno obligatorias (`$0` en plan Hobby).

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/RodriA45/pixelops)

1. Hacé clic en **Deploy with Vercel** o importá `RodriA45/pixelops` desde `vercel.com/new`.
2. Dejá el preset **Next.js** por defecto sin agregar variables obligatorias.
3. Desplegá en plan **Hobby** (`$0`): el Modo Demo queda funcionando al instante y cada visitante puede cargar su clave gratuita de Google AI Studio desde el botón de API Keys.
