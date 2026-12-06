import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { ThemeMode } from '@/lib/types';
import {
  createCampusGrassTexture,
  createCityWindowTexture,
  createCuttingMatTexture,
  createFloorZoneTexture,
} from '@/lib/three/textures';
import type { PrimitiveCtx } from '@/lib/three/primitives';

/**
 * 360-degree Scandinavian / Apple-Park Creative Tech Campus around `Estudio` (`studio`).
 * All giant/distant meshes disable `castShadow` so nothing shadows the studio interior.
 */
export function buildStudioCampusExterior(
  root: THREE.Group,
  pCtx: PrimitiveCtx,
  theme: ThemeMode
): void {
  const { track, stdMat } = pCtx;
  const isDark = theme === 'dark';

  // 1. Expansive Campus Meadow Lawn
  const grassTex = track(createCampusGrassTexture(isDark));
  const lawn = new THREE.Mesh(
    track(new THREE.PlaneGeometry(160, 160)),
    track(new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.92 }))
  );
  lawn.rotation.x = -Math.PI / 2;
  lawn.position.y = -1.21;
  lawn.receiveShadow = true;
  root.add(lawn);

  // 2. Travertine Stone Courtyard Apron + Walkways framing the studio plinth
  const stoneMat = stdMat(isDark ? 0x263143 : 0xe4e0d8, 0.72, 0.04);
  const courtyard = new THREE.Mesh(
    track(new RoundedBoxGeometry(30.6, 0.14, 23.0, 2, 0.04)),
    stoneMat
  );
  courtyard.position.set(0, -1.2, 0);
  courtyard.receiveShadow = true;
  root.add(courtyard);

  const westWalk = new THREE.Mesh(track(new THREE.BoxGeometry(9.6, 0.1, 3.4)), stoneMat);
  westWalk.position.set(-18.0, -1.19, 3.0);
  const southWalk = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 0.1, 8.0)), stoneMat);
  southWalk.position.set(3.8, -1.19, 13.0);
  const northWalk = new THREE.Mesh(track(new THREE.BoxGeometry(3.6, 0.1, 9.0)), stoneMat);
  northWalk.position.set(0, -1.19, -15.5);
  root.add(westWalk, southWalk, northWalk);

  // 3. Campus Ring Boulevard, Crosswalks & 4 Stylized EV Cars
  const roadMat = stdMat(isDark ? 0x161d29 : 0x2a3342, 0.85, 0.05);
  const stripeMat = stdMat(0xf8fafc, 0.5);

  const westRoad = new THREE.Mesh(track(new THREE.BoxGeometry(4.4, 0.08, 76)), roadMat);
  westRoad.position.set(-21.8, -1.18, 0);
  westRoad.receiveShadow = true;
  const southRoad = new THREE.Mesh(track(new THREE.BoxGeometry(84, 0.08, 4.4)), roadMat);
  southRoad.position.set(0, -1.18, 14.0);
  southRoad.receiveShadow = true;
  root.add(westRoad, southRoad);

  // Road dashes
  for (let d = -26; d <= 26; d += 3.2) {
    if (d < 10 || d > 16) {
      const dashW = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.09, 1.5)), stripeMat);
      dashW.position.set(-21.8, -1.175, d);
      root.add(dashW);
    }
    if (d < -24 || d > -19) {
      const dashS = new THREE.Mesh(track(new THREE.BoxGeometry(1.5, 0.09, 0.14)), stripeMat);
      dashS.position.set(d, -1.175, 14.0);
      root.add(dashS);
    }
  }
  // Crosswalks
  for (let ci = -2; ci <= 2; ci++) {
    const zStripe = new THREE.Mesh(track(new THREE.BoxGeometry(0.45, 0.09, 2.2)), stripeMat);
    zStripe.position.set(3.8 + ci * 0.72, -1.175, 14.0);
    const wStripe = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 0.09, 0.45)), stripeMat);
    wStripe.position.set(-21.8, -1.175, 3.0 + ci * 0.72);
    root.add(zStripe, wStripe);
  }

  // Stylized Compact EV Cars
  const addEvCar = (x: number, z: number, rotY: number, colorHex: number) => {
    const cg = new THREE.Group();
    cg.position.set(x, -1.14, z);
    cg.rotation.y = rotY;
    const body = new THREE.Mesh(
      track(new RoundedBoxGeometry(1.5, 0.62, 3.1, 3, 0.12)),
      stdMat(colorHex, 0.25, 0.3)
    );
    body.position.y = 0.46;
    const cabin = new THREE.Mesh(
      track(new RoundedBoxGeometry(1.3, 0.52, 1.65, 3, 0.12)),
      stdMat(0x0f172a, 0.15, 0.4)
    );
    cabin.position.set(0, 0.9, -0.1);
    const wheelMat = stdMat(0x111827, 0.8);
    const wheelGeo = track(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 12));
    for (const [wx, wz] of [
      [-0.72, -0.95],
      [0.72, -0.95],
      [-0.72, 0.95],
      [0.72, 0.95],
    ]) {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, 0.28, wz);
      cg.add(w);
    }
    const headMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        emissive: 0xfef08a,
        emissiveIntensity: isDark ? 1.8 : 0.4,
      })
    );
    for (const hx of [-0.46, 0.46]) {
      const hl = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.12, 0.08)), headMat);
      hl.position.set(hx, 0.48, 1.54);
      cg.add(hl);
    }
    cg.add(body, cabin);
    root.add(cg);
  };
  addEvCar(-22.6, -2.8, 0, 0xf8fafc);
  addEvCar(-21.0, 7.6, Math.PI, 0x38bdf8);
  addEvCar(9.5, 14.9, -Math.PI / 2, 0xfb7185);
  addEvCar(-8.2, 14.9, Math.PI / 2, 0x34d399);

  // 4. Tranquil Koi Reflecting Pond + Benches (top-left of overview!)
  const pondBorder = new THREE.Mesh(
    track(new THREE.CylinderGeometry(3.4, 3.6, 0.16, 28)),
    stoneMat
  );
  pondBorder.position.set(-21.8, -1.16, -14.2);
  const water = new THREE.Mesh(
    track(new THREE.CylinderGeometry(3.05, 3.05, 0.18, 28)),
    stdMat(isDark ? 0x0c4a6e : 0x38bdf8, 0.08, 0.35)
  );
  water.position.set(-21.8, -1.14, -14.2);
  root.add(pondBorder, water);
  for (const [sx, sz] of [
    [-22.4, -14.7],
    [-21.3, -14.0],
    [-20.6, -13.5],
  ]) {
    const step = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.36, 0.12, 10)), stoneMat);
    step.position.set(sx, -1.03, sz);
    root.add(step);
  }

  // Park benches & path light bollards
  const benchWood = stdMat(0xb45309, 0.65);
  for (const [bx, bz, ry] of [
    [-14.2, -10.2, 0.7],
    [14.2, 6.2, -Math.PI / 2],
  ]) {
    const bSeat = new THREE.Mesh(track(new RoundedBoxGeometry(1.7, 0.12, 0.55, 2, 0.02)), benchWood);
    bSeat.position.set(bx, -0.76, bz);
    bSeat.rotation.y = ry;
    root.add(bSeat);
  }

  const bollardBody = stdMat(0x334155, 0.45, 0.4);
  const bollardGlow = track(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde047,
      emissiveIntensity: isDark ? 1.8 : 0.2,
    })
  );
  for (const [lx, lz] of [
    [-14.8, 0],
    [-14.8, 6.5],
    [0, 11.2],
    [8.2, 11.2],
    [14.8, -5.0],
    [14.8, 2.0],
  ]) {
    const post = new THREE.Mesh(track(new THREE.CylinderGeometry(0.08, 0.09, 0.72, 10)), bollardBody);
    post.position.set(lx, -0.82, lz);
    const bulb = new THREE.Mesh(track(new THREE.CylinderGeometry(0.085, 0.085, 0.14, 10)), bollardGlow);
    bulb.position.set(lx, -0.44, lz);
    root.add(post, bulb);
  }

  // 5. Sakura Cherry Blossom & Emerald Park Grove around all 4 quadrants
  const trunkMat = stdMat(0x6b4423, 0.88);
  const addParkTree = (x: number, z: number, scale: number, sakura: boolean) => {
    const tg = new THREE.Group();
    tg.position.set(x, -1.18, z);
    tg.scale.setScalar(scale);
    const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.28, 1.8, 8)), trunkMat);
    trunk.position.y = 0.9;
    tg.add(trunk);

    const palette = sakura
      ? [0xf9a8d4, 0xfbcfe8, 0xf472b6]
      : [0x22c55e, 0x16a34a, 0x4ade80];
    const blobs: Array<[number, number, number, number]> = [
      [0, 2.35, 0, 1.15],
      [0.65, 2.0, 0.4, 0.78],
      [-0.65, 2.05, -0.35, 0.82],
      [0.2, 2.6, -0.55, 0.72],
    ];
    blobs.forEach(([ox, oy, oz, r], idx) => {
      const m = new THREE.Mesh(
        track(new THREE.DodecahedronGeometry(r, 1)),
        stdMat(palette[idx % palette.length], 0.82)
      );
      m.position.set(ox, oy, oz);
      tg.add(m);
    });
    root.add(tg);
  };

  const trees: Array<[number, number, number, boolean]> = [
    [-16.2, -12.2, 1.15, true],
    [-26.2, -16.8, 1.25, false],
    [-9.4, -12.6, 1.05, false],
    [4.4, -12.6, 1.1, true],
    [14.4, -11.2, 1.2, false],
    [18.8, -5.2, 1.15, true],
    [16.2, 2.4, 1.05, false],
    [15.4, 10.6, 1.1, true],
    [10.2, 17.8, 1.2, false],
    [-3.2, 17.6, 1.1, false],
    [-16.5, 11.4, 1.08, true],
    [-25.8, 11.2, 1.22, false],
    [-26.2, 2.5, 1.18, true],
    [-25.8, -7.2, 1.12, false],
  ];
  for (const [tx, tz, sc, sak] of trees) {
    addParkTree(tx, tz, sc, sak);
  }

  // 6. Low-Rise Sibling Timber & Glass Campus Pavilions in far background
  const pavWall = stdMat(isDark ? 0x1e293b : 0xf1f5f9, 0.65);
  const pavTimber = stdMat(0xb47d50, 0.55);
  const pavWinTex = track(createCityWindowTexture());
  const pavWin = track(
    new THREE.MeshStandardMaterial({
      color: isDark ? 0x38bdf8 : 0xbae6fd,
      map: pavWinTex,
      emissive: isDark ? 0xfde68a : 0x000000,
      emissiveMap: pavWinTex,
      emissiveIntensity: isDark ? 0.25 : 0,
      roughness: 0.25,
    })
  );
  const pavilions: Array<[number, number, number, number, number]> = [
    [-6.5, -21.5, 13.5, 5.2, 7.2],
    [12.5, -20.5, 11.5, 5.8, 7.0],
    [23.5, -3.5, 7.8, 5.4, 13.0],
  ];
  for (const [px, pz, pw, ph, pd] of pavilions) {
    const b = new THREE.Mesh(track(new RoundedBoxGeometry(pw, ph, pd, 2, 0.12)), [
      pavWin,
      pavWin,
      pavWall,
      pavWall,
      pavWin,
      pavWin,
    ]);
    b.position.set(px, ph / 2 - 1.2, pz);
    const fascia = new THREE.Mesh(
      track(new RoundedBoxGeometry(pw + 0.3, 0.45, pd + 0.3, 2, 0.05)),
      pavTimber
    );
    fascia.position.set(px, ph - 1.25, pz);
    root.add(b, fascia);
  }
}

