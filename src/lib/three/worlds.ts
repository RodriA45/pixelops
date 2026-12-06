import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { DeskSlot, SceneId, ThemeMode } from '@/lib/types';
import {
  COMMAND_HUB_POS,
  DEPARTMENT_LABELS,
  DESKS_3D,
  SCENE_STYLE_META,
  getConduitPathForDesk,
} from '@/lib/three/layout';
import {
  createBrickWallSeamTexture,
  createCityWindowTexture,
  createDiplomaTexture,
  createFacadeSignTexture,
  createFloorStencilTexture,
  createFloorZoneTexture,
  createLiveKpiCanvas,
  createMonitorLiveCanvas,
  createWallBannerTexture,
  type LiveKpiCanvas,
} from '@/lib/three/textures';
import {
  addContactShadow,
  createBookshelf,
  createBrickWall,
  createCafeBistroTable,
  createCoffeeBar3D,
  createCurvedReceptionDesk,
  createGlassPartition,
  createGoldenRetrieverDog,
  createLushPlant,
  createPrimitiveCtx,
  createSectionalLoungeSofa,
  createServerRack,
  createWorkstation3D,
} from '@/lib/three/primitives';
import {
  buildLoftDeskExterior,
  buildStudioCampusExterior,
} from '@/lib/three/exteriors';

export interface BuiltWorld3D {
  root: THREE.Group;
  kpiScreen: LiveKpiCanvas;
  loungeTv: LiveKpiCanvas;
  deskMonitors: Map<DeskSlot, LiveKpiCanvas>;
  deskLamps: Map<DeskSlot, THREE.PointLight>;
  commandOrb: THREE.Mesh;
  officeDogTail: THREE.Mesh;
  conduitLines: Map<DeskSlot, THREE.Mesh[]>;
  ppBall: THREE.Mesh | null;
  dispose: () => void;
}

/**
 * Builds one of 3 genuinely distinct, rich multi-room 3D architectural dioramas:
 * - `tower` ("Penthouse"): Corsenta + MAGMA + IA no Seu Tempo rooftop skyscraper HQ,
 *   glowing neon slab perimeter & data conduits, warm interior room pools, server racks, city skyline.
 * - `studio` ("Estudio"): Kien Tran + Xindelabs bright multi-zone creative campus with
 *   cobalt-blue frosted glass room headers, cafe bistro plaza, rainbow bookcase, ping-pong turf.
 * - `loft` ("Maqueta"): David Chavarin LEGO Dunder Mifflin HQ with bright studded baseplate,
 *   studded brick walls & cubicles, open wooden doors, curved reception, DIPLOMA & brick keyboards.
 */
