# PixelOps — Oficina Virtual 3D de Agentes IA

**100% gratis, sin registro y listo para todo público.**  
Armá tu oficina virtual 3D (*Penthouse*, *Estudio* o *Maqueta*) y poné a trabajar un equipo de agentes IA paso a paso para:

- **Estudio Creativo & Redes:** estrategias semanales, guiones de Reels/TikTok y copys.
- **Emprendimiento & Negocios:** propuestas de valor, precios y planes de lanzamiento.
- **Planificador Personal & Viajes:** itinerarios día por día, presupuestos y checklists.
- **Estudio y Aprendizaje:** resúmenes claros, técnica Feynman y flashcards.
- **Equipo de Programación:** arquitectura, implementación TypeScript y revisión QA.

Además incluye **Chat 1-a-1 directo** por agente, **Tablero Kanban** sincronizado con el flujo 3D, **Métricas** de tokens/costos, **Modo Demo instantáneo ($0)** y **Modo Real gratuito** trayendo tu propia clave de [Google AI Studio](https://aistudio.google.com/apikey) (sin tarjeta de crédito) o de OpenAI / Anthropic.

---

## Deploy gratis en Vercel en 2 minutos

No requiere base de datos ni variables de entorno obligatorias (`$0` en Vercel Hobby):

### Opción A — Con GitHub (sin usar terminal)
1. Subí este proyecto a un repositorio en GitHub.
2. Entrá a [vercel.com/new](https://vercel.com/new) e importá el repositorio.
3. Dejá el preset **Next.js** tal como viene (no hace falta agregar variables de entorno) y tocá **Deploy**.

### Opción B — Con Vercel CLI
```bash
npm install
npx vercel --prod
```

*(Opcional: si querés habilitar Modo Real sin que el visitante cargue su propia API key, definí `GOOGLE_GENERATIVE_AI_API_KEY` en Vercel Project Settings → Environment Variables.)*

---

## Correr en tu PC

En Windows podés hacer doble clic en `iniciar-pixelops.bat`, o desde terminal:

```bash
npm install
npm run dev
```

Abrí [http://localhost:3000](http://localhost:3000).