/**
 * 360-degree Creator's Architect Workbench around `Maqueta` (`loft`).
 * Surrounds the LEGO baseplate with an architect cutting mat, giant oak/walnut desk,
 * scattered loose colorful 3D LEGO bricks, giant pencils, ceramic mug, lamp & books.
 */
export function buildLoftDeskExterior(
  root: THREE.Group,
  pCtx: PrimitiveCtx,
  theme: ThemeMode
): void {
  const { track, stdMat } = pCtx;
  const isDark = theme === 'dark';

  // 1. Giant Warm Wooden Workbench Surface
  const woodTex = track(
    createFloorZoneTexture(isDark ? 'walnut_herringbone' : 'oak_planks', 10, 8)
  );
  const woodDesk = new THREE.Mesh(
    track(new THREE.BoxGeometry(150, 0.4, 120)),
    track(new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.56 }))
  );
  woodDesk.position.set(0, -1.39, 0);
  woodDesk.receiveShadow = true;
  root.add(woodDesk);

  // 2. Gridded Self-Healing Architect Cutting Mat directly under the LEGO baseplate!
  const matTex = track(createCuttingMatTexture(isDark));
  const cuttingMat = new THREE.Mesh(
    track(new RoundedBoxGeometry(32.5, 0.06, 24.5, 2, 0.03)),
    [
      stdMat(isDark ? 0x0f292e : 0x134e4a, 0.7),
      stdMat(isDark ? 0x0f292e : 0x134e4a, 0.7),
      track(new THREE.MeshStandardMaterial({ map: matTex, roughness: 0.72 })),
      stdMat(isDark ? 0x0f292e : 0x134e4a, 0.7),
      stdMat(isDark ? 0x0f292e : 0x134e4a, 0.7),
      stdMat(isDark ? 0x0f292e : 0x134e4a, 0.7),
    ]
  );
  cuttingMat.position.set(0, -1.175, 0);
  cuttingMat.receiveShadow = true;
  root.add(cuttingMat);

  // 3. Playful Clusters of Loose Glossy 3D LEGO Bricks framing the Cutting Mat
  const unit = 0.85;
  const brickH = 0.72;
  const studGeo = track(new THREE.CylinderGeometry(0.24, 0.24, 0.14, 14));
  const addLooseLegoBrick = (
    x: number,
    yBase: number,
    z: number,
    rotY: number,
    sx: number,
    sz: number,
    colorHex: number
  ) => {
    const bg = new THREE.Group();
    bg.position.set(x, yBase, z);
    bg.rotation.y = rotY;
    const mat = stdMat(colorHex, 0.24, 0.06);
    const bw = sx * unit;
    const bd = sz * unit;
    const block = new THREE.Mesh(
      track(new RoundedBoxGeometry(bw, brickH, bd, 2, 0.04)),
      mat
    );
    block.position.y = brickH / 2;
    bg.add(block);
    for (let ix = 0; ix < sx; ix++) {
      for (let iz = 0; iz < sz; iz++) {
        const s = new THREE.Mesh(studGeo, mat);
        s.position.set(-bw / 2 + unit / 2 + ix * unit, brickH + 0.07, -bd / 2 + unit / 2 + iz * unit);
        bg.add(s);
      }
    }
    root.add(bg);
  };

  const matY = -1.145;
  addLooseLegoBrick(-14.3, matY, -9.8, 0.25, 2, 4, 0xef4444); // Red 2x4
  addLooseLegoBrick(-14.1, matY + brickH, -9.6, 0.55, 2, 2, 0xfacc15); // Yellow stacked 2x2
  addLooseLegoBrick(-15.5, matY, -6.8, -0.4, 2, 3, 0x2563eb); // Blue 2x3
  addLooseLegoBrick(-14.6, matY, 6.2, 0.42, 2, 4, 0x22c55e); // Green 2x4
  addLooseLegoBrick(-13.8, matY, 9.8, -0.35, 2, 2, 0xf97316); // Orange 2x2
  addLooseLegoBrick(-6.2, matY, -10.8, 0.15, 2, 4, 0xfacc15); // Yellow back margin
  addLooseLegoBrick(14.5, matY, -9.6, -0.3, 2, 3, 0x2563eb); // Blue NE
  addLooseLegoBrick(14.6, matY + brickH, -9.5, 0.2, 1, 2, 0xef4444); // Red top NE
  addLooseLegoBrick(15.2, matY, 6.8, 0.6, 2, 4, 0xef4444); // Red SE
  addLooseLegoBrick(13.8, matY, 9.6, -0.22, 2, 2, 0x22c55e); // Green SE
  addLooseLegoBrick(4.2, matY, 10.6, 0.12, 2, 3, 0xf97316); // Orange front

  // 4. Giant NW Creator's Ceramic Coffee Mug on Cork Coaster (-19.8, -13.0)
  const coaster = new THREE.Mesh(
    track(new THREE.CylinderGeometry(3.1, 3.15, 0.18, 24)),
    stdMat(0xb47d50, 0.85)
  );
  coaster.position.set(-19.8, -1.1, -13.0);
  const mugMat = stdMat(isDark ? 0x1e293b : 0xf8fafc, 0.26, 0.08);
  const mugBody = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.55, 2.35, 4.6, 28)),
    mugMat
  );
  mugBody.position.set(-19.8, 1.25, -13.0);
  const mugRim = new THREE.Mesh(
    track(new THREE.TorusGeometry(2.45, 0.14, 10, 28)),
    stdMat(0x0a84ff, 0.3)
  );
  mugRim.rotation.x = Math.PI / 2;
  mugRim.position.set(-19.8, 3.55, -13.0);
  const coffeeDisc = new THREE.Mesh(
    track(new THREE.CylinderGeometry(2.34, 2.34, 0.08, 24)),
    stdMat(0x3b1d0a, 0.2)
  );
  coffeeDisc.position.set(-19.8, 3.35, -13.0);
  const mugHandle = new THREE.Mesh(
    track(new THREE.TorusGeometry(1.15, 0.26, 10, 20, Math.PI * 1.15)),
    mugMat
  );
  mugHandle.rotation.set(0, -0.35, -Math.PI / 2);
  mugHandle.position.set(-17.4, 1.4, -12.3);
  root.add(coaster, mugBody, mugRim, coffeeDisc, mugHandle);

  // 5. Giant Yellow Architect Pencils along West Desk Edge (-19.4, +2.0)
  const addPencil = (x: number, z: number, rotY: number, bodyHex: number) => {
    const pg = new THREE.Group();
    pg.position.set(x, -0.82, z);
    pg.rotation.y = rotY;
    const shaft = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.32, 0.32, 9.4, 6)),
      stdMat(bodyHex, 0.45)
    );
    shaft.rotation.x = Math.PI / 2;
    const cone = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.32, 1.4, 6)),
      stdMat(0xe7c697, 0.7)
    );
    cone.rotation.x = -Math.PI / 2;
    cone.position.z = -5.4;
    const lead = new THREE.Mesh(
      track(new THREE.ConeGeometry(0.11, 0.46, 6)),
      stdMat(0x1f2937, 0.5)
    );
    lead.rotation.x = -Math.PI / 2;
    lead.position.z = -5.92;
    const ferrule = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.33, 0.33, 0.65, 12)),
      stdMat(0xcbd5e1, 0.25, 0.85)
    );
    ferrule.rotation.x = Math.PI / 2;
    ferrule.position.z = 5.0;
    const eraser = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.31, 0.31, 0.68, 12)),
      stdMat(0xfb7185, 0.75)
    );
    eraser.rotation.x = Math.PI / 2;
    eraser.position.z = 5.65;
    pg.add(shaft, cone, lead, ferrule, eraser);
    root.add(pg);
  };
  addPencil(-19.2, 2.2, 0.22, 0xfacc15);
  addPencil(-20.8, 4.4, 0.46, 0x3b82f6);

  // 6. Giant NE Architect Studio Desk Lamp (+20.0, -12.8)
  const metalMat = stdMat(isDark ? 0x334155 : 0x475569, 0.32, 0.75);
  const lampBase = new THREE.Mesh(track(new THREE.CylinderGeometry(2.4, 2.6, 0.45, 24)), metalMat);
  lampBase.position.set(20.0, -0.96, -12.8);
  const lowerArm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.22, 8.5, 10)), metalMat);
  lowerArm.position.set(20.0, 2.8, -12.8);
  lowerArm.rotation.z = 0.28;
  const upperArm = new THREE.Mesh(track(new THREE.CylinderGeometry(0.16, 0.16, 6.2, 10)), metalMat);
  upperArm.position.set(17.2, 7.6, -11.4);
  upperArm.rotation.set(0.35, 0, -0.82);
  const shade = new THREE.Mesh(
    track(new THREE.ConeGeometry(2.1, 2.4, 20, 1, false)),
    stdMat(isDark ? 0x1e293b : 0x0f172a, 0.35, 0.5)
  );
  shade.position.set(14.8, 7.2, -9.8);
  shade.rotation.set(0.45, 0, -0.65);
  const bulb = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.65, 12, 10)),
    track(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xfde047,
        emissiveIntensity: 1.4,
      })
    )
  );
  bulb.position.set(14.4, 6.4, -9.3);
  root.add(lampBase, lowerArm, upperArm, shade, bulb);

  // 7. Stacked Architecture Sketchbooks (East margin) + Back Studio Backsplash Wall (close-up depth!)
  const addNotebook = (
    x: number,
    y: number,
    z: number,
    ry: number,
    coverHex: number
  ) => {
    const ng = new THREE.Group();
    ng.position.set(x, y, z);
    ng.rotation.y = ry;
    const cover = new THREE.Mesh(
      track(new RoundedBoxGeometry(5.6, 0.72, 7.4, 2, 0.08)),
      stdMat(coverHex, 0.65)
    );
    const pages = new THREE.Mesh(
      track(new THREE.BoxGeometry(5.35, 0.54, 7.1)),
      stdMat(0xf8f4e8, 0.85)
    );
    pages.position.x = 0.08;
    ng.add(cover, pages);
    root.add(ng);
  };
  addNotebook(19.8, -0.82, 4.2, -0.25, 0xe11d48);
  addNotebook(20.1, -0.1, 4.0, -0.08, 0x0284c7);

  // Far studio pegboard/backsplash wall at z = -28 so low horizontal close-ups see cozy studio depth!
  const backStudioWall = new THREE.Mesh(
    track(new THREE.BoxGeometry(96, 26, 1.2)),
    stdMat(isDark ? 0x1e2430 : 0xe7dfd3, 0.85)
  );
  backStudioWall.position.set(0, 11.5, -30.0);
  const shelfBar = new THREE.Mesh(
    track(new RoundedBoxGeometry(44, 0.6, 3.6, 2, 0.1)),
    stdMat(0x854d0e, 0.55)
  );
  shelfBar.position.set(-2, 7.5, -28.0);
  root.add(backStudioWall, shelfBar);
}
