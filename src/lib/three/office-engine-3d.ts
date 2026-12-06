import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import type {
  AgentConfig,
  AgentStatus,
  DeskSlot,
  OfficeEvent,
  SceneId,
  ThemeMode,
} from '@/lib/types';
import {
  CAMERA_PRESETS,
  DESKS_3D,
  LOUNGE_SPOTS_3D,
  SCENE_STYLE_META,
  findPath3D,
  getConduitPathForDesk,
  type CameraPresetId,
  type Vec3,
} from '@/lib/three/layout';
import {
  createCharacter3D,
  updateCharacter3DPose,
  type Character3DRig,
} from '@/lib/three/character3d';
import { buildOfficeWorld3D, type BuiltWorld3D } from '@/lib/three/worlds';
import {
  paintLiveKpiCanvas,
  paintLoungeTvCanvas,
  paintMonitorCanvas,
} from '@/lib/three/textures';

export interface HudAgentProjection {
  id: string;
  name: string;
  role: string;
  status: AgentStatus;
  speech: string | null;
  selected: boolean;
  screenX: number;
  screenY: number;
  visible: boolean;
}

export interface HudEmptyDeskProjection {
  slot: DeskSlot;
  screenX: number;
  screenY: number;
  visible: boolean;
}

export interface Engine3DCallbacks {
  onSelectAgent?: (agentId: string) => void;
  onSelectEmptyDesk?: (deskSlot: DeskSlot) => void;
  onHudFrame?: (
    agents: HudAgentProjection[],
    emptyDesks: HudEmptyDeskProjection[]
  ) => void;
}

interface Actor3D {
  config: AgentConfig;
  rig: Character3DRig;
  status: AgentStatus;
  pos: Vec3;
  yaw: number;
  targetYaw: number;
  path: Vec3[];
  walkCycle: number;
  isSeated: boolean;
  hasCoffee: boolean;
  pendingSeated: boolean;
  pendingCoffee: boolean;
  pendingFacingYaw: number;
  speechText: string | null;
  speechUntil: number;
  completedFlashUntil: number;
  nextIdleMoveAt: number;
  phaseOffset: number;
}

interface DataPulse {
  mesh: THREE.Mesh;
  path: Vec3[];
  progress: number;
  speed: number;
  loop: boolean;
  slot: DeskSlot;
}

interface CameraFlight {
  startPos: THREE.Vector3;
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  endTarget: THREE.Vector3;
  elapsed: number;
  duration: number;
}

const WALK_SPEED_MPS = 2.65;

export class OfficeEngine3D {
  private container: HTMLElement | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private envTarget: THREE.WebGLRenderTarget | null = null;
  private rightInset = 0;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera | null = null;
  private controls: OrbitControls | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private ambientLight: THREE.HemisphereLight | null = null;
  private keyLight: THREE.DirectionalLight | null = null;
  private fillLight: THREE.DirectionalLight | null = null;

  private world: BuiltWorld3D | null = null;
  private sceneId: SceneId = 'tower';
  private theme: ThemeMode = 'dark';
  private missionTitle = 'PIXELOPS SPRINT';

  private actors = new Map<string, Actor3D>();
  private actorsGroup = new THREE.Group();
  private pulsesGroup = new THREE.Group();
  private dataPulses: DataPulse[] = [];
  private pulseGeo = new THREE.SphereGeometry(0.11, 10, 10);

  private selectedAgentId: string | null = null;
  private hoveredAgentId: string | null = null;
  private cameraFlight: CameraFlight | null = null;

  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

  private rafId: number | null = null;
  private lastTs = 0;
  private elapsed = 0;
  private lastTexUpdate = -1;
  private callbacks: Engine3DCallbacks;

  private readonly boundPointerMove = (e: PointerEvent) => this.onPointerMove(e);
  private readonly boundPointerDown = (e: PointerEvent) => this.onPointerDown(e);
  private readonly boundPointerUp = (e: PointerEvent) => this.onPointerUp(e);
  private readonly boundVisibility = () => this.onVisibilityChange();

  constructor(
    initialScene: SceneId = 'tower',
    initialTheme: ThemeMode = 'dark',
    callbacks: Engine3DCallbacks = {}
  ) {
    this.sceneId = initialScene;
    this.theme = initialTheme;
    this.callbacks = callbacks;
  }

  attach(container: HTMLElement): boolean {
    this.detach();
    this.container = container;

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    try {
      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance',
        alpha: false,
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(w, h);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.06;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);
      this.renderer = renderer;

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new RoomEnvironment();
      this.envTarget = pmrem.fromScene(envScene, 0.04);
      this.scene.environment = this.envTarget.texture;
      envScene.dispose();
      pmrem.dispose();
    } catch {
      return false;
    }

