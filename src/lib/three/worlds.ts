import * as THREE from 'three';
import type { DeskSlot, SceneId, ThemeMode } from '@/lib/types';
import {
  COMMAND_HUB_POS,
  DEPARTMENT_LABELS,
  DESKS_3D,
  SCENE_STYLE_META,
  getConduitPathForDesk,
} from '@/lib/three/layout';
import {
  createCityWindowTexture,
  createDiplomaTexture,
  createFacadeSignTexture,
  createFloorStencilTexture,
  createFloorTexture,
  createLiveKpiCanvas,
  createMonitorLiveCanvas,
  type LiveKpiCanvas,
} from '@/lib/three/textures';

export interface BuiltWorld3D {
  root: THREE.Group;
  kpiScreen: LiveKpiCanvas;
  loungeTv: LiveKpiCanvas;
  deskMonitors: Map<DeskSlot, LiveKpiCanvas>;
  deskLamps: Map<DeskSlot, THREE.PointLight>;
  commandOrb: THREE.Mesh;
  officeDogTail: THREE.Mesh;
  conduitLines: Map<DeskSlot, THREE.Mesh[]>;
  dispose: () => void;
}

/**
 * Builds one of the 3 distinct 3D office worlds:
 * - `tower`: Rooftop Skyscraper Penthouse + 3D City Skyline + Neon Data Conduits (MAGMA + Corsenta + IA no Seu Tempo)
 * - `studio`: Bright Scandinavian Tech Studio + Ping-Pong + Glass Rooms (Kien Tran + Xindelabs)
 * - `loft`: Tactile Toy-Brick / LEGO Executive Office + Diploma + Boss Corner (David Chavarin)
 */
