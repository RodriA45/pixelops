<div align="center">

# PixelOps

Interactive 3D virtual office for orchestrating multi-step AI agent teams in the browser.  
Run workflows in zero-cost Demo Mode with zero signup, or bring your own Gemini, OpenAI, or Anthropic API key.

![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js)
![Three.js](https://img.shields.io/badge/Three.js-0.187-000000?style=flat-square&logo=three.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Vercel AI SDK](https://img.shields.io/badge/Vercel%20AI%20SDK-latest-000000?style=flat-square&logo=vercel)
![Live on Vercel](https://img.shields.io/badge/Live-pixelops--navy.vercel.app-0F172A?style=flat-square&logo=vercel)
![Demo Mode](https://img.shields.io/badge/Demo%20Mode-%240%20Free-16A34A?style=flat-square)

[Live Demo](https://pixelops-navy.vercel.app) · [English](#english) · [Español](#espanol) · [3D Scenes](#3d-environments) · [Features](#workspace-features) · [Architecture](#architecture)

<br />

<a href="https://pixelops-navy.vercel.app">
  <img src="docs/media/hero-penthouse.jpg" alt="PixelOps 3D Penthouse running a multi-agent workflow with human-in-the-loop approval" width="100%" />
</a>

<sub>Multi-agent workflow executing live in the 3D Penthouse scene with active conduit lighting and human-in-the-loop review gates.</sub>

</div>

---

<a id="3d-environments"></a>
## 3D Environments / Escenarios 3D

Switch scenes live in Dark or Light mode with preset camera angles (`Overview`, `Engineering`, `Executive`, `Lounge`) and full orbit controls.

<table>
  <tr>
    <td width="33.3%" align="center" valign="top">
      <img src="docs/media/scene-penthouse.jpg" alt="Penthouse 3D dark high-rise executive suite" width="100%" />
      <br />
      <strong>Penthouse</strong>
      <br />
      <sub>Dark glass high-rise executive suite surrounded by illuminated city skyline towers, lounge sofa, coffee bar, and glass leadership office.</sub>
    </td>
    <td width="33.3%" align="center" valign="top">
      <img src="docs/media/scene-estudio.jpg" alt="Estudio daylight modern loft 3D scene" width="100%" />
      <br />
      <strong>Estudio</strong>
      <br />
      <sub>Daylight loft with hardwood floors, exterior roads and trees, open ping-pong collaboration corner, glass partitions, and command wall.</sub>
    </td>
    <td width="33.3%" align="center" valign="top">
      <img src="docs/media/scene-maqueta.jpg" alt="Maqueta tactile studio diorama 3D scene" width="100%" />
      <br />
      <strong>Maqueta</strong>
      <br />
      <sub>Tactile brick studio diorama featuring a reception desk, round strategy table, hinged interior door, and modular stud perimeter walls.</sub>
    </td>
  </tr>
</table>

---

<a id="workspace-features"></a>
## Workspace Features / Funciones del Espacio

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/feature-welcome.jpg" alt="Welcome workspace selector showing 5 starter templates" width="100%" />
      <br />
      <strong>Starter Workspaces (5 Templates)</strong>
      <br />
      <sub>Pick a pre-configured team on first visit: Creative & Social Studio, Business Launch, Personal & Travel Planner, Study & Research, or Dev Squad.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/feature-chat.jpg" alt="1-on-1 agent chat panel with 3D desk reaction" width="100%" />
      <br />
      <strong>Direct 1-on-1 Agent Chat</strong>
      <br />
      <sub>Message any agent inside the Inspector panel using shared mission context, live 3D desk speech cues, and one-click promotion to a full pipeline mission.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/feature-kanban.jpg" alt="Synchronized Kanban mission board in dark mode" width="100%" />
      <br />
      <strong>Synchronized Kanban Board</strong>
      <br />
      <sub>Organize tasks across Backlog, In Progress, Review, and Done columns with drag-and-drop and direct launch into the 3D pipeline.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/media/feature-analytics.jpg" alt="Office analytics modal showing completion rate, token split, and $0 demo cost" width="100%" />
      <br />
      <strong>Live Token & Cost Analytics</strong>
      <br />
      <sub>Track mission completion rate, token breakdown per agent, provider distribution, and estimated USD spend versus zero-cost Demo runs.</sub>
    </td>
  </tr>
</table>

---

<a id="architecture"></a>
## Architecture / Arquitectura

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

  UI -->|"Workflow Step + Optional BYOK Header"| RunAPI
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

PixelOps renders an interactive WebGL office where specialized AI agents work at stationed desks, hand off deliverables sequentially, pause for human-in-the-loop approval when configured, and respond in both pipeline workflows and 1-on-1 chat threads.

### Core Capabilities

- **Multi-Stage Pipeline Orchestration:** Execute sequential tasks across custom or template teams with live status transitions (`idle`, `working`, `waiting_approval`, `done`) synchronized to the 3D scene.
- **Human-in-the-Loop Review Gates:** Inspect Markdown deliverables between stages, submit inline revision feedback, or approve delivery to trigger the next handoff.
- **1-on-1 Agent Chat:** Conclude quick follow-ups or exploratory prompts directly with any team member while keeping recent workspace deliverables in context.
- **Synchronized Kanban Board:** Manage missions across Backlog, In Progress, Review, and Done columns, and launch cards directly into the active 3D office.
- **Token & Spend Telemetry:** Inspect completion rate, per-agent token consumption, Demo (`$0.0000`) vs. Real Mode splits, and recent mission logs.
- **Responsive, Bilingual, Accessible:** Full Spanish (`ES`) and English (`EN`) localization, Dark and Light themes, desktop and mobile (`390px+`) layouts, and optional Web Audio sound cues (muted by default).

### Starter Workspaces (5 Templates)

| Template Key | Focus | Included Agents |
| --- | --- | --- |
| `creative-studio` | Content strategy, short-form video scripts, and copywriting | Content Strategist, Scriptwriter, Brand Editor |
| `business-launch` | Value proposition, pricing model, and launch playbook | Product Strategist, Growth Marketer, Operations Lead |
| `life-planner` | Day-by-day travel itineraries, budgets, and checklists | Trip Planner, Budget Analyst, Logistics Coordinator |
| `research-studio` | Active-recall study plans, Feynman breakdowns, and flashcards | Lead Researcher, Synthesizer, Study Coach |
| `dev-squad` | Software architecture, TypeScript implementation, and QA review | Architect, Developer, Reviewer & QA |

### Execution Modes & Providers

| Mode | Auth Requirement | Cost | Notes |
| --- | --- | --- | --- |
| **Demo Mode** | None | `$0` | Runs deterministic bilingual workflows and chat immediately in the browser with zero setup |
| **Google Gemini** | BYOK or `GOOGLE_GENERATIVE_AI_API_KEY` | Free tier available | Recommended live option via Google AI Studio (no credit card required on free tier) |
| **OpenAI** | BYOK or `OPENAI_API_KEY` | Pay-as-you-go | Uses user-provided or server-configured key via `@ai-sdk/openai` |
| **Anthropic** | BYOK or `ANTHROPIC_API_KEY` | Pay-as-you-go | Uses user-provided or server-configured key via `@ai-sdk/anthropic` |

<details>
<summary>Repository Layout</summary>

```text
docs/
  media/                        # Production WebGL screenshots used in documentation
src/
  app/
    api/
      agent/chat/route.ts       # Direct 1-on-1 agent conversation endpoint
      agent/run/route.ts        # Sequential workflow step execution endpoint
      providers/status/route.ts # Server-side env var availability check (never exposes keys)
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
<summary>Privacy & BYOK Key Handling</summary>

- All workspaces, Kanban tasks, chat histories, and BYOK keys are stored locally in the browser via `localStorage`.
- When running Real Mode with a browser-supplied key, the key is transmitted over HTTPS solely for that stateless API request and is never persisted or logged on the server.
- No database or third-party authentication service is required to self-host or use PixelOps.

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
npm test            # Vitest suite (44 tests)
npm run build       # Production Next.js bundle check
```

Optional environment variables (`.env.local`, copied from `.env.example`) if you want shared server-side keys instead of per-visitor browser BYOK:

```env
GOOGLE_GENERATIVE_AI_API_KEY=
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
```

</details>

### One-Click Free Deploy (Vercel Hobby)

PixelOps requires zero database provisioning and zero mandatory environment variables.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/RodriA45/pixelops)

1. Click **Deploy with Vercel** (or import `RodriA45/pixelops` from `vercel.com/new`).
2. Keep the default **Next.js** framework preset.
3. Deploy on the Hobby plan (`$0`) — Demo Mode works out of the box, and visitors can add their own free Google AI Studio key anytime from the in-app **API Keys** modal.

---

<a id="espanol"></a>
## Español

PixelOps es una oficina virtual 3D en el navegador para coordinar equipos de agentes de IA paso a paso. Funciona de inmediato en **Modo Demo (`$0`) sin registro ni tarjeta**, y también permite conectar tu propia API key de Google Gemini (capa gratuita en Google AI Studio), OpenAI o Anthropic.

### Capacidades principales

- **Orquestación de agentes por etapas:** Ejecutá flujos secuenciales con transiciones en vivo sincronizadas en el escenario 3D (`libre`, `trabajando`, `esperando aprobación`, `listo`).
- **Control humano entre pasos:** Revisá los entregables en Markdown de cada agente, pedí ajustes con feedback puntual o aprobá para pasar la posta al siguiente miembro.
- **Chat directo 1-a-1 por agente:** Conversá con cualquier integrante desde el panel lateral manteniendo el contexto reciente de la oficina, con burbujas en su escritorio 3D y promoción directa a misión.
- **Tablero Kanban sincronizado:** Organizá tareas entre *Backlog*, *En progreso*, *En revisión* y *Completado* con drag-and-drop y lanzamiento directo al flujo 3D.
- **Métricas en tiempo real:** Visualizá tasa de éxito, consumo de tokens por agente, distribución por proveedor y comparativa entre Modo Demo (`$0.0000`) y Modo Real.
- **Bilingüe, responsivo y con temas:** Interfaz completa en español (`ES`) e inglés (`EN`), modo oscuro y claro, diseño adaptable a móviles (`390px+`) y sonidos Web Audio opcionales (silenciados por defecto).

### Plantillas iniciales (5 espacios de trabajo)

| Clave | Enfoque | Equipo incluido |
| --- | --- | --- |
| `creative-studio` | Estrategia de contenido, guiones cortos y redacción | Estratega de Contenido, Guionista & Copywriter, Editora de Marca |
| `business-launch` | Propuesta de valor, precios y plan de lanzamiento | Estratega de Producto, Growth Marketer, Operaciones |
| `life-planner` | Itinerarios día por día, presupuestos y listas de viaje | Planificador de Viajes, Analista de Presupuesto, Logística |
| `research-studio` | Planes con memoria activa, técnica Feynman y flashcards | Investigador Principal, Sintetizador, Tutor de Estudio |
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
docs/
  media/                        # Capturas de producción integradas en la documentación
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
npm test            # Suite de tests en Vitest (44 tests)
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
3. Desplegá en plan **Hobby** (`$0`): el Modo Demo queda funcionando al instante y cada visitante puede cargar su clave gratuita de Google AI Studio desde el botón de **API Keys**.