export function buildOfficeWorld3D(sceneId: SceneId, theme: ThemeMode): BuiltWorld3D {
  const root = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(obj: T): T => {
    disposables.push(obj);
    return obj;
  };
  const pCtx = createPrimitiveCtx(track);
  const { stdMat } = pCtx;

  const isTower = sceneId === 'tower';
  const isStudio = sceneId === 'studio';
  const isLoft = sceneId === 'loft';
  const styleMeta = SCENE_STYLE_META[sceneId];

  const glassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: isTower ? 0x38bdf8 : isStudio ? 0xcfe8ff : 0xe0f2fe,
      transparent: true,
      opacity: isTower ? 0.22 : 0.28,
      roughness: 0.08,
      metalness: 0.12,
      transmission: 0.12,
    })
  );
  const frameMat = stdMat(isTower ? 0x1e293b : isStudio ? 0x334155 : 0x27272a, 0.35, 0.55);

  // =========================================================================
  // 1. MULTI-ZONE FLOOR SLAB & ARCHITECTURAL PLINTH / SKYSCRAPER
  // =========================================================================
  const mainFloorTex = track(
    createFloorZoneTexture(
      isTower ? 'slate_grid' : isStudio ? 'oak_planks' : 'lego_baseplate',
      isTower ? 6 : 5,
      isTower ? 4.5 : 3.5
    )
  );
  const floorMat = track(
    new THREE.MeshStandardMaterial({
      map: mainFloorTex,
      roughness: isTower ? 0.38 : isStudio ? 0.52 : 0.38,
      metalness: isTower ? 0.16 : 0.04,
    })
  );
  const floorSlab = new THREE.Mesh(track(new THREE.BoxGeometry(24.0, 0.6, 17.0)), floorMat);
  floorSlab.position.set(0, -0.3, 0);
  floorSlab.receiveShadow = true;
  root.add(floorSlab);

  // Distinct zone inlays for rich architectural contrast!
  const walnutTex = track(createFloorZoneTexture('walnut_herringbone', 2.4, 2.2));
  const walnutMat = track(new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.42 }));

  if (isTower) {
    // Corsenta multi-zone inlays: Executive NW + SE Strategy Room in warm walnut
    const execFloor = new THREE.Mesh(track(new THREE.PlaneGeometry(8.2, 6.8)), walnutMat);
    execFloor.rotation.x = -Math.PI / 2;
    execFloor.position.set(-7.3, 0.008, -4.6);
    execFloor.receiveShadow = true;
    const stratFloor = new THREE.Mesh(track(new THREE.PlaneGeometry(7.2, 4.6)), walnutMat);
    stratFloor.rotation.x = -Math.PI / 2;
    stratFloor.position.set(5.4, 0.008, 5.2);
    stratFloor.receiveShadow = true;
    root.add(execFloor, stratFloor);

    // Signature Corsenta Glowing Neon Emerald/Cyan Perimeter Slab Trim!
    const neonMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x34d399,
        emissive: 0x34d399,
        emissiveIntensity: 1.55,
      })
    );
    for (const [nx, nz, nw, nd] of [
      [0, -8.52, 24.1, 0.09],
      [0, 8.52, 24.1, 0.09],
      [-12.02, 0, 0.09, 17.1],
      [12.02, 0, 0.09, 17.1],
    ]) {
      const bar = new THREE.Mesh(track(new THREE.BoxGeometry(nw, 0.08, nd)), neonMat);
      bar.position.set(nx, 0.02, nz);
      root.add(bar);
    }

    // Perimeter glass safety balustrade along open South & East Penthouse terrace edges
    const railGlass = createGlassPartition(pCtx, {
      x: 0,
      z: 8.42,
      w: 23.6,
      d: 0.06,
      h: 0.95,
      glassMat,
      frameMat,
    });
    const eastGlass = createGlassPartition(pCtx, {
      x: 11.92,
      z: 0,
      w: 0.06,
      d: 16.8,
      h: 0.95,
      glassMat,
      frameMat,
    });
    root.add(railGlass, eastGlass);

    // Skyscraper shaft + MAGMA/PixelOps Illuminated Front Facade Sign (clearly visible above bottom dock!)
    const shaftTex = track(createCityWindowTexture());
    shaftTex.repeat.set(3, 4);
    const towerShaft = new THREE.Mesh(
      track(new THREE.BoxGeometry(24.4, 30, 17.4)),
      stdMat(0x0f172a, 0.45, 0.35, { map: shaftTex })
    );
    towerShaft.position.set(0, -15.6, 0);
    root.add(towerShaft);

    const signTex = track(createFacadeSignTexture('PIXELOPS'));
    const facadeSign = new THREE.Mesh(
      track(new THREE.PlaneGeometry(7.2, 1.7)),
      track(
        new THREE.MeshStandardMaterial({
          map: signTex,
          emissive: 0x0a84ff,
          emissiveMap: signTex,
          emissiveIntensity: 0.72,
          roughness: 0.25,
        })
      )
    );
    facadeSign.position.set(2.2, -1.3, 8.73);
    root.add(facadeSign);

    // Dense 3D City Skyline + Park behind glass (IA no Seu Tempo)
    const cityWinTex = track(createCityWindowTexture());
    const roofMat = stdMat(theme === 'dark' ? 0x111827 : 0x475569, 0.8, 0.15);
    const beaconMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xef4444,
        emissive: 0xef4444,
        emissiveIntensity: 2.0,
      })
    );
    const cityBuildings: Array<[number, number, number, number, number]> = [
      [-28, -25, 10, 32, 10],
      [-15, -28, 10, 38, 9],
      [-6, -24, 9, 21, 9],
      [-1, -30, 12, 42, 10],
      [6, -25, 9, 23, 9],
      [14, -27, 10, 35, 9],
      [27, -23, 10, 31, 10],
      [-29, -9, 10, 26, 10],
      [-28, 8, 10, 28, 10],
      [-25, 24, 9, 22, 9],
      [28, -6, 10, 29, 10],
      [29, 11, 10, 24, 9],
      [22, 26, 9, 20, 8],
      [-12, 28, 9, 18, 9],
      [7, 29, 10, 19, 8],
    ];
    for (const [bx, bz, bw, bh, bd] of cityBuildings) {
      const sideMat = track(
        new THREE.MeshStandardMaterial({
          color: theme === 'dark' ? 0x18253d : 0x64748b,
          map: cityWinTex,
          emissive: theme === 'dark' ? 0xf5d08a : 0x000000,
          emissiveMap: cityWinTex,
          emissiveIntensity: theme === 'dark' ? 0.36 : 0,
          roughness: 0.55,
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
      const topY = bh - 24;
      b.position.set(bx, bh / 2 - 24, bz);
      root.add(b);

      const hvac = new THREE.Mesh(
        track(new RoundedBoxGeometry(bw * 0.44, 1.2, bd * 0.44, 2, 0.1)),
        roofMat
      );
      hvac.position.set(bx, topY + 0.6, bz);
      root.add(hvac);
      if (bh >= 30 && theme === 'dark') {
        const beacon = new THREE.Mesh(track(new THREE.SphereGeometry(0.24, 8, 8)), beaconMat);
        beacon.position.set(bx + bw * 0.25, topY + 1.4, bz);
        root.add(beacon);
      }
    }
  } else {
    // Clean architectural plinth base for Studio & Maqueta
    const plinthMat = stdMat(isStudio ? 0xe2e8f0 : 0xcbd5e1, 0.45, 0.08);
    const plinth = new THREE.Mesh(track(new RoundedBoxGeometry(24.7, 0.85, 17.7, 2, 0.08)), plinthMat);
    plinth.position.set(0, -0.72, 0);
    plinth.receiveShadow = true;
    root.add(plinth);

    if (isStudio) {
      // Kien Tran crisp porcelain white engineering pod floor + green turf recreation corner!
      const engTile = new THREE.Mesh(
        track(new THREE.PlaneGeometry(10.8, 10.6)),
        stdMat(0xf8fafc, 0.4)
      );
      engTile.rotation.x = -Math.PI / 2;
      engTile.position.set(4.6, 0.008, -2.9);
      engTile.receiveShadow = true;

      const turfTex = track(createFloorZoneTexture('turf_green', 2, 2));
      const turfPlane = new THREE.Mesh(
        track(new THREE.PlaneGeometry(8.0, 5.4)),
        track(new THREE.MeshStandardMaterial({ map: turfTex, roughness: 0.9 }))
      );
      turfPlane.rotation.x = -Math.PI / 2;
      turfPlane.position.set(6.0, 0.009, 5.2);
      turfPlane.receiveShadow = true;
      root.add(engTile, turfPlane);
      buildStudioCampusExterior(root, pCtx, theme);
    } else if (isLoft) {
      buildLoftDeskExterior(root, pCtx, theme);
    }
  }

  // =========================================================================
  // 2. OUTER CUTAWAY WALLS, INTERIOR ROOM PARTITIONS & HERO WALL BANNERS
  // =========================================================================
  const wallH = isTower ? 3.6 : isStudio ? 3.4 : 3.1;
  const wallTex = isLoft ? track(createBrickWallSeamTexture('#dfd9cf')) : null;
  const wallMat = isLoft
    ? stdMat(0xe5dfd5, 0.38, 0.04, { map: wallTex! })
    : stdMat(isTower ? 0x1b2436 : 0xe9eef4, 0.62, 0.05);
  const studMat = stdMat(0xd4dae3, 0.3, 0.05);

  if (isLoft) {
    // True LEGO Brick outer walls (tall North & West with studs + low cutaway South & East curb)
    root.add(createBrickWall(pCtx, { x: 0, z: -8.38, w: 24.0, h: wallH, d: 0.38, wallMat, studMat }));
    root.add(createBrickWall(pCtx, { x: -11.88, z: 0, w: 0.38, h: wallH, d: 17.0, wallMat, studMat }));
    // Low cutaway perimeter curbs on front South & East edges (David Chavarin iconic brick border!)
    root.add(createBrickWall(pCtx, { x: 0, z: 8.35, w: 24.0, h: 0.68, d: 0.36, wallMat, studMat }));
    root.add(createBrickWall(pCtx, { x: 11.85, z: 0, w: 0.36, h: 0.68, d: 17.0, wallMat, studMat }));

    // Interior Michael's Executive Office brick cutaway walls + transparent interior window + hinged wooden door!
    root.add(createBrickWall(pCtx, { x: -3.2, y: 0, z: -5.85, w: 0.34, h: 0.95, d: 4.8, wallMat, studMat }));
    root.add(createBrickWall(pCtx, { x: -3.2, y: 0.95, z: -7.65, w: 0.34, h: 1.2, d: 1.2, wallMat, studMat }));
    root.add(createBrickWall(pCtx, { x: -3.2, y: 0.95, z: -3.95, w: 0.34, h: 1.2, d: 1.0, wallMat, studMat }));
    root.add(createBrickWall(pCtx, { x: -3.2, y: 2.15, z: -5.85, w: 0.34, h: 0.4, d: 4.8, wallMat, studMat }));
    root.add(createBrickWall(pCtx, { x: -7.5, z: -1.2, w: 8.6, h: 1.15, d: 0.34, wallMat, studMat }));

    // Hinged door jamb + swung-open brown LEGO door leaf into Michael's Office
    const jambPost = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.36, 2.32, 0.14, 2, 0.02)),
      stdMat(0x52525b, 0.4)
    );
    jambPost.position.set(-3.2, 1.16, -3.45);
    root.add(jambPost);

    const doorHinge = new THREE.Group();
    doorHinge.position.set(-3.2, 0, -3.45);
    doorHinge.rotation.y = -0.72;
    const openDoor = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.1, 2.2, 1.26, 2, 0.02)),
      stdMat(0x78350f, 0.38)
    );
    openDoor.position.set(0, 1.1, 0.64);
    openDoor.castShadow = true;
    const knob = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 10)),
      stdMat(0xf59e0b, 0.25, 0.6)
    );
    knob.rotation.z = Math.PI / 2;
    knob.position.set(0, 1.02, 1.12);
    doorHinge.add(openDoor, knob);
    root.add(doorHinge);

    // Classic Black-Framed Transparent Window in Michael's Partition looking onto bullpen
    const innerWinGroup = new THREE.Group();
    innerWinGroup.position.set(-3.2, 1.55, -5.75);
    const innerWin = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 1.14, 2.52)), glassMat);
    const topF = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.08, 2.62)), frameMat);
    topF.position.y = 0.59;
    const botF = new THREE.Mesh(track(new THREE.BoxGeometry(0.36, 0.08, 2.62)), frameMat);
    botF.position.y = -0.59;
    const midMullion = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 1.16, 0.07)), frameMat);
    innerWinGroup.add(innerWin, topF, botF, midMullion);
    root.add(innerWinGroup);

    // Bold Black LEGO Wall Plaque (`PIXELOPS · AI AGENT HQ`) — Dunder Mifflin homage!
    const brickSignTex = track(
      createWallBannerTexture('PIXELOPS', 'AI AGENT HEADQUARTERS', 'brick_dunder')
    );
    const brickPlaque = new THREE.Mesh(
      track(new RoundedBoxGeometry(5.6, 1.65, 0.14, 2, 0.03)),
      stdMat(0x18181b, 0.35)
    );
    brickPlaque.position.set(-0.2, 2.05, -8.14);
    const brickFace = new THREE.Mesh(
      track(new THREE.PlaneGeometry(5.35, 1.48)),
      track(new THREE.MeshBasicMaterial({ map: brickSignTex }))
    );
    brickFace.position.set(-0.2, 2.05, -8.06);
    root.add(brickPlaque, brickFace);
  } else {
    // Penthouse & Studio sleek back walls
    const backWall = new THREE.Mesh(track(new THREE.BoxGeometry(24.0, wallH, 0.35)), wallMat);
    backWall.position.set(0, wallH / 2, -8.35);
    backWall.receiveShadow = true;
    const leftWall = new THREE.Mesh(track(new THREE.BoxGeometry(0.35, wallH, 17.0)), wallMat);
    leftWall.position.set(-11.85, wallH / 2, 0);
    leftWall.receiveShadow = true;
    root.add(backWall, leftWall);

    if (isTower) {
      // Penthouse Cyan/Emerald architectural ceiling cove LED strip + glowing back-wall Logo
      const coveMat = track(
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x38bdf8,
          emissiveIntensity: 1.15,
        })
      );
      const nCove = new THREE.Mesh(track(new THREE.BoxGeometry(23.6, 0.07, 0.07)), coveMat);
      nCove.position.set(0, wallH - 0.14, -8.14);
      const wCove = new THREE.Mesh(track(new THREE.BoxGeometry(0.07, 0.07, 16.6)), coveMat);
      wCove.position.set(-11.64, wallH - 0.14, 0);
      root.add(nCove, wCove);

      const wallLogoTex = track(
        createWallBannerTexture('PixelOps', 'AUTONOMOUS AI OPS · LIVE', 'corsenta_logo')
      );
      const wallLogo = new THREE.Mesh(
        track(new THREE.PlaneGeometry(4.2, 1.15)),
        track(
          new THREE.MeshStandardMaterial({
            map: wallLogoTex,
            emissive: 0xffffff,
            emissiveMap: wallLogoTex,
            emissiveIntensity: 0.6,
          })
        )
      );
      wallLogo.position.set(-1.1, 2.45, -8.14);
      root.add(wallLogo);
    } else {
      // Studio low white perimeter curb along front cutaway
      const sCurb = new THREE.Mesh(track(new THREE.BoxGeometry(24.0, 0.36, 0.25)), wallMat);
      sCurb.position.set(0, 0.18, 8.38);
      const eCurb = new THREE.Mesh(track(new THREE.BoxGeometry(0.25, 0.36, 17.0)), wallMat);
      eCurb.position.set(11.88, 0.18, 0);
      root.add(sCurb, eCurb);
    }

    // Back wall architectural windows with dark mullions
    const winPaneMat = track(
      new THREE.MeshStandardMaterial({
        color: isTower ? 0x1d4ed8 : 0xbae6fd,
        emissive: isTower ? 0x0284c7 : 0xe0f2fe,
        emissiveIntensity: isTower ? 0.35 : 0.45,
        roughness: 0.08,
      })
    );
    for (const wx of [-7.8, 9.2]) {
      const wg = new THREE.Group();
      wg.position.set(wx, 2.05, -8.14);
      const pane = new THREE.Mesh(track(new THREE.BoxGeometry(3.3, 2.1, 0.06)), winPaneMat);
      const topBar = new THREE.Mesh(track(new THREE.BoxGeometry(3.46, 0.1, 0.12)), frameMat);
      topBar.position.y = 1.08;
      const botBar = new THREE.Mesh(track(new THREE.BoxGeometry(3.46, 0.12, 0.16)), frameMat);
      botBar.position.y = -1.08;
      const vBar = new THREE.Mesh(track(new THREE.BoxGeometry(0.07, 2.1, 0.1)), frameMat);
      const hBar = new THREE.Mesh(track(new THREE.BoxGeometry(3.3, 0.07, 0.1)), frameMat);
      hBar.position.y = 0.2;
      wg.add(pane, topBar, botBar, vBar, hBar);
      root.add(wg);
    }

    // NW Executive Room Glass Partitions (open doorway z = -3.2..-1.2 for unobstructed exec_door walking!)
    root.add(
      createGlassPartition(pCtx, {
        x: -3.2,
        z: -5.8,
        w: 0.1,
        d: 4.9,
        h: 2.75,
        glassMat,
        frameMat,
      }),
      createGlassPartition(pCtx, {
        x: -7.5,
        z: -1.2,
        w: 8.6,
        d: 0.1,
        h: 2.75,
        glassMat,
        frameMat,
      })
    );

    if (isStudio) {
      // Kien Tran crisp header banners with solid 3D backing plates (clean from every 360° angle)
      const studioWallTex = track(
        createWallBannerTexture('INGENIERÍA & IA', '6 Estaciones Activas · Studio', 'studio_header')
      );
      const studioWallBack = new THREE.Mesh(
        track(new RoundedBoxGeometry(4.06, 1.14, 0.08, 2, 0.04)),
        stdMat(0xf8fafc, 0.35)
      );
      studioWallBack.position.set(-0.9, 2.35, -8.16);
      const studioWallSign = new THREE.Mesh(
        track(new THREE.PlaneGeometry(4.0, 1.1)),
        track(new THREE.MeshBasicMaterial({ map: studioWallTex, transparent: true }))
      );
      studioWallSign.position.set(-0.9, 2.35, -8.11);
      root.add(studioWallBack, studioWallSign);

      const execWallTex = track(
        createWallBannerTexture('DIRECCIÓN', 'Estrategia & Revisión', 'studio_header')
      );
      const execWallBack = new THREE.Mesh(
        track(new RoundedBoxGeometry(3.26, 0.96, 0.08, 2, 0.04)),
        stdMat(0xf8fafc, 0.35)
      );
      execWallBack.rotation.y = Math.PI / 2;
      execWallBack.position.set(-11.66, 2.55, -4.6);
      const execWallSign = new THREE.Mesh(
        track(new THREE.PlaneGeometry(3.2, 0.92)),
        track(new THREE.MeshBasicMaterial({ map: execWallTex, transparent: true }))
      );
      execWallSign.rotation.y = Math.PI / 2;
      execWallSign.position.set(-11.61, 2.55, -4.6);
      root.add(execWallBack, execWallSign);

      // Sleek half-glass engineering divider (no overhead sign blocking middle desk!)
      root.add(
        createGlassPartition(pCtx, {
          x: 2.1,
          z: 2.78,
          w: 6.2,
          d: 0.1,
          h: 1.18,
          glassMat,
          frameMat,
        })
      );
    }
  }

  // =========================================================================
  // 3. EXECUTIVE CORNER OFFICE PROPS (RUG, DESK, CHAIR, DIPLOMA, BOOKCASE)
  // =========================================================================
  const execRug = new THREE.Mesh(
    track(new RoundedBoxGeometry(6.4, 0.03, 5.2, 2, 0.01)),
    stdMat(isTower ? 0x261d17 : isStudio ? 0xdbeafe : 0x7f1d1d, 0.9)
  );
  execRug.position.set(-7.5, 0.016, -4.6);
  execRug.receiveShadow = true;
  root.add(execRug);

  const bossDeskG = new THREE.Group();
  bossDeskG.position.set(-7.5, 0, -4.8);
  addContactShadow(bossDeskG, pCtx, 3.2, 1.7, 0.58, 0.02);
  const bossTop = new THREE.Mesh(
    track(new RoundedBoxGeometry(2.8, 0.82, 1.25, 3, 0.04)),
    stdMat(isTower ? 0x6b4428 : isStudio ? 0xf1f5f9 : 0x78350f, isLoft ? 0.32 : 0.45)
  );
  bossTop.position.y = 0.41;
  bossTop.castShadow = true;
  const bossStand = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.04, 0.05, 0.24, 8)),
    frameMat
  );
  bossStand.position.set(0, 0.94, 0.24);
  const bossFoot = new THREE.Mesh(
    track(new RoundedBoxGeometry(0.28, 0.025, 0.2, 2, 0.006)),
    frameMat
  );
  bossFoot.position.set(0, 0.83, 0.24);
  const bossMon = new THREE.Mesh(
    track(new RoundedBoxGeometry(1.15, 0.56, 0.06, 2, 0.01)),
    stdMat(0x0f172a, 0.3, 0.5)
  );
  bossMon.position.set(0, 1.22, 0.24);
  const bossPad = new THREE.Mesh(
    track(new RoundedBoxGeometry(0.95, 0.016, 0.42, 2, 0.005)),
    stdMat(0x0f172a, 0.8)
  );
  bossPad.position.set(0, 0.83, -0.22);
  const bossKb = new THREE.Mesh(
    track(new RoundedBoxGeometry(0.56, 0.028, 0.18, 2, 0.006)),
    stdMat(0x334155, 0.45)
  );
  bossKb.position.set(-0.06, 0.848, -0.22);
  const bossLamp = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.16, 12, 10)),
    track(new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 1.1 }))
  );
  bossLamp.position.set(1.05, 0.98, 0.15);
  bossDeskG.add(bossTop, bossStand, bossFoot, bossMon, bossPad, bossKb, bossLamp);
  root.add(bossDeskG);

  // Executive Boss Chair (full 5-caster star base, stem, armrests & high back)
  const bossChair = new THREE.Group();
  bossChair.position.set(-7.5, 0, -5.9);
  addContactShadow(bossChair, pCtx, 0.95, 0.95, 0.55, 0.02);
  const bossChairLeather = stdMat(0x1e293b, 0.45, 0.08);
  const bossChairMetal = stdMat(0x475569, 0.35, 0.6);
  const bcCenter = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.08, 0.08, 10)), bossChairMetal);
  bcCenter.position.y = 0.07;
  bossChair.add(bcCenter);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const bArm = new THREE.Mesh(track(new THREE.BoxGeometry(0.34, 0.035, 0.045)), bossChairMetal);
    bArm.position.set(Math.cos(a) * 0.17, 0.06, Math.sin(a) * 0.17);
    bArm.rotation.y = -a;
    const bWheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10)), bossChairMetal);
    bWheel.rotation.z = Math.PI / 2;
    bWheel.position.set(Math.cos(a) * 0.32, 0.035, Math.sin(a) * 0.32);
    bossChair.add(bArm, bWheel);
  }
  const bcStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 8)), bossChairMetal);
  bcStem.position.y = 0.27;
  const bcSeat = new THREE.Mesh(
    track(new RoundedBoxGeometry(0.74, 0.12, 0.68, 3, 0.03)),
    bossChairLeather
  );
  bcSeat.position.y = 0.5;
  bcSeat.castShadow = true;
  const bcBack = new THREE.Mesh(
    track(new RoundedBoxGeometry(0.72, 0.98, 0.12, 3, 0.03)),
    bossChairLeather
  );
  bcBack.position.set(0, 0.99, -0.28);
  bcBack.castShadow = true;
  for (const ax of [-0.38, 0.38]) {
    const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.2, 0.05)), bossChairMetal);
    post.position.set(ax, 0.6, -0.02);
    const arm = new THREE.Mesh(track(new RoundedBoxGeometry(0.08, 0.04, 0.34, 2, 0.015)), bossChairLeather);
    arm.position.set(ax, 0.7, 0.0);
    bossChair.add(post, arm);
  }
  bossChair.add(bcStem, bcSeat, bcBack);
  root.add(bossChair);

  // Framed DIPLOMA on executive wall (North brick wall in Maqueta; West solid wall in Penthouse/Estudio)
  const dipTex = track(createDiplomaTexture());
  const dipFrame = new THREE.Mesh(
    track(new RoundedBoxGeometry(1.74, 1.26, 0.06, 2, 0.02)),
    stdMat(0x78350f, 0.45)
  );
  const diploma = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.62, 1.14)),
    track(new THREE.MeshStandardMaterial({ map: dipTex, roughness: 0.35 }))
  );
  if (isLoft) {
    dipFrame.position.set(-7.5, 2.15, -8.14);
    diploma.position.set(-7.5, 2.15, -8.105);
  } else {
    dipFrame.rotation.y = Math.PI / 2;
    dipFrame.position.set(-11.63, 2.05, -2.35);
    diploma.rotation.y = Math.PI / 2;
    diploma.position.set(-11.595, 2.05, -2.35);
  }
  root.add(dipFrame, diploma);

  // Executive Bookshelf against west wall
  const execShelf = createBookshelf(pCtx, {
    frameColor: isTower ? 0x334155 : isStudio ? 0xe2e8f0 : 0x78350f,
    rainbow: isStudio || isLoft,
    width: 2.3,
  });
  execShelf.rotation.y = Math.PI / 2;
  execShelf.position.set(-11.35, 0, -4.6);
  root.add(execShelf);

  // =========================================================================
  // 4. HOLOGRAPHIC COMMAND HUB & GLOWING CORSENTA FLOOR CONDUITS
  // =========================================================================
  const hubBase = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.95, 1.12, 0.16, 32)),
    stdMat(0x1e293b, 0.35, 0.6)
  );
  hubBase.position.set(COMMAND_HUB_POS.x, 0.08, COMMAND_HUB_POS.z);
  hubBase.receiveShadow = true;
  root.add(hubBase);

  const hubRing = new THREE.Mesh(
    track(new THREE.TorusGeometry(0.84, 0.05, 14, 36)),
    track(
      new THREE.MeshStandardMaterial({
        color: styleMeta.conduitColor,
        emissive: styleMeta.conduitColor,
        emissiveIntensity: isTower ? 1.8 : 1.0,
      })
    )
  );
  hubRing.rotation.x = Math.PI / 2;
  hubRing.position.set(COMMAND_HUB_POS.x, 0.17, COMMAND_HUB_POS.z);
  root.add(hubRing);

  const commandOrb = new THREE.Mesh(
    track(new THREE.OctahedronGeometry(0.38, 0)),
    track(
      new THREE.MeshStandardMaterial({
        color: styleMeta.conduitColor,
        emissive: styleMeta.conduitColor,
        emissiveIntensity: isTower ? 1.65 : 0.9,
        roughness: 0.12,
        metalness: 0.35,
      })
    )
  );
  commandOrb.position.set(COMMAND_HUB_POS.x, 0.88, COMMAND_HUB_POS.z);
  root.add(commandOrb);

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
        track(new THREE.BoxGeometry(len, 0.025, 0.085)),
        track(
          new THREE.MeshStandardMaterial({
            color: styleMeta.conduitColor,
            emissive: styleMeta.conduitColor,
            emissiveIntensity: isTower ? 0.85 : 0.4,
            transparent: true,
            opacity: isTower ? 0.88 : 0.65,
          })
        )
      );
      seg.position.set((a.x + b.x) / 2, 0.02, (a.z + b.z) / 2);
      seg.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x);
      root.add(seg);
      meshes.push(seg);
    }

    // Glowing Corsenta circular halo ring directly under each workstation chair!
    if (isTower) {
      const nodeRing = new THREE.Mesh(
        track(new THREE.RingGeometry(0.58, 0.66, 28)),
        track(
          new THREE.MeshBasicMaterial({
            color: styleMeta.conduitColor,
            transparent: true,
            opacity: 0.42,
            side: THREE.DoubleSide,
          })
        )
      );
      nodeRing.rotation.x = -Math.PI / 2;
      nodeRing.position.set(desk.seatPos.x, 0.018, desk.seatPos.z);
      root.add(nodeRing);
    }

    conduitLines.set(desk.slot, meshes);
  }

  for (const dep of DEPARTMENT_LABELS) {
    const stTex = track(createFloorStencilTexture(dep.labelEs, dep.accent));
    const st = new THREE.Mesh(
      track(new THREE.PlaneGeometry(3.9, 0.72)),
      track(
        new THREE.MeshBasicMaterial({
          map: stTex,
          transparent: true,
          opacity: isStudio ? 0.62 : 0.84,
        })
      )
    );
    st.rotation.x = -Math.PI / 2;
    st.position.set(dep.pos.x, 0.024, dep.pos.z);
    root.add(st);
  }

  // =========================================================================
  // 5. GIANT LIVE KPI WALL SCREEN + SERVER RACKS (SALA DE DATOS)
  // =========================================================================
  const kpiScreen = createLiveKpiCanvas();
  track(kpiScreen.texture);
  const kpiBezel = new THREE.Mesh(
    track(new RoundedBoxGeometry(5.6, 2.8, 0.16, 2, 0.03)),
    stdMat(0x0f172a, 0.3, 0.6)
  );
  kpiBezel.position.set(4.5, 1.98, -8.12);
  root.add(kpiBezel);

  const kpiMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(5.36, 2.56)),
    track(
      new THREE.MeshStandardMaterial({
        map: kpiScreen.texture,
        emissive: 0xffffff,
        emissiveMap: kpiScreen.texture,
        emissiveIntensity: 0.6,
        roughness: 0.2,
      })
    )
  );
  kpiMesh.position.set(4.5, 1.98, -8.02);
  root.add(kpiMesh);

  // Server Racks flanking East Engineering Wall (tower & studio)
  if (!isLoft) {
    const rack1 = createServerRack(pCtx, 0x38bdf8);
    rack1.rotation.y = -Math.PI / 2;
    rack1.position.set(11.15, 0, -5.8);
    const rack2 = createServerRack(pCtx, 0x34d399);
    rack2.rotation.y = -Math.PI / 2;
    rack2.position.set(11.15, 0, -4.5);
    root.add(rack1, rack2);
  }

  // =========================================================================
  // 6. SIX HIGH-DETAIL 3D WORKSTATIONS (STYLE-MATCHED TO EACH WORLD)
  // =========================================================================
  const deskMonitors = new Map<DeskSlot, LiveKpiCanvas>();
  const deskLamps = new Map<DeskSlot, THREE.PointLight>();

  for (const desk of DESKS_3D) {
    const monCanvas = createMonitorLiveCanvas();
    track(monCanvas.texture);
    deskMonitors.set(desk.slot, monCanvas);

    const screenMat = track(
      new THREE.MeshStandardMaterial({
        map: monCanvas.texture,
        emissive: 0xffffff,
        emissiveMap: monCanvas.texture,
        emissiveIntensity: 0.72,
        roughness: 0.2,
      })
    );

    const { group, lamp } = createWorkstation3D(pCtx, desk, {
      mode: sceneId,
      screenMat,
      accentHex: styleMeta.conduitColor,
    });
    deskLamps.set(desk.slot, lamp);
    root.add(group);
  }

  // =========================================================================
  // 7. ZONE-SPECIFIC PLAZA, LOUNGE, RECEPTION, PING-PONG & 3D GOLDEN DOG
  // =========================================================================
  // Lounge Rug + Sectional Sofa + Coffee Table + Animated TV
  const loungeRug = new THREE.Mesh(
    track(new RoundedBoxGeometry(6.6, 0.03, 4.4, 2, 0.01)),
    stdMat(isTower ? 0x1e293b : isStudio ? 0xfef3c7 : 0xd6d3d1, 0.9)
  );
  loungeRug.position.set(-4.0, 0.016, 4.9);
  loungeRug.receiveShadow = true;
  root.add(loungeRug);

  const sofa = createSectionalLoungeSofa(
    pCtx,
    isTower ? 0x3b82f6 : isStudio ? 0x10b981 : 0xea580c,
    isTower ? 0x93c5fd : isStudio ? 0xfbbf24 : 0xfef3c7
  );
  sofa.position.set(-3.7, 0, 5.75);
  root.add(sofa);

  const coffeeTbl = new THREE.Mesh(
    track(new RoundedBoxGeometry(1.75, 0.36, 0.85, 3, 0.04)),
    stdMat(isStudio ? 0xf8fafc : 0xb47d50, 0.45)
  );
  coffeeTbl.position.set(-3.7, 0.18, 4.35);
  coffeeTbl.castShadow = true;
  root.add(coffeeTbl);

  // Retro-Game Lounge TV
  const tvStand = new THREE.Mesh(
    track(new RoundedBoxGeometry(2.25, 0.48, 0.56, 2, 0.03)),
    stdMat(0x1e293b, 0.45)
  );
  tvStand.position.set(-3.7, 0.24, 2.85);
  root.add(tvStand);

  const loungeTv = createMonitorLiveCanvas();
  track(loungeTv.texture);
  const tvFrame = new THREE.Mesh(
    track(new RoundedBoxGeometry(2.15, 1.28, 0.1, 2, 0.02)),
    stdMat(0x0f172a, 0.3)
  );
  tvFrame.position.set(-3.7, 1.18, 2.85);
  const tvScreen = new THREE.Mesh(
    track(new THREE.PlaneGeometry(1.96, 1.1)),
    track(
      new THREE.MeshStandardMaterial({
        map: loungeTv.texture,
        emissive: 0xffffff,
        emissiveMap: loungeTv.texture,
        emissiveIntensity: 0.72,
      })
    )
  );
  tvScreen.position.set(-3.7, 1.18, 2.91);
  root.add(tvFrame, tvScreen);

  // Sculpted Espresso Bar on West Lounge wall (clear of corridor)
  const coffeeBar = createCoffeeBar3D(pCtx, sceneId);
  coffeeBar.position.set(-10.35, 0, 3.6);
  root.add(coffeeBar);

  // Adorable 3D Golden Retriever Office Dog on stitched pet bed!
  const { group: dogGroup, tail: officeDogTail } = createGoldenRetrieverDog(pCtx);
  dogGroup.position.set(-0.75, 0, 5.5);
  root.add(dogGroup);

  // Scene-specific signature areas:
  let ppBall: THREE.Mesh | null = null;
  if (isLoft) {
    // Iconic David Chavarin Curved Reception Desk in NW open lobby (clear of z=-1.2 wall & HUD!)
    const reception = createCurvedReceptionDesk(pCtx, 0x9c6b43, 0xd6b48c);
    reception.position.set(-7.1, 0, 1.55);
    reception.rotation.y = Math.PI * 0.18;
    root.add(reception);

    // East Strategy Table + 4 LEGO Swivel Chairs + Conference Centerpiece + Grey Brick Filing Cabinets
    const mTbl = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.25, 1.25, 0.1, 24)),
      stdMat(0xd4a36a, 0.35)
    );
    mTbl.position.set(4.8, 0.78, 5.2);
    mTbl.castShadow = true;
    const mPed = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.16, 0.48, 0.76, 14)),
      stdMat(0x52525b, 0.4)
    );
    mPed.position.set(4.8, 0.38, 5.2);
    const confHub = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.36, 0.06, 0.26, 2, 0.015)),
      stdMat(0x18181b, 0.35)
    );
    confHub.position.set(4.8, 0.85, 5.2);
    root.add(mTbl, mPed, confHub);

    for (let ci = 0; ci < 4; ci++) {
      const ang = ci * (Math.PI / 2) + Math.PI / 4;
      const cg = new THREE.Group();
      cg.position.set(4.8 + Math.cos(ang) * 1.55, 0, 5.2 + Math.sin(ang) * 1.55);
      cg.rotation.y = Math.PI / 2 - ang;
      const cSeat = new THREE.Mesh(
        track(new RoundedBoxGeometry(0.54, 0.09, 0.52, 2, 0.02)),
        stdMat(0x334155, 0.45)
      );
      cSeat.position.y = 0.46;
      const cBack = new THREE.Mesh(
        track(new RoundedBoxGeometry(0.52, 0.54, 0.09, 2, 0.02)),
        stdMat(0x334155, 0.45)
      );
      cBack.position.set(0, 0.73, 0.24);
      const cLeg = new THREE.Mesh(
        track(new THREE.CylinderGeometry(0.05, 0.24, 0.45, 10)),
        stdMat(0x52525b, 0.45)
      );
      cLeg.position.y = 0.22;
      cg.add(cSeat, cBack, cLeg);
      root.add(cg);
    }

    for (const fz of [-5.6, -4.4]) {
      const cab = new THREE.Group();
      cab.position.set(11.0, 0, fz);
      cab.rotation.y = -Math.PI / 2;
      const cabBody = new THREE.Mesh(
        track(new RoundedBoxGeometry(0.86, 1.55, 0.68, 2, 0.02)),
        stdMat(0x64748b, 0.35)
      );
      cabBody.position.y = 0.775;
      cabBody.castShadow = true;
      cab.add(cabBody);
      for (const dy of [0.32, 0.74, 1.16]) {
        const drawerFront = new THREE.Mesh(
          track(new RoundedBoxGeometry(0.74, 0.32, 0.05, 2, 0.01)),
          stdMat(0x94a3b8, 0.35)
        );
        drawerFront.position.set(0, dy, 0.35);
        cab.add(drawerFront);
      }
      root.add(cab);
    }
  } else if (isStudio) {
    // Kien Tran & Xindelabs: Rainbow Bookcase cleanly along West Lounge wall + Bistro Cafe Tables + Ping-Pong on Green Turf!
    const rainbowShelf = createBookshelf(pCtx, { frameColor: 0xf1f5f9, rainbow: true, width: 2.6 });
    rainbowShelf.rotation.y = Math.PI / 2;
    rainbowShelf.position.set(-11.35, 0, 0.45);
    root.add(rainbowShelf);

    const bistro1 = createCafeBistroTable(pCtx, [0xfbbf24, 0xfb7185, 0x38bdf8]);
    bistro1.position.set(1.4, 0, 6.2);
    root.add(bistro1);

    // Ping-Pong Table on green turf!
    const ppTop = new THREE.Mesh(
      track(new RoundedBoxGeometry(2.8, 0.08, 1.6, 2, 0.02)),
      stdMat(0x059669, 0.45)
    );
    ppTop.position.set(6.0, 0.78, 5.2);
    ppTop.castShadow = true;
    const ppLine = new THREE.Mesh(
      track(new THREE.BoxGeometry(2.72, 0.09, 0.04)),
      stdMat(0xffffff, 0.4)
    );
    ppLine.position.set(6.0, 0.785, 5.2);
    const ppNet = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.04, 0.22, 1.64)),
      stdMat(0xf8fafc, 0.45)
    );
    ppNet.position.set(6.0, 0.92, 5.2);
    root.add(ppTop, ppLine, ppNet);
    for (const [lx, lz] of [
      [4.9, 4.6],
      [7.1, 4.6],
      [4.9, 5.8],
      [7.1, 5.8],
    ]) {
      const l = new THREE.Mesh(track(new THREE.BoxGeometry(0.08, 0.78, 0.08)), frameMat);
      l.position.set(lx, 0.39, lz);
      root.add(l);
    }
    ppBall = new THREE.Mesh(track(new THREE.SphereGeometry(0.06, 10, 10)), stdMat(0xffffff, 0.2));
    ppBall.position.set(5.4, 0.94, 5.05);
    root.add(ppBall);
  } else {
    // Tower ("Penthouse"): Round Strategy Table + 4 Swivel Chairs + Glowing Ring Light + Cozy Lamp Pools!
    const mTbl = new THREE.Mesh(
      track(new THREE.CylinderGeometry(1.25, 1.25, 0.1, 28)),
      stdMat(0x6b4428, 0.42)
    );
    mTbl.position.set(5.4, 0.78, 5.2);
    mTbl.castShadow = true;
    const mPed = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.15, 0.48, 0.76, 16)),
      frameMat
    );
    mPed.position.set(5.4, 0.38, 5.2);
    root.add(mTbl, mPed);

    for (let ci = 0; ci < 4; ci++) {
      const ang = ci * (Math.PI / 2) + Math.PI / 4;
      const cg = new THREE.Group();
      cg.position.set(5.4 + Math.cos(ang) * 1.55, 0, 5.2 + Math.sin(ang) * 1.55);
      cg.rotation.y = Math.PI / 2 - ang;
      const cSeat = new THREE.Mesh(
        track(new RoundedBoxGeometry(0.54, 0.09, 0.52, 2, 0.025)),
        stdMat(0x1e293b, 0.55)
      );
      cSeat.position.y = 0.46;
      const cBack = new THREE.Mesh(
        track(new RoundedBoxGeometry(0.52, 0.54, 0.09, 2, 0.025)),
        stdMat(0x1e293b, 0.55)
      );
      cBack.position.set(0, 0.73, 0.24);
      const cLeg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.05, 0.24, 0.45, 10)), frameMat);
      cLeg.position.y = 0.22;
      cg.add(cSeat, cBack, cLeg);
      root.add(cg);
    }

    // Warm Corsenta Accent Pool Lights across Executive, Lounge & Content Studio!
    for (const [lx, lz, col, inten] of [
      [-7.5, -4.6, 0xfbbf24, 1.8],
      [-3.8, 4.8, 0x93c5fd, 1.4],
      [5.4, 5.2, 0x34d399, 1.5],
      [3.4, -2.0, 0xe2e8f0, 1.3],
    ]) {
      const pt = new THREE.PointLight(col, inten, 11);
      pt.position.set(lx, 3.4, lz);
      root.add(pt);
    }
  }

  // Lush Potted 3D Plants in corners
  const plantStyle = isLoft ? 'brick' : 'modern';
  for (const [px, pz, sc] of [
    [-11.0, -7.4, 1.0],
    [11.0, -7.4, 1.05],
    [10.9, 2.2, 0.95],
    [-10.9, 7.2, 1.0],
  ]) {
    const p = createLushPlant(pCtx, plantStyle, sc);
    p.position.set(px, 0, pz);
    root.add(p);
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
    ppBall,
    dispose,
  };
}