export function buildOfficeWorld3D(sceneId: SceneId, theme: ThemeMode): BuiltWorld3D {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };

  const isTower = sceneId === 'tower';
  const isStudio = sceneId === 'studio';
  const isLoft = sceneId === 'loft';
  const styleMeta = SCENE_STYLE_META[sceneId];

  const stdMat = (
    color: number,
    roughness = 0.65,
    metalness = 0.08,
    extra: Partial<THREE.MeshStandardMaterialParameters> = {}
  ) => track(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }));

  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: isTower ? 0x38bdf8 : isStudio ? 0xbae6fd : 0xe0f2fe,
      transparent: true,
      opacity: isTower ? 0.19 : 0.24,
      roughness: 0.08,
      metalness: 0.1,
      transmission: 0.15,
    })
  );

  const frameMat = stdMat(isTower ? 0x1e293b : isStudio ? 0x475569 : 0x334155, 0.4, 0.55);

  // =========================================================================
  // 1. FLOOR SLAB & ARCHITECTURAL BASE
  // =========================================================================
  const floorTex = track(createFloorTexture(sceneId));
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: floorTex,
      roughness: isTower ? 0.45 : isStudio ? 0.62 : 0.55,
      metalness: isTower ? 0.12 : 0.04,
    })
  );
  const floorMesh = new THREE.Mesh(track(new THREE.BoxGeometry(22.4, 0.6, 16.4)), floorMat);
  floorMesh.position.set(0, -0.3, 0);
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  // Outer floor rim / facade parapet
  const slabTrimColor = isTower ? 0x111827 : isStudio ? 0xe2e8f0 : 0x94a3b8;
  const trimMat = stdMat(slabTrimColor, 0.5, 0.2);

  if (isTower) {
    // Tall Skyscraper Tower shaft beneath the Penthouse + Illuminated `PIXELOPS` Facade Sign!
    const towerShaft = new THREE.Mesh(
      track(new THREE.BoxGeometry(22.8, 28, 16.8)),
      stdMat(0x111827, 0.55, 0.25)
    );
    towerShaft.position.set(0, -14.6, 0);
    root.add(towerShaft);

    const signTex = track(createFacadeSignTexture('PIXELOPS'));
    const signMesh = new THREE.Mesh(
      track(new THREE.PlaneGeometry(7.6, 1.85)),
      track(
        new THREE.MeshStandardMaterial({
          map: signTex,
          emissive: 0x0a84ff,
          emissiveMap: signTex,
          emissiveIntensity: 0.65,
          roughness: 0.25,
        })
      )
    );
    signMesh.position.set(0.6, -1.25, 8.43);
    root.add(signMesh);

    // Full 3D Surrounding City Skyline + Park Trees (inspired by MAGMA & IA no Seu Tempo)
    const cityWinTex = track(createCityWindowTexture());
    const roofMat = stdMat(theme === 'dark' ? 0x111827 : 0x475569, 0.8, 0.15);
    const beaconMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 1.8,
      })
    );
    const cityBuildings: Array<[number, number, number, number, number]> = [
      [-26, -24, 9, 28, 9],
      [-14, -27, 10, 34, 8],
      [0, -29, 11, 38, 9],
      [15, -26, 9, 32, 9],
      [27, -22, 10, 29, 10],
      [-28, -9, 9, 24, 10],
      [-27, 7, 10, 26, 9],
      [-25, 22, 9, 20, 9],
      [26, -6, 9, 27, 10],
      [28, 10, 10, 23, 9],
      [22, 24, 9, 19, 8],
      [-10, 26, 8, 16, 8],
      [6, 27, 9, 18, 8],
    ];
    for (const [bx, bz, bw, bh, bd] of cityBuildings) {
      const sideMat = track(
        new THREE.MeshStandardMaterial({
          color: theme === 'dark' ? 0x1a263d : 0x64748b,
          map: cityWinTex,
          emissive: theme === 'dark' ? 0xf5d08a : 0x000000,
          emissiveMap: cityWinTex,
          emissiveIntensity: theme === 'dark' ? 0.34 : 0,
          roughness: 0.6,
        })
      );
      const b = new THREE.Mesh(track(new THREE.BoxGeometry(bw, bh, bd)), [
        sideMat,
        sideMat,
        roofMat,
        roofMat,
        sideMat,
        sideMat,
      ]);
      const topY = bh - 22;
      b.position.set(bx, bh / 2 - 22, bz);
      root.add(b);

      // Rooftop mechanical unit + red aviation beacon on taller skyscrapers
      const hvac = new THREE.Mesh(
        track(new THREE.BoxGeometry(bw * 0.42, 1.1, bd * 0.42)),
        roofMat
      );
      hvac.position.set(bx, topY + 0.55, bz);
      root.add(hvac);
      if (bh >= 28 && theme === 'dark') {
        const beacon = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 8, 8)), beaconMat);
        beacon.position.set(bx + bw * 0.25, topY + 1.3, bz);
        root.add(beacon);
      }
    }

    // Lush rooftop park trees visible behind glass
    for (let i = 0; i < 12; i++) {
      const tx = -16 + (i % 6) * 6.4;
      const tz = i < 6 ? -13.5 : -17;
      const crown = new THREE.Mesh(
        track(new THREE.DodecahedronGeometry(1.55 + (i % 3) * 0.25, 1)),
        stdMat(i % 2 === 0 ? 0x166534 : 0x15803d, 0.85)
      );
      crown.position.set(tx, -3.2 + (i % 2) * 0.6, tz);
      root.add(crown);
    }
  } else {
    // Clean architectural plinth base for Studio & Maqueta
    const plinth = new THREE.Mesh(track(new THREE.BoxGeometry(23.0, 0.8, 17.0)), trimMat);
    plinth.position.set(0, -0.7, 0);
    plinth.receiveShadow = true;
    root.add(plinth);
  }

  // =========================================================================
  // 2. BACK WALLS & DEPARTMENT GLASS PARTITIONS
  // =========================================================================
  const wallHeight = isTower ? 3.8 : isStudio ? 3.5 : 3.3;
  const wallColor = isTower ? 0x222f46 : isStudio ? 0xf8fafc : 0xe8e2d5;
  const wallMat = stdMat(wallColor, 0.72, 0.04);

  // Back North Wall (z = -8)
  const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(22.4, wallHeight, 0.35)), wallMat);
  backWall.position.set(0, wallHeight / 2, -8.02);
  backWall.receiveShadow = true;
  root.add(backWall);

  // Left West Wall (x = -11)
  const leftWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, wallHeight, 16.4)), wallMat);
  leftWall.position.set(-11.02, wallHeight / 2, 0);
  leftWall.receiveShadow = true;
  root.add(leftWall);

  // Sleek architectural LED cove trim along top of Penthouse back walls
  if (isTower) {
    const coveMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.9,
      })
    );
    const northCove = new THREE.Mesh(track(new THREE.BoxGeometry(22.1, 0.06, 0.06)), coveMat);
    northCove.position.set(0, wallHeight - 0.14, -7.82);
    root.add(northCove);
    const westCove = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 0.06, 16.1)), coveMat);
    westCove.position.set(-10.82, wallHeight - 0.14, 0);
    root.add(westCove);
  }

  // If Maqueta (LEGO/Toy-Brick style), add decorative brick studs along the top of both walls!
  if (isLoft) {
    const studGeo = track(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 10));
    const studMat = stdMat(0xcbd5e1, 0.45);
    for (let x = -10.5; x <= 10.5; x += 0.75) {
      const s = new THREE.Mesh(studGeo, studMat);
      s.position.set(x, wallHeight + 0.06, -8.02);
      root.add(s);
    }
    for (let z = -7.5; z <= 7.5; z += 0.75) {
      const s = new THREE.Mesh(studGeo, studMat);
      s.position.set(-11.02, wallHeight + 0.06, z);
      root.add(s);
    }
  }

  // Panoramic Skylight Windows on Back Wall with Architectural Mullion Frames (Studio & Penthouse)
  if (!isLoft) {
    const winPaneMat = track(
      new THREE.MeshStandardMaterial({
        color: isTower ? 0x1d4ed8 : 0xbae6fd,
        emissive: isTower ? 0x0284c7 : 0xe0f2fe,
        emissiveIntensity: isTower ? 0.32 : 0.45,
        roughness: 0.08,
        metalness: 0.2,
      })
    );
    for (const wx of [-7.2, 7.6]) {
      const wGroup = new THREE.Group();
      wGroup.position.set(wx, 2.15, -7.82);
      const pane = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 2.2, 0.06)), winPaneMat);
      wGroup.add(pane);
      // Outer architectural frame
      const fTop = new THREE.Mesh(track(new THREE.BoxGeometry(3.56, 0.1, 0.14)), frameMat);
      fTop.position.y = 1.12;
      const fBot = new THREE.Mesh(track(new THREE.BoxGeometry(3.56, 0.12, 0.18)), frameMat);
      fBot.position.y = -1.12;
      const fL = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 2.34, 0.14)), frameMat);
      fL.position.x = -1.73;
      const fR = new THREE.Mesh(track(new THREE.BoxGeometry(0.1, 2.34, 0.14)), frameMat);
      fR.position.x = 1.73;
      // Inner cross mullions
      const mV = new THREE.Mesh(track(new THREE.BoxGeometry(0.06, 2.2, 0.1)), frameMat);
      const mH = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.06, 0.1)), frameMat);
      mH.position.y = 0.25;
      wGroup.add(fTop, fBot, fL, fR, mV, mH);
      root.add(wGroup);
    }
  }

  // Executive Corner Office Glass Partition (x = -3.4, z = -8..-1.2 + front glass z = -1.2, x = -11..-4.6)
  const addGlassWall = (x: number, z: number, w: number, d: number, h = 2.8) => {
    const g = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), glassMat);
    g.position.set(x, h / 2, z);
    root.add(g);
    const topRail = new THREE.Mesh(
      track(new THREE.BoxGeometry(w + 0.04, 0.08, d + 0.04)),
      frameMat
    );
    topRail.position.set(x, h, z);
    root.add(topRail);
    const botRail = new THREE.Mesh(
      track(new THREE.BoxGeometry(w + 0.04, 0.1, d + 0.04)),
      frameMat
    );
    botRail.position.set(x, 0.05, z);
    root.add(botRail);
  };

  addGlassWall(-3.2, -5.6, 0.1, 4.8);
  addGlassWall(-7.6, -1.2, 6.8, 0.1);

  // Executive Office Rug, Boss Desk & Framed Diploma (David Chavarin / MAGMA)
  const execRug = new THREE.Mesh(
    track(new THREE.BoxGeometry(6.2, 0.03, 5.4)),
    stdMat(isTower ? 0x2a1f18 : isStudio ? 0xc7d2fe : 0x78350f, 0.9)
  );
  execRug.position.set(-7.1, 0.015, -4.6);
  execRug.receiveShadow = true;
  root.add(execRug);

  const bossDesk = new THREE.Mesh(
    track(new THREE.BoxGeometry(2.8, 0.82, 1.25)),
    stdMat(isTower ? 0x6b4428 : isStudio ? 0xf1f5f9 : 0x92400e, 0.45)
  );
  bossDesk.position.set(-7.1, 0.41, -4.8);
  bossDesk.castShadow = true;
  bossDesk.receiveShadow = true;
  root.add(bossDesk);

  // Executive Boss Chair, Ultrawide Screen & Warm Lamp
  const bossChairSeat = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.74, 0.12, 0.68)),
    stdMat(0x1e293b, 0.5)
  );
  bossChairSeat.position.set(-7.1, 0.52, -5.85);
  root.add(bossChairSeat);
  const bossChairBack = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.72, 0.96, 0.12)),
    stdMat(0x1e293b, 0.5)
  );
  bossChairBack.position.set(-7.1, 1.0, -6.15);
  bossChairBack.castShadow = true;
  root.add(bossChairBack);

  const bossMonitor = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.15, 0.56, 0.06)),
    stdMat(0x0f172a, 0.3, 0.5)
  );
  bossMonitor.position.set(-7.1, 1.18, -4.55);
  root.add(bossMonitor);

  const bossLamp = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.12, 0.22, 0.28, 12)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.9,
      })
    )
  );
  bossLamp.position.set(-6.0, 1.08, -4.65);
  root.add(bossLamp);

  // Executive Bookshelf along West wall
  const shelf = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.5, 2.1, 2.2)),
    stdMat(isTower ? 0x334155 : isStudio ? 0xe2e8f0 : 0x78350f, 0.6)
  );
  shelf.position.set(-10.55, 1.05, -4.4);
  shelf.castShadow = true;
  root.add(shelf);
  const bookColors = [0x3b82f6, 0xef4444, 0x10b981, 0xf59e0b, 0x8b5cf6];
  for (let row = 0; row < 3; row++) {
    for (let bi = 0; bi < 5; bi++) {
      const book = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.32, 0.26, 0.18)),
        stdMat(bookColors[(row + bi) % bookColors.length], 0.6)
      );
      book.position.set(-10.45, 0.52 + row * 0.58, -5.1 + bi * 0.36);
      root.add(book);
    }
  }

  // Framed DIPLOMA on executive back wall
  const dipTex = track(createDiplomaTexture());
  const diploma = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.6, 1.15)),
    track(new THREE.MeshStandardMaterial({ map: dipTex, roughness: 0.4 }))
  );
  diploma.position.set(-7.1, 2.2, -7.82);
  root.add(diploma);

  // =========================================================================
  // 3. CENTRAL HOLOGRAPHIC COMMAND HUB & NEON FLOOR CONDUITS (CORSENTA STYLE)
  // =========================================================================
  const hubBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.95, 1.1, 0.16, 28)),
    stdMat(0x1e293b, 0.35, 0.6)
  );
  hubBase.position.set(COMMAND_HUB_POS.x, 0.08, COMMAND_HUB_POS.z);
  hubBase.receiveShadow = true;
  root.add(hubBase);

  const hubRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.82, 0.045, 12, 32)),
    track(
      new THREE.MeshStandardMaterial({
        color: styleMeta.conduitColor,
        emissive: styleMeta.conduitColor,
        emissiveIntensity: 1.4,
      })
    )
  );
  hubRing.rotation.x = Math.PI / 2;
  hubRing.position.set(COMMAND_HUB_POS.x, 0.17, COMMAND_HUB_POS.z);
  root.add(hubRing);

  const commandOrb = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.36, 0)),
    track(
      new THREE.MeshStandardMaterial({
        color: styleMeta.conduitColor,
        emissive: styleMeta.conduitColor,
        emissiveIntensity: 1.2,
        roughness: 0.15,
        metalness: 0.3,
      })
    )
  );
  commandOrb.position.set(COMMAND_HUB_POS.x, 0.85, COMMAND_HUB_POS.z);
  root.add(commandOrb);

  // Glowing floor conduit segments linking Command Hub -> all 6 desks!
  const conduitLines = new Map<DeskSlot, THREE.Mesh[]>();
  for (const desk of DESKS_3D) {
    const pts = getConduitPathForDesk(desk.slot);
    const meshes: THREE.Mesh[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 0.05) continue;
      const seg = new THREE.Mesh(
        track(new THREE.BoxGeometry(len, 0.025, 0.075)),
        track(
          new THREE.MeshStandardMaterial({
            color: styleMeta.conduitColor,
            emissive: styleMeta.conduitColor,
            emissiveIntensity: 0.45,
            transparent: true,
            opacity: 0.72,
          })
        )
      );
      seg.position.set((a.x + b.x) / 2, 0.02, (a.z + b.z) / 2);
      seg.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      root.add(seg);
      meshes.push(seg);
    }
    conduitLines.set(desk.slot, meshes);
  }

  // Painted architectural floor department labels
  for (const dep of DEPARTMENT_LABELS) {
    const stTex = track(createFloorStencilTexture(dep.labelEs, dep.accent));
    const st = new THREE.Mesh(
      track(new THREE.PlaneGeometry(3.8, 0.72)),
      track(
        new THREE.MeshBasicMaterial({
          map: stTex,
          transparent: true,
          opacity: isStudio ? 0.55 : 0.78,
        })
      )
    );
    st.rotation.x = -Math.PI / 2;
    st.position.set(dep.pos.x, 0.022, dep.pos.z);
    root.add(st);
  }

  // =========================================================================
  // 4. GIANT LIVE KPI WALL SCREEN (BACK RIGHT WALL)
  // =========================================================================
  const kpiScreen = createLiveKpiCanvas();
  track(kpiScreen.texture);
  const kpiBezel = new THREE.Mesh(
    track(new THREE.BoxGeometry(5.8, 2.95, 0.16)),
    stdMat(0x0f172a, 0.3, 0.6)
  );
  kpiBezel.position.set(3.2, 2.05, -7.8);
  root.add(kpiBezel);

  const kpiMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(5.55, 2.7)),
    track(
      new THREE.MeshStandardMaterial({
        map: kpiScreen.texture,
        emissive: 0xffffff,
        emissiveMap: kpiScreen.texture,
        emissiveIntensity: 0.55,
        roughness: 0.2,
      })
    )
  );
  kpiMesh.position.set(3.2, 2.05, -7.71);
  root.add(kpiMesh);

  // =========================================================================
  // 5. SIX INTERACTIVE 3D WORKSTATIONS (DUAL MONITORS + SWIVEL CHAIRS + LAMPS)
  // =========================================================================
  const deskMonitors = new Map<DeskSlot, LiveKpiCanvas>();
  const deskLamps = new Map<DeskSlot, THREE.PointLight>();
  const deskTopMat = stdMat(
    isTower ? 0x9a6b47 : isStudio ? 0xf8fafc : 0xd99b52,
    0.5,
    0.05
  );
  const legMat = stdMat(0x1f2937, 0.4, 0.55);
  const chairMat = stdMat(isStudio ? 0x334155 : 0x1e293b, 0.65);

  for (const desk of DESKS_3D) {
    const group = new THREE.Group();
    group.position.set(desk.deskPos.x, 0, desk.deskPos.z);
    group.userData = { hitType: 'desk', deskSlot: desk.slot };

    // Oak/White Tabletop
    const top = new THREE.Mesh(track(new THREE.BoxGeometry(2.25, 0.1, 1.05)), deskTopMat);
    top.position.y = 0.78;
    top.castShadow = true;
    top.receiveShadow = true;
    group.add(top);

    // 4 Sleek Legs
    for (const [lx, lz] of [
      [-1.02, -0.44],
      [1.02, -0.44],
      [-1.02, 0.44],
      [1.02, 0.44],
    ]) {
      const leg = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.78, 0.08)), legMat);
      leg.position.set(lx, 0.39, lz);
      leg.castShadow = true;
      group.add(leg);
    }

    // Live Monitor Texture Canvas
    const monCanvas = createMonitorLiveCanvas();
    track(monCanvas.texture);
    deskMonitors.set(desk.slot, monCanvas);

    const screenMat = track(
      new THREE.MeshStandardMaterial({
        map: monCanvas.texture,
        emissive: 0xffffff,
        emissiveMap: monCanvas.texture,
        emissiveIntensity: 0.7,
        roughness: 0.2,
      })
    );

    // Dual Monitors angled slightly toward the seated agent (+Z side)
    for (const [mx, rotY] of [
      [-0.48, 0.14],
      [0.48, -0.14],
    ]) {
      const stand = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.28, 0.08)), legMat);
      stand.position.set(mx, 0.94, -0.26);
      group.add(stand);

      const bezel = new THREE.Mesh(track(new THREE.BoxGeometry(0.86, 0.52, 0.05)), legMat);
      bezel.position.set(mx, 1.24, -0.24);
      bezel.rotation.y = rotY;
      bezel.castShadow = true;
      group.add(bezel);

      const scr = new THREE.Mesh(track(new THREE.PlaneGeometry(0.79, 0.45)), screenMat);
      scr.position.set(mx + Math.sin(rotY) * 0.03, 1.24, -0.21);
      scr.rotation.y = rotY;
      group.add(scr);
    }

    // Tactile Keyboard & Mouse
    const kb = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.68, 0.04, 0.24)),
      stdMat(isLoft ? 0xf8fafc : 0x334155, 0.5)
    );
    kb.position.set(0, 0.85, 0.16);
    group.add(kb);

    const mouse = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, 0.03, 0.16)), legMat);
    mouse.position.set(0.52, 0.845, 0.18);
    group.add(mouse);

    // Soft local status PointLight right over monitor (intensity boosted when working!)
    const lamp = new THREE.PointLight(0x38bdf8, 0, 3.8);
    lamp.position.set(0, 1.55, 0.15);
    group.add(lamp);
    deskLamps.set(desk.slot, lamp);

    // Ergonomic 3D Swivel Chair positioned at seatPos relative to desk
    const chair = new THREE.Group();
    chair.position.set(0, 0, desk.seatPos.z - desk.deskPos.z);

    const base = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.36, 0.08, 12)), legMat);
    base.position.y = 0.04;
    chair.add(base);

    const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 8)), legMat);
    stem.position.y = 0.25;
    chair.add(stem);

    const cushion = new THREE.Mesh(track(new THREE.BoxGeometry(0.64, 0.1, 0.62)), chairMat);
    cushion.position.y = 0.48;
    cushion.castShadow = true;
    chair.add(cushion);

    const backrest = new THREE.Mesh(track(new THREE.BoxGeometry(0.60, 0.72, 0.1)), chairMat);
    backrest.position.set(0, 0.84, 0.28);
    backrest.castShadow = true;
    chair.add(backrest);

    group.add(chair);

    group.traverse((obj) => {
      obj.userData = { hitType: 'desk', deskSlot: desk.slot };
    });

    root.add(group);
  }

  // =========================================================================
  // 6. LOUNGE, RETRO GAME TV, COFFEE BAR, PING-PONG & 3D OFFICE DOG "PIXEL"!
  // =========================================================================
  const loungeRug = new THREE.Mesh(
    track(new THREE.BoxGeometry(6.8, 0.03, 4.4)),
    stdMat(isTower ? 0x1e293b : isStudio ? 0xfde68a : 0xd6d3d1, 0.9)
  );
  loungeRug.position.set(-4.0, 0.015, 4.8);
  loungeRug.receiveShadow = true;
  root.add(loungeRug);

  // Plush Lounge Sofa facing the TV (-Z)
  const sofaMat = stdMat(isTower ? 0x3b82f6 : isStudio ? 0x10b981 : 0xea580c, 0.82);
  const sofaBase = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.45, 1.15)), sofaMat);
  sofaBase.position.set(-3.7, 0.24, 5.7);
  sofaBase.castShadow = true;
  sofaBase.receiveShadow = true;
  root.add(sofaBase);

  const sofaBack = new THREE.Mesh(track(new THREE.BoxGeometry(3.4, 0.55, 0.28)), sofaMat);
  sofaBack.position.set(-3.7, 0.68, 6.14);
  sofaBack.castShadow = true;
  root.add(sofaBack);

  // Low Coffee Table
  const coffeeTbl = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.7, 0.36, 0.85)),
    stdMat(0xb47d50, 0.5)
  );
  coffeeTbl.position.set(-3.7, 0.18, 4.35);
  coffeeTbl.castShadow = true;
  root.add(coffeeTbl);

  // Animated Retro-Game TV on media stand facing sofa!
  const tvStand = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 0.5, 0.55)), stdMat(0x1e293b, 0.5));
  tvStand.position.set(-3.7, 0.25, 2.85);
  root.add(tvStand);

  const loungeTv = createMonitorLiveCanvas();
  track(loungeTv.texture);
  const tvFrame = new THREE.Mesh(track(new THREE.BoxGeometry(2.1, 1.25, 0.1)), stdMat(0x0f172a, 0.3));
  tvFrame.position.set(-3.7, 1.18, 2.85);
  root.add(tvFrame);

  const tvScreen = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.94, 1.1)),
    track(
      new THREE.MeshStandardMaterial({
        map: loungeTv.texture,
        emissive: 0xffffff,
        emissiveMap: loungeTv.texture,
        emissiveIntensity: 0.7,
      })
    )
  );
  tvScreen.position.set(-3.7, 1.18, 2.91);
  root.add(tvScreen);

  // Espresso Coffee Counter on West Lounge wall (x = -9.6, z = 3.5)
  const coffeeCounter = new THREE.Mesh(
    track(new THREE.BoxGeometry(1.3, 0.96, 3.2)),
    stdMat(isStudio ? 0xf8fafc : 0x7c5234, 0.5)
  );
  coffeeCounter.position.set(-9.6, 0.48, 3.6);
  coffeeCounter.castShadow = true;
  root.add(coffeeCounter);

  const espressoMachine = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.65, 0.62, 0.72)),
    stdMat(0xdc2626, 0.3, 0.55)
  );
  espressoMachine.position.set(-9.5, 1.26, 3.4);
  espressoMachine.castShadow = true;
  root.add(espressoMachine);

  // Adorable 3D Office Dog "Pixel" curled on a round pet bed by the Lounge! (IA no Seu Tempo homage)
  const dogBed = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.55, 0.62, 0.14, 18)),
    stdMat(0xd97706, 0.85)
  );
  dogBed.position.set(-0.9, 0.07, 5.5);
  root.add(dogBed);

  const dogMat = stdMat(0xf5d0a9, 0.75);
  const dogBody = new THREE.Mesh(track(new THREE.SphereGeometry(0.32, 12, 10)), dogMat);
  dogBody.scale.set(1.2, 0.75, 0.95);
  dogBody.position.set(-0.9, 0.28, 5.5);
  dogBody.castShadow = true;
  root.add(dogBody);

  const dogHead = new THREE.Mesh(track(new THREE.SphereGeometry(0.2, 12, 10)), dogMat);
  dogHead.position.set(-0.62, 0.42, 5.42);
  root.add(dogHead);

  const officeDogTail = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.06, 0.3, 8)), dogMat);
  officeDogTail.position.set(-1.24, 0.38, 5.52);
  officeDogTail.rotation.z = 0.65;
  root.add(officeDogTail);

  // East Strategy Zone: Studio gets a 3D Ping-Pong table (Xindelabs homage!), Penthouse & Maqueta get Round Meeting Table + Whiteboard
  if (isStudio) {
    const ppTop = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.8, 0.08, 1.6)),
      stdMat(0x059669, 0.5)
    );
    ppTop.position.set(4.5, 0.78, 5.0);
    ppTop.castShadow = true;
    root.add(ppTop);

    const ppLine = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.74, 0.09, 0.04)),
      stdMat(0xffffff, 0.4)
    );
    ppLine.position.set(4.5, 0.785, 5.0);
    root.add(ppLine);

    const ppNet = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.04, 0.22, 1.66)),
      stdMat(0xf8fafc, 0.5)
    );
    ppNet.position.set(4.5, 0.92, 5.0);
    root.add(ppNet);

    for (const [lx, lz] of [
      [3.4, 4.4],
      [5.6, 4.4],
      [3.4, 5.6],
      [5.6, 5.6],
    ]) {
      const l = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.78, 0.08)), legMat);
      l.position.set(lx, 0.39, lz);
      root.add(l);
    }
    // Ping-pong paddles & white ball
    const paddleRed = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 12)),
      stdMat(0xef4444, 0.5)
    );
    paddleRed.position.set(3.55, 0.84, 5.15);
    const paddleBlue = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 12)),
      stdMat(0x2563eb, 0.5)
    );
    paddleBlue.position.set(5.45, 0.84, 4.85);
    const ppBall = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.055, 10, 10)),
      stdMat(0xffffff, 0.25)
    );
    ppBall.position.set(4.1, 0.88, 4.92);
    root.add(paddleRed, paddleBlue, ppBall);
  } else {
    // Round collaborative meeting table + 4 sleek conference chairs + laptop
    const mTbl = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.15, 1.15, 0.1, 24)),
      deskTopMat
    );
    mTbl.position.set(4.4, 0.78, 5.0);
    mTbl.castShadow = true;
    root.add(mTbl);
    const mPed = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.45, 0.76, 16)), legMat);
    mPed.position.set(4.4, 0.38, 5.0);
    root.add(mPed);

    const mLaptop = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.45, 0.04, 0.32)),
      stdMat(0x94a3b8, 0.3, 0.6)
    );
    mLaptop.position.set(4.25, 0.85, 4.95);
    mLaptop.rotation.y = 0.4;
    root.add(mLaptop);

    for (let ci = 0; ci < 4; ci++) {
      const ang = ci * (Math.PI / 2) + Math.PI / 4;
      const cx = 4.4 + Math.cos(ang) * 1.48;
      const cz = 5.0 + Math.sin(ang) * 1.48;
      const cGroup = new THREE.Group();
      cGroup.position.set(cx, 0, cz);
      cGroup.rotation.y = Math.PI / 2 - ang;
      const cSeat = new THREE.Mesh(track(new THREE.BoxGeometry(0.54, 0.08, 0.52)), chairMat);
      cSeat.position.y = 0.46;
      const cBack = new THREE.Mesh(track(new THREE.BoxGeometry(0.52, 0.52, 0.08)), chairMat);
      cBack.position.set(0, 0.72, 0.24);
      const cLeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.24, 0.45, 10)), legMat);
      cLeg.position.y = 0.22;
      cGroup.add(cSeat, cBack, cLeg);
      root.add(cGroup);
    }
  }

  // Potted Lush 3D Trees neatly placed in corners (avoiding foreground camera edge clipping)
  const potMat = stdMat(0xc28a5c, 0.75);
  const leafMat = stdMat(0x22c55e, 0.8);
  const trunkMat = stdMat(0x5c3a21, 0.9);
  for (const [px, pz] of [
    [-10.0, -7.0],
    [9.8, -7.0],
    [9.9, 2.8],
    [-9.8, 6.6],
  ]) {
    const pot = new THREE.Mesh(track(new THREE.CylinderGeometry(0.36, 0.26, 0.55, 12)), potMat);
    pot.position.set(px, 0.275, pz);
    pot.castShadow = true;
    root.add(pot);
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.08, 0.9, 8)), trunkMat);
    trunk.position.set(px, 0.95, pz);
    root.add(trunk);
    for (const [ox, oy, oz, r] of [
      [0, 1.55, 0, 0.52],
      [0.24, 1.38, 0.16, 0.36],
      [-0.22, 1.42, -0.15, 0.38],
    ]) {
      const foliage = new THREE.Mesh(track(new THREE.DodecahedronGeometry(r, 1)), leafMat);
      foliage.position.set(px + ox, oy, pz + oz);
      foliage.castShadow = true;
      root.add(foliage);
    }
  }

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return {
    root,
    kpiScreen,
    loungeTv,
    deskMonitors,
    deskLamps,
    commandOrb,
    officeDogTail,
    conduitLines,
    dispose,
  };
}