    const camera = new THREE.PerspectiveCamera(28, w / h, 0.3, 180);
    const ov = CAMERA_PRESETS.overview;
    camera.position.set(ov.position.x, ov.position.y, ov.position.z);
    this.camera = camera;
    this.applyViewOffset(w, h);

    if (this.renderer) {
      try {
        const composer = new EffectComposer(this.renderer);
        composer.addPass(new RenderPass(this.scene, camera));
        const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.24, 0.42, 0.94);
        composer.addPass(bloom);
        composer.addPass(new OutputPass());
        this.bloomPass = bloom;
        this.composer = composer;
      } catch {
        this.composer = null;
        this.bloomPass = null;
      }
    }

    const controls = new OrbitControls(camera, this.renderer.domElement);
    controls.target.set(ov.target.x, ov.target.y, ov.target.z);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minPolarAngle = Math.PI * 0.14;
    controls.minDistance = 2.6;
    controls.maxDistance = 42;
    controls.addEventListener('start', () => {
      // Yield flight immediately whenever the user grabs the 3D camera manually
      this.cameraFlight = null;
    });
    this.controls = controls;

    // Studio Lighting Rig
    this.ambientLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 0.9);
    this.keyLight = new THREE.DirectionalLight(0xfff5e4, 1.55);
    this.keyLight.position.set(14, 22, 12);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 65;
    this.keyLight.shadow.camera.left = -16;
    this.keyLight.shadow.camera.right = 16;
    this.keyLight.shadow.camera.top = 16;
    this.keyLight.shadow.camera.bottom = -16;
    this.keyLight.shadow.bias = -0.0005;

    this.fillLight = new THREE.DirectionalLight(0x60a5fa, 0.55);
    this.fillLight.position.set(-14, 10, -10);

    this.scene.add(this.ambientLight, this.keyLight, this.fillLight);
    this.scene.add(this.actorsGroup);
    this.scene.add(this.pulsesGroup);

    this.applyAtmosphere();
    this.rebuildWorld();
    this.rebuildDataPulses();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.boundPointerMove);
    dom.addEventListener('pointerdown', this.boundPointerDown);
    dom.addEventListener('pointerup', this.boundPointerUp);
    document.addEventListener('visibilitychange', this.boundVisibility);

    this.lastTs = performance.now();
    this.startLoop();
    return true;
  }

  detach(): void {
    this.stopLoop();
    document.removeEventListener('visibilitychange', this.boundVisibility);
    if (this.renderer) {
      const dom = this.renderer.domElement;
      dom.removeEventListener('pointermove', this.boundPointerMove);
      dom.removeEventListener('pointerdown', this.boundPointerDown);
      dom.removeEventListener('pointerup', this.boundPointerUp);
    }
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    for (const actor of this.actors.values()) {
      this.actorsGroup.remove(actor.rig.root);
      disposeObject3D(actor.rig.root);
    }
    this.actors.clear();
    while (this.pulsesGroup.children.length > 0) {
      const child = this.pulsesGroup.children[0];
      this.pulsesGroup.remove(child);
      disposeObject3D(child, false);
    }
    this.pulseGeo.dispose();
    this.dataPulses = [];
    this.controls?.dispose();
    this.controls = null;
    this.world?.dispose();
    this.world = null;
    this.composer?.dispose();
    this.composer = null;
    this.bloomPass = null;
    this.envTarget?.dispose();
    this.envTarget = null;
    this.scene.environment = null;
    this.renderer?.dispose();
    this.renderer = null;
    if (this.container) {
      this.container.innerHTML = '';
    }
    this.container = null;
  }

  setScene(nextScene: SceneId): void {
    if (nextScene === this.sceneId) return;
    this.sceneId = nextScene;
    this.applyAtmosphere();
    this.rebuildWorld();
    this.rebuildCharacterRigs();
    this.rebuildDataPulses();
  }

  setTheme(nextTheme: ThemeMode): void {
    if (nextTheme === this.theme) return;
    this.theme = nextTheme;
    this.applyAtmosphere();
    this.rebuildWorld();
  }

  setMissionTitle(title: string): void {
    this.missionTitle = title.trim() || 'PIXELOPS SPRINT';
    this.lastTexUpdate = -1;
  }

  setSelectedAgent(agentId: string | null): void {
    this.selectedAgentId = agentId;
  }

  setRightInset(px: number): void {
    if (this.rightInset === px) return;
    this.rightInset = px;
    if (this.container && this.camera) {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      this.applyViewOffset(w, h);
    }
  }

  private applyViewOffset(w: number, h: number): void {
    if (!this.camera) return;
    if (w >= 1024 && this.rightInset > 0) {
      this.camera.setViewOffset(w, h, this.rightInset * 0.46, 0, w, h);
    } else {
      this.camera.clearViewOffset();
    }
  }

  /** Smoothly fly the 3D camera to a department preset */
  flyToPreset(presetId: CameraPresetId): void {
    const preset = CAMERA_PRESETS[presetId];
    if (!preset || !this.camera || !this.controls) return;
    this.cameraFlight = {
      startPos: this.camera.position.clone(),
      endPos: new THREE.Vector3(preset.position.x, preset.position.y, preset.position.z),
      startTarget: this.controls.target.clone(),
      endTarget: new THREE.Vector3(preset.target.x, preset.target.y, preset.target.z),
      elapsed: 0,
      duration: 0.85,
    };
  }

  /**
   * Smoothly fly the 3D camera directly to frame the agent's FACE & keyboard
   * from an unobstructed front-3/4 angle (David Chavarin / IA no Seu Tempo style!).
   */
  flyToAgent(agentId: string, immediate = false): void {
    const actor = this.actors.get(agentId);
    if (!actor || !this.camera || !this.controls) return;

    const fx = Math.sin(actor.yaw);
    const fz = Math.cos(actor.yaw);
    const rx = Math.cos(actor.yaw);
    const rz = -Math.sin(actor.yaw);

    const targetY = actor.isSeated ? 1.18 : 1.32;
    const endTarget = new THREE.Vector3(
      actor.pos.x + fx * (actor.isSeated ? 0.14 : 0),
      targetY,
      actor.pos.z + fz * (actor.isSeated ? 0.14 : 0)
    );
    const fwdDist = actor.isSeated ? 2.75 : 3.2;
    const sideDist = actor.isSeated ? 2.25 : 1.75;
    const endPos = new THREE.Vector3(
      actor.pos.x + fx * fwdDist + rx * sideDist,
      targetY + (actor.isSeated ? 1.28 : 1.08),
      actor.pos.z + fz * fwdDist + rz * sideDist
    );

    if (immediate) {
      this.cameraFlight = null;
      this.camera.position.copy(endPos);
      this.controls.target.copy(endTarget);
      this.controls.update();
      return;
    }

    this.cameraFlight = {
      startPos: this.camera.position.clone(),
      endPos,
      startTarget: this.controls.target.clone(),
      endTarget,
      elapsed: 0,
      duration: 0.85,
    };
  }

  setAgents(agents: AgentConfig[]): void {
    const nextIds = new Set(agents.map((a) => a.id));
    for (const [id, existing] of this.actors.entries()) {
      if (!nextIds.has(id)) {
        this.actorsGroup.remove(existing.rig.root);
        disposeObject3D(existing.rig.root);
        this.actors.delete(id);
      }
    }

    agents.forEach((agent, idx) => {
      const existing = this.actors.get(agent.id);
      if (existing) {
        const avatarChanged = existing.config.avatarId !== agent.avatarId;
        const deskChanged = existing.config.deskSlot !== agent.deskSlot;
        existing.config = agent;
        if (avatarChanged) {
          this.actorsGroup.remove(existing.rig.root);
          disposeObject3D(existing.rig.root);
          existing.rig = createCharacter3D(agent.avatarId, agent.id, this.sceneId);
          existing.rig.root.position.set(existing.pos.x, existing.pos.y, existing.pos.z);
          existing.rig.root.rotation.y = existing.yaw;
          this.actorsGroup.add(existing.rig.root);
        }
        if (deskChanged && existing.status === 'idle') {
          const newDesk = DESKS_3D[agent.deskSlot];
          if (newDesk) {
            existing.isSeated = false;
            existing.hasCoffee = false;
            existing.pendingSeated = true;
            existing.pendingCoffee = false;
            existing.pendingFacingYaw = newDesk.facingYaw;
            existing.path = findPath3D(existing.pos, newDesk.seatPos);
          }
        }
      } else {
        const loungePool = [LOUNGE_SPOTS_3D[1], LOUNGE_SPOTS_3D[3], LOUNGE_SPOTS_3D[2], LOUNGE_SPOTS_3D[0]];
        const desk = DESKS_3D[agent.deskSlot] ?? DESKS_3D[0];
        const lounge = loungePool[(idx - 2 + loungePool.length) % loungePool.length];
        const startAtDesk = idx < 2;
        const pos = startAtDesk ? { ...desk.seatPos } : { ...lounge.pos };
        const yaw = startAtDesk ? desk.facingYaw : lounge.facingYaw;

        const rig = createCharacter3D(agent.avatarId, agent.id, this.sceneId);
        rig.root.position.set(pos.x, pos.y, pos.z);
        rig.root.rotation.y = yaw;
        this.actorsGroup.add(rig.root);

        this.actors.set(agent.id, {
          config: agent,
          rig,
          status: 'idle',
          pos,
          yaw,
          targetYaw: yaw,
          path: [],
          walkCycle: idx * 1.4,
          isSeated: startAtDesk || Boolean(lounge.seated),
          hasCoffee: !startAtDesk && lounge.activity === 'coffee',
          pendingSeated: startAtDesk || Boolean(lounge.seated),
          pendingCoffee: !startAtDesk && lounge.activity === 'coffee',
          pendingFacingYaw: yaw,
          speechText: null,
          speechUntil: 0,
          completedFlashUntil: 0,
          nextIdleMoveAt: this.elapsed + 4 + idx * 4,
          phaseOffset: idx * 1.9,
        });
      }
    });
  }

  handleEvent(event: OfficeEvent): void {
    switch (event.type) {
      case 'run_started': {
        this.missionTitle = event.prompt.trim() || this.missionTitle;
        for (const actor of this.actors.values()) {
          actor.status = 'idle';
          actor.completedFlashUntil = 0;
          actor.speechText = null;
          actor.nextIdleMoveAt = this.elapsed + 14 + actor.phaseOffset * 2;
        }
        break;
      }
      case 'agent_walking': {
        const actor = this.actors.get(event.agentId);
        const desk = DESKS_3D[event.deskSlot];
        if (actor && desk) {
          actor.status = 'walking_to_desk';
          actor.isSeated = false;
          actor.hasCoffee = false;
          actor.pendingSeated = true;
          actor.pendingCoffee = false;
          actor.pendingFacingYaw = desk.facingYaw;
          actor.speechText = 'En camino...';
          actor.speechUntil = this.elapsed + 2.2;
          actor.path = findPath3D(actor.pos, desk.seatPos);
        }
        break;
      }
      case 'agent_working': {
        const actor = this.actors.get(event.agentId);
        if (actor) {
          const desk = DESKS_3D[actor.config.deskSlot];
          actor.status = 'working';
          actor.hasCoffee = false;
          actor.speechText = null;
          if (desk) {
            const dist = Math.hypot(actor.pos.x - desk.seatPos.x, actor.pos.z - desk.seatPos.z);
            if (dist > 0.45) {
              actor.isSeated = false;
              actor.pendingSeated = true;
              actor.pendingFacingYaw = desk.facingYaw;
              actor.path = findPath3D(actor.pos, desk.seatPos);
            } else {
              actor.pos = { ...desk.seatPos };
              actor.path = [];
              actor.isSeated = true;
              actor.targetYaw = desk.facingYaw;
            }
          }
          if (
            this.camera &&
            this.controls &&
            this.camera.position.distanceTo(this.controls.target) < 7.5
          ) {
            this.flyToAgent(event.agentId);
          }
        }
        break;
      }
      case 'agent_waiting_approval': {
        const actor = this.actors.get(event.agentId);
        if (actor) {
          actor.status = 'waiting_approval';
          actor.speechText = '¿Revisás esto?';
          actor.speechUntil = this.elapsed + 5;
          if (
            this.camera &&
            this.controls &&
            this.camera.position.distanceTo(this.controls.target) < 7.5
          ) {
            this.flyToAgent(event.agentId);
          }
        }
        break;
      }
      case 'agent_completed': {
        const actor = this.actors.get(event.agentId);
        if (actor) {
          actor.status = 'completed';
          actor.completedFlashUntil = this.elapsed + 2.6;
          actor.speechText = '¡Listo! ✓';
          actor.speechUntil = this.elapsed + 2.4;
        }
        break;
      }
      case 'agent_handoff': {
        const fromActor = this.actors.get(event.fromAgentId);
        const targetDesk = DESKS_3D[event.toDeskSlot];
        if (fromActor && targetDesk) {
          fromActor.status = 'handoff';
          fromActor.isSeated = false;
          fromActor.hasCoffee = false;
          fromActor.speechText = '¡Te paso mi parte!';
          fromActor.speechUntil = this.elapsed + 2.8;
          const standNextToTarget: Vec3 = {
            x: targetDesk.seatPos.x,
            y: 0,
            z: targetDesk.seatPos.z + 1.0,
          };
          const lounge = LOUNGE_SPOTS_3D[fromActor.config.deskSlot % LOUNGE_SPOTS_3D.length];
          fromActor.pendingSeated = Boolean(lounge.seated);
          fromActor.pendingCoffee = lounge.activity === 'coffee';
          fromActor.pendingFacingYaw = lounge.facingYaw;
          const p1 = findPath3D(fromActor.pos, standNextToTarget);
          const p2 = findPath3D(standNextToTarget, lounge.pos);
          fromActor.path = [...p1, ...p2];
          this.spawnBurstPulse(event.toDeskSlot, 0x0a84ff);
        }
        break;
      }
      case 'agent_error': {
        const actor = this.actors.get(event.agentId);
        if (actor) {
          actor.status = 'error';
          actor.speechText = 'Hubo un error';
          actor.speechUntil = this.elapsed + 4;
        }
        break;
      }
      case 'run_completed':
      case 'run_cancelled': {
        let idx = 0;
        for (const actor of this.actors.values()) {
          if (event.type === 'run_cancelled') actor.status = 'idle';
          const lounge = LOUNGE_SPOTS_3D[idx % LOUNGE_SPOTS_3D.length];
          actor.isSeated = false;
          actor.pendingSeated = Boolean(lounge.seated);
          actor.pendingCoffee = lounge.activity === 'coffee';
          actor.pendingFacingYaw = lounge.facingYaw;
          actor.path = findPath3D(actor.pos, lounge.pos);
          actor.nextIdleMoveAt = this.elapsed + 12 + idx * 4;
          idx++;
        }
        break;
      }
      case 'agent_chunk':
        break;
    }
  }

  private applyAtmosphere(): void {
    const meta = SCENE_STYLE_META[this.sceneId];
    const isDark = this.theme === 'dark';

    let bgHex = 0x0d1829;
    if (this.sceneId === 'tower') {
      bgHex = isDark ? 0x0d1829 : 0xdbeafe;
    } else if (this.sceneId === 'studio') {
      bgHex = isDark ? 0x0f1b2d : 0xdbeafe;
    } else {
      bgHex = isDark ? 0x1c1917 : 0xeaddcf;
    }

    this.scene.background = new THREE.Color(bgHex);
    this.scene.fog = new THREE.Fog(bgHex, meta.fogNear, meta.fogFar);
    this.scene.environmentIntensity = this.sceneId === 'tower' ? 0.52 : 0.42;
    if (this.bloomPass) {
      this.bloomPass.strength = this.sceneId === 'tower' ? 0.24 : 0;
    }

    if (this.ambientLight && this.keyLight && this.fillLight) {
      if (this.sceneId === 'tower' && isDark) {
        this.ambientLight.intensity = 1.02;
        this.keyLight.intensity = 1.55;
        this.keyLight.color.setHex(0xfff1dc);
        this.fillLight.intensity = 0.78;
        this.fillLight.color.setHex(0x38bdf8);
      } else if (this.sceneId === 'studio') {
        this.ambientLight.intensity = isDark ? 0.88 : 1.05;
        this.keyLight.intensity = isDark ? 1.25 : 1.45;
        this.keyLight.color.setHex(0xfffbeb);
        this.fillLight.intensity = 0.48;
        this.fillLight.color.setHex(0x93c5fd);
      } else {
        this.ambientLight.intensity = isDark ? 0.96 : 1.08;
        this.keyLight.intensity = 1.42;
        this.keyLight.color.setHex(0xfffaf0);
        this.fillLight.intensity = 0.5;
        this.fillLight.color.setHex(0x93c5fd);
      }
    }
  }

  private rebuildWorld(): void {
    if (this.world) {
      this.scene.remove(this.world.root);
      this.world.dispose();
    }
    this.world = buildOfficeWorld3D(this.sceneId, this.theme);
    this.scene.add(this.world.root);
    this.lastTexUpdate = -1;
  }

  private rebuildCharacterRigs(): void {
    for (const actor of this.actors.values()) {
      this.actorsGroup.remove(actor.rig.root);
      disposeObject3D(actor.rig.root);
      actor.rig = createCharacter3D(actor.config.avatarId, actor.config.id, this.sceneId);
      actor.rig.root.position.set(actor.pos.x, actor.pos.y, actor.pos.z);
      actor.rig.root.rotation.y = actor.yaw;
      this.actorsGroup.add(actor.rig.root);
    }
  }

  private rebuildDataPulses(): void {
    while (this.pulsesGroup.children.length > 0) {
      const child = this.pulsesGroup.children[0];
      this.pulsesGroup.remove(child);
      disposeObject3D(child, false);
    }
    this.dataPulses = [];
    const color = SCENE_STYLE_META[this.sceneId].conduitColor;
    for (const desk of DESKS_3D) {
      const mat = new THREE.MeshBasicMaterial({ color });
      const mesh = new THREE.Mesh(this.pulseGeo, mat);
      mesh.visible = false;
      this.pulsesGroup.add(mesh);
      this.dataPulses.push({
        mesh,
        path: getConduitPathForDesk(desk.slot),
        progress: (desk.slot * 0.17) % 1,
        speed: 0.42,
        loop: true,
        slot: desk.slot,
      });
    }
  }

  private spawnBurstPulse(slot: DeskSlot, color: number): void {
    const mat = new THREE.MeshBasicMaterial({ color });
    const mesh = new THREE.Mesh(this.pulseGeo, mat);
    mesh.scale.setScalar(1.45);
    this.pulsesGroup.add(mesh);
    this.dataPulses.push({
      mesh,
      path: getConduitPathForDesk(slot),
      progress: 0,
      speed: 0.78,
      loop: false,
      slot,
    });
  }

  private handleResize(): void {
    if (!this.container || !this.renderer || !this.camera) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.applyViewOffset(w, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
  }

  private startLoop(): void {
    if (this.rafId !== null) return;
    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.lastTs) / 1000));
      this.lastTs = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private onVisibilityChange(): void {
    if (document.hidden) this.stopLoop();
    else {
      this.lastTs = performance.now();
      this.startLoop();
    }
  }

  private update(dt: number): void {
    this.elapsed += dt;

    // 1. Cinematic Camera Flight
    if (this.cameraFlight && this.camera && this.controls) {
      this.cameraFlight.elapsed += dt;
      const rawT = Math.min(1, this.cameraFlight.elapsed / this.cameraFlight.duration);
      // Smooth easeInOutCubic
      const t = rawT < 0.5 ? 4 * rawT * rawT * rawT : 1 - Math.pow(-2 * rawT + 2, 3) / 2;
      this.camera.position.lerpVectors(this.cameraFlight.startPos, this.cameraFlight.endPos, t);
      this.controls.target.lerpVectors(
        this.cameraFlight.startTarget,
        this.cameraFlight.endTarget,
        t
      );
      if (rawT >= 1) this.cameraFlight = null;
    }
    this.controls?.update();

    // 2. Ambient World Animations (Holographic Command Orb + Office Dog Tail + Ping-Pong!)
    if (this.world) {
      this.world.commandOrb.rotation.y += dt * 1.1;
      this.world.commandOrb.position.y = 0.88 + Math.sin(this.elapsed * 2.4) * 0.08;
      this.world.officeDogTail.rotation.x = Math.sin(this.elapsed * 7.5) * 0.42;
      if (this.world.ppBall) {
        const arc = Math.abs(Math.sin(this.elapsed * 3.8));
        this.world.ppBall.position.x = 6.0 + Math.sin(this.elapsed * 3.8 - Math.PI / 2) * 0.95;
        this.world.ppBall.position.y = 0.86 + arc * 0.24;
        this.world.ppBall.position.z = 5.2 + Math.cos(this.elapsed * 2.1) * 0.38;
      }
    }

    // 3. Actors Movement & Articulation
    const occupiedBySlot = new Map<DeskSlot, Actor3D>();
    for (const actor of this.actors.values()) {
      occupiedBySlot.set(actor.config.deskSlot, actor);

      if (
        actor.status === 'completed' &&
        actor.completedFlashUntil > 0 &&
        this.elapsed >= actor.completedFlashUntil
      ) {
        actor.status = 'idle';
        actor.completedFlashUntil = 0;
      }
      if (actor.speechText && this.elapsed >= actor.speechUntil) {
        actor.speechText = null;
      }

      const isMoving = actor.path.length > 0;
      if (isMoving) {
        const next = actor.path[0];
        const dx = next.x - actor.pos.x;
        const dz = next.z - actor.pos.z;
        const dist = Math.hypot(dx, dz);
        const speed = actor.status === 'idle' ? WALK_SPEED_MPS * 0.72 : WALK_SPEED_MPS;
        const step = speed * dt;

        if (dist > 0.02) {
          actor.targetYaw = Math.atan2(dx, dz);
        }

        if (dist <= step) {
          actor.pos.x = next.x;
          actor.pos.z = next.z;
          actor.walkCycle += dist * 5.2;
          actor.path.shift();
          if (actor.path.length === 0) {
            actor.isSeated = actor.pendingSeated;
            actor.hasCoffee = actor.pendingCoffee;
            actor.targetYaw = actor.pendingFacingYaw;
            if (actor.status === 'handoff') {
              actor.status = 'idle';
              actor.nextIdleMoveAt = this.elapsed + 12 + actor.phaseOffset * 2;
            }
          }
        } else {
          actor.pos.x += (dx / dist) * step;
          actor.pos.z += (dz / dist) * step;
          actor.walkCycle += step * 5.2;
        }
      } else if (actor.status === 'idle' && this.elapsed >= actor.nextIdleMoveAt) {
        // Only stroll if not currently working at desk 0 initial seat? Allow everyone idle (except seat 0 when selected) to stroll!
        const isInitialDesk0 = actor.config.deskSlot === 0 && actor.isSeated;
        if (!isInitialDesk0) {
          const free = LOUNGE_SPOTS_3D.filter((spot) => {
            if (Math.hypot(spot.pos.x - actor.pos.x, spot.pos.z - actor.pos.z) < 1.2) return false;
            for (const other of this.actors.values()) {
              if (other.config.id === actor.config.id) continue;
              if (Math.hypot(spot.pos.x - other.pos.x, spot.pos.z - other.pos.z) < 1.2) return false;
            }
            return true;
          });
          if (free.length > 0) {
            const pick = free[Math.floor((this.elapsed * 5 + actor.phaseOffset) % free.length)];
            actor.isSeated = false;
            actor.hasCoffee = false;
            actor.pendingSeated = Boolean(pick.seated);
            actor.pendingCoffee = pick.activity === 'coffee';
            actor.pendingFacingYaw = pick.facingYaw;
            actor.path = findPath3D(actor.pos, pick.pos);
          }
        }
        actor.nextIdleMoveAt = this.elapsed + 12 + ((actor.phaseOffset * 3.3) % 9);
      }

      // Smooth shortest-angle yaw interpolation
      let diff = actor.targetYaw - actor.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      actor.yaw += diff * Math.min(1, dt * 10);

      actor.rig.root.position.set(actor.pos.x, actor.pos.y, actor.pos.z);
      actor.rig.root.rotation.y = actor.yaw;

      updateCharacter3DPose(actor.rig, {
        elapsed: this.elapsed,
        phaseOffset: actor.phaseOffset,
        walkCycle: actor.walkCycle,
        isMoving,
        isSeated: actor.isSeated,
        status: actor.status,
        hasCoffee: actor.hasCoffee,
        isSelected: actor.config.id === this.selectedAgentId,
        isHovered: actor.config.id === this.hoveredAgentId,
      });
    }

    // 4. Glowing Floor Data Pulses + Desk Lamps
    const remainingPulses: DataPulse[] = [];
    for (const p of this.dataPulses) {
      const occ = occupiedBySlot.get(p.slot);
      const isDeskWorking = Boolean(occ && occ.status === 'working');
      if (p.loop) {
        p.mesh.visible = isDeskWorking;
        if (isDeskWorking) {
          p.progress = (p.progress + dt * p.speed) % 1;
          const pt = samplePolyline(p.path, p.progress);
          p.mesh.position.set(pt.x, pt.y + 0.05, pt.z);
        }
        remainingPulses.push(p);
      } else {
        p.progress += dt * p.speed;
        if (p.progress >= 1) {
          this.pulsesGroup.remove(p.mesh);
          (p.mesh.material as THREE.Material).dispose();
        } else {
          const pt = samplePolyline(p.path, p.progress);
          p.mesh.position.set(pt.x, pt.y + 0.08, pt.z);
          remainingPulses.push(p);
        }
      }
    }
    this.dataPulses = remainingPulses;

    if (this.world) {
      for (const desk of DESKS_3D) {
        const occ = occupiedBySlot.get(desk.slot);
        const lamp = this.world.deskLamps.get(desk.slot);
        const segs = this.world.conduitLines.get(desk.slot) ?? [];
        const active = occ?.status === 'working';
        const waiting = occ?.status === 'waiting_approval';

        if (lamp) {
          if (active) {
            lamp.color.setHex(0x38bdf8);
            lamp.intensity = 1.6 + Math.sin(this.elapsed * 5) * 0.4;
          } else if (waiting) {
            lamp.color.setHex(0xfbbf24);
            lamp.intensity = 1.8 + Math.sin(this.elapsed * 6) * 0.5;
          } else {
            lamp.intensity = 0;
          }
        }
        for (const seg of segs) {
          const m = seg.material as THREE.MeshStandardMaterial;
          m.emissiveIntensity = active ? 1.8 : waiting ? 1.4 : 0.4;
        }
      }

      // Throttled ~8 FPS updates for live KPI screen, retro Lounge TV, and desk code monitors
      if (this.elapsed - this.lastTexUpdate >= 0.13) {
        this.lastTexUpdate = this.elapsed;
        const kpiAgents = Array.from(this.actors.values())
          .sort((a, b) => a.config.order - b.config.order)
          .map((a) => ({
            name: a.config.name,
            role: a.config.role,
            status: a.status,
          }));
        paintLiveKpiCanvas(
          this.world.kpiScreen,
          this.missionTitle,
          kpiAgents,
          this.elapsed,
          this.theme === 'light'
        );
        paintLoungeTvCanvas(this.world.loungeTv, this.elapsed);
        for (const [slot, mon] of this.world.deskMonitors.entries()) {
          const occ = occupiedBySlot.get(slot);
          paintMonitorCanvas(mon, occ ? occ.status : 'idle', this.elapsed);
        }
      }
    }
  }

  private render(): void {
    if (!this.renderer || !this.camera || !this.container) return;
    // Selective bloom only for Penthouse neon conduits; Studio & Maqueta use crisp native MSAA without whitewash haze
    if (this.composer && this.sceneId === 'tower') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    // Project 3D positions to crisp 2D screen coordinates for floating HTML nameplates & empty desk `+` pins
    if (this.callbacks.onHudFrame) {
      const w = this.container.clientWidth;
      const h = this.container.clientHeight;
      const v = new THREE.Vector3();

      const occupiedSlots = new Set<DeskSlot>();
      const agentHuds: HudAgentProjection[] = [];
      for (const actor of this.actors.values()) {
        occupiedSlots.add(actor.config.deskSlot);
        v.set(actor.pos.x, actor.isSeated ? 1.72 : 1.98, actor.pos.z);
        v.project(this.camera);
        const visible = v.z < 1 && v.x >= -1.1 && v.x <= 1.1 && v.y >= -1.1 && v.y <= 1.1;
        agentHuds.push({
          id: actor.config.id,
          name: actor.config.name,
          role: actor.config.role,
          status: actor.status,
          speech: actor.speechText,
          selected: actor.config.id === this.selectedAgentId,
          screenX: (v.x * 0.5 + 0.5) * w,
          screenY: (-v.y * 0.5 + 0.5) * h,
          visible,
        });
      }

      const camDist = this.camera.position.distanceTo(this.controls?.target ?? this.scene.position);
      const showEmptyPins = camDist >= 6.5;
      const emptyHuds: HudEmptyDeskProjection[] = [];
      for (const desk of DESKS_3D) {
        if (occupiedSlots.has(desk.slot)) continue;
        v.set(desk.seatPos.x, 1.05, desk.seatPos.z);
        v.project(this.camera);
        const visible =
          showEmptyPins && v.z < 1 && v.x >= -1.05 && v.x <= 1.05 && v.y >= -1.05 && v.y <= 1.05;
        emptyHuds.push({
          slot: desk.slot,
          screenX: (v.x * 0.5 + 0.5) * w,
          screenY: (-v.y * 0.5 + 0.5) * h,
          visible,
        });
      }

      this.callbacks.onHudFrame(agentHuds, emptyHuds);
    }
  }

  private raycastHit(clientX: number, clientY: number): { hitType: string; agentId?: string; deskSlot?: DeskSlot } | null {
    if (!this.renderer || !this.camera) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hits = this.raycaster.intersectObjects(
      [this.actorsGroup, ...(this.world ? [this.world.root] : [])],
      true
    );
    for (const h of hits) {
      const ud = h.object.userData;
      if (ud?.hitType === 'agent' || ud?.hitType === 'desk') {
        return ud as { hitType: string; agentId?: string; deskSlot?: DeskSlot };
      }
    }
    return null;
  }

  private onPointerMove(e: PointerEvent): void {
    const hit = this.raycastHit(e.clientX, e.clientY);
    this.hoveredAgentId = hit?.hitType === 'agent' ? (hit.agentId ?? null) : null;
    if (this.renderer) {
      this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
    }
  }

  private onPointerDown(e: PointerEvent): void {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  }

  private onPointerUp(e: PointerEvent): void {
    // Distinguish click from orbit drag (< 6px pointer travel)
    if (Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y) > 6) {
      return;
    }
    const hit = this.raycastHit(e.clientX, e.clientY);
    if (!hit) return;
    if (hit.hitType === 'agent' && hit.agentId) {
      this.flyToAgent(hit.agentId);
      this.callbacks.onSelectAgent?.(hit.agentId);
    } else if (hit.hitType === 'desk' && hit.deskSlot !== undefined) {
      const occ = Array.from(this.actors.values()).find((a) => a.config.deskSlot === hit.deskSlot);
      if (occ) {
        this.flyToAgent(occ.config.id);
        this.callbacks.onSelectAgent?.(occ.config.id);
      } else {
        this.callbacks.onSelectEmptyDesk?.(hit.deskSlot);
      }
    }
  }
}

function samplePolyline(pts: Vec3[], t: number): Vec3 {
  if (pts.length === 0) return { x: 0, y: 0, z: 0 };
  if (pts.length === 1) return pts[0];
  let total = 0;
  const segLens: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].z - pts[i].z);
    segLens.push(l);
    total += l;
  }
  if (total <= 0) return pts[0];
  let target = t * total;
  for (let i = 0; i < segLens.length; i++) {
    if (target <= segLens[i] || i === segLens.length - 1) {
      const frac = segLens[i] > 0 ? target / segLens[i] : 0;
      return {
        x: pts[i].x + (pts[i + 1].x - pts[i].x) * frac,
        y: pts[i].y + (pts[i + 1].y - pts[i].y) * frac,
        z: pts[i].z + (pts[i + 1].z - pts[i].z) * frac,
      };
    }
    target -= segLens[i];
  }
  return pts[pts.length - 1];
}

function disposeObject3D(obj: THREE.Object3D, disposeGeometry = true): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (disposeGeometry && mesh.geometry) {
      mesh.geometry.dispose();
    }
    const mat = mesh.material;
    if (!mat) return;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial;
      std.map?.dispose();
      std.emissiveMap?.dispose();
      m.dispose();
    }
  });
}
