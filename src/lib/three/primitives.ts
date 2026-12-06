import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Desk3DSpec } from '@/lib/three/layout';
import {
  createBrickKeyboardTexture,
  createSoftShadowTexture,
  createWallBannerTexture,
} from '@/lib/three/textures';

export type TrackFn = <T extends { dispose: () => void }>(obj: T) => T;

export interface PrimitiveCtx {
  track: TrackFn;
  shadowTex: THREE.CanvasTexture;
  stdMat: (
    color: number,
    roughness?: number,
    metalness?: number,
    extra?: Partial<THREE.MeshStandardMaterialParameters>
  ) => THREE.MeshStandardMaterial;
}

export function createPrimitiveCtx(track: TrackFn): PrimitiveCtx {
  const shadowTex = track(createSoftShadowTexture());
  const stdMat = (
    color: number,
    roughness = 0.55,
    metalness = 0.08,
    extra: Partial<THREE.MeshStandardMaterialParameters> = {}
  ) => track(new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra }));
  return { track, shadowTex, stdMat };
}

export function addContactShadow(
  parent: THREE.Object3D,
  ctx: PrimitiveCtx,
  width: number,
  depth: number,
  opacity = 0.72,
  y = 0.012
): THREE.Mesh {
  const m = new THREE.Mesh(
    ctx.track(new THREE.PlaneGeometry(width, depth)),
    ctx.track(
      new THREE.MeshBasicMaterial({
        map: ctx.shadowTex,
        transparent: true,
        opacity,
        depthWrite: false,
      })
    )
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = y;
  parent.add(m);
  return m;
}

export function createWorkstation3D(
  ctx: PrimitiveCtx,
  desk: Desk3DSpec,
  opts: {
    mode: 'tower' | 'studio' | 'loft';
    screenMat: THREE.Material;
    accentHex: number;
  }
): { group: THREE.Group; lamp: THREE.PointLight } {
  const { track, stdMat } = ctx;
  const isLoft = opts.mode === 'loft';
  const isStudio = opts.mode === 'studio';

  const group = new THREE.Group();
  group.position.set(desk.deskPos.x, 0, desk.deskPos.z);

  addContactShadow(group, ctx, 2.65, 1.8, isStudio || isLoft ? 0.45 : 0.78, 0.013);

  const legMat = stdMat(isLoft ? 0x9ca3af : isStudio ? 0x334155 : 0x1e293b, 0.4, 0.45);
  const topColor = isLoft ? 0xd4a36a : isStudio ? 0xf8fafc : 0x9c6e49;
  const topMat = stdMat(topColor, isLoft ? 0.32 : 0.48, 0.05);

  // Rounded tabletop
  const top = new THREE.Mesh(track(new RoundedBoxGeometry(2.25, 0.1, 1.08, 3, 0.03)), topMat);
  top.position.y = 0.78;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  // Side legs + crossbar
  if (isLoft) {
    // Chunky LEGO drawer pedestals on both sides + corner studs
    const pedMat = stdMat(0xc4955e, 0.32, 0.05);
    for (const sx of [-0.88, 0.88]) {
      const ped = new THREE.Mesh(track(new RoundedBoxGeometry(0.42, 0.74, 0.94, 2, 0.02)), pedMat);
      ped.position.set(sx, 0.37, 0);
      ped.castShadow = true;
      group.add(ped);
    }
    const studGeo = track(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 10));
    for (const [sx, sz] of [
      [-0.95, -0.4],
      [0.95, -0.4],
      [-0.95, 0.4],
      [0.95, 0.4],
    ]) {
      const st = new THREE.Mesh(studGeo, topMat);
      st.position.set(sx, 0.84, sz);
      group.add(st);
    }
  } else {
    for (const sx of [-0.98, 0.98]) {
      for (const sz of [-0.42, 0.42]) {
        const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.03, 0.75, 10)), legMat);
        leg.position.set(sx, 0.375, sz);
        leg.castShadow = true;
        group.add(leg);
      }
      const rail = new THREE.Mesh(track(new THREE.BoxGeometry(0.05, 0.05, 0.86)), legMat);
      rail.position.set(sx, 0.14, 0);
      group.add(rail);
    }
  }

  // Desk mat + keyboard
  if (isLoft) {
    // Iconic David Chavarin tilted gridded black-and-white brick keyboard
    const kbTex = track(createBrickKeyboardTexture());
    const kbPlate = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.66, 0.06, 0.28, 2, 0.015)),
      track(new THREE.MeshStandardMaterial({ map: kbTex, roughness: 0.28 }))
    );
    kbPlate.position.set(-0.08, 0.88, 0.22);
    kbPlate.rotation.x = 0.22;
    group.add(kbPlate);

    // Classic grey LEGO office phone + handset on left!
    const phoneBase = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.24, 0.07, 0.22, 2, 0.01)),
      stdMat(0x64748b, 0.32)
    );
    phoneBase.position.set(-0.76, 0.86, 0.14);
    const handset = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.08, 0.05, 0.28, 2, 0.015)),
      stdMat(0x475569, 0.3)
    );
    handset.position.set(-0.82, 0.91, 0.14);
    group.add(phoneBase, handset);

    // Glowing white spherical LEGO desk lamp
    const lampBase = new THREE.Mesh(track(new THREE.CylinderGeometry(0.09, 0.11, 0.05, 10)), legMat);
    lampBase.position.set(0.76, 0.85, 0.16);
    const lampGlobe = new THREE.Mesh(
      track(new THREE.SphereGeometry(0.11, 14, 12)),
      track(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xfef3c7,
          emissiveIntensity: 0.9,
          roughness: 0.2,
        })
      )
    );
    lampGlobe.position.set(0.76, 0.96, 0.16);
    group.add(lampBase, lampGlobe);

    // Scattered yellow & cream paper tiles
    const p1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.22, 0.025, 0.28)), stdMat(0xfef9c3, 0.4));
    p1.position.set(0.45, 0.84, 0.22);
    p1.rotation.y = 0.24;
    const p2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.2, 0.025, 0.25)), stdMat(0xf8fafc, 0.4));
    p2.position.set(0.52, 0.86, 0.18);
    p2.rotation.y = -0.18;
    group.add(p1, p2);
  } else {
    // Sleek desk pad + mechanical keyboard + mouse + coffee mug
    const pad = new THREE.Mesh(
      track(new RoundedBoxGeometry(1.15, 0.012, 0.46, 2, 0.005)),
      stdMat(isStudio ? 0xe2e8f0 : 0x0f172a, 0.85)
    );
    pad.position.set(0, 0.835, 0.18);
    group.add(pad);

    const kb = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.64, 0.032, 0.22, 2, 0.008)),
      stdMat(isStudio ? 0x1e293b : 0x334155, 0.45)
    );
    kb.position.set(-0.08, 0.85, 0.18);
    group.add(kb);

    const mouse = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.1, 0.03, 0.15, 2, 0.01)),
      stdMat(0x0f172a, 0.35)
    );
    mouse.position.set(0.38, 0.85, 0.2);
    group.add(mouse);

    const mug = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.055, 0.048, 0.12, 12)),
      stdMat(0xf8fafc, 0.3)
    );
    mug.position.set(0.76, 0.89, 0.22);
    group.add(mug);

    const noteStack = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.22, 0.04, 0.28, 2, 0.006)),
      stdMat(0x38bdf8, 0.6)
    );
    noteStack.position.set(-0.78, 0.85, 0.2);
    noteStack.rotation.y = 0.2;
    group.add(noteStack);
  }

  // Monitors: in LEGO Maqueta, single offset widescreen on +X so hands & brick keyboard stay unobstructed!
  const monConfigs: Array<[number, number, number, number]> = isLoft
    ? [[0.46, -0.24, 1.02, 0.58]]
    : [
        [-0.47, 0.14, 0.86, 0.52],
        [0.47, -0.14, 0.86, 0.52],
      ];
  for (const [mx, rotY, bw, bh] of monConfigs) {
    const stand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.045, 0.28, 8)), legMat);
    stand.position.set(mx, 0.94, -0.26);
    const foot = new THREE.Mesh(track(new RoundedBoxGeometry(0.24, 0.02, 0.18, 2, 0.006)), legMat);
    foot.position.set(mx, 0.84, -0.26);
    const bezel = new THREE.Mesh(
      track(new RoundedBoxGeometry(bw, bh, 0.045, 2, 0.01)),
      stdMat(0x0f172a, 0.35, 0.4)
    );
    bezel.position.set(mx, 1.24, -0.24);
    bezel.rotation.y = rotY;
    bezel.castShadow = true;

    const scr = new THREE.Mesh(track(new THREE.PlaneGeometry(bw - 0.06, bh - 0.06)), opts.screenMat);
    scr.position.set(mx + Math.sin(rotY) * 0.028, 1.24, -0.214);
    scr.rotation.y = rotY;
    group.add(stand, foot, bezel, scr);
  }

  // Soft status PointLight over desk
  const lamp = new THREE.PointLight(opts.accentHex, 0, 4.0);
  lamp.position.set(0, 1.55, 0.2);
  group.add(lamp);

  // 5-caster ergonomic swivel chair positioned at seatPos
  const chair = new THREE.Group();
  chair.position.set(0, 0, desk.seatPos.z - desk.deskPos.z);

  const chairFabric = stdMat(isLoft ? 0x334155 : isStudio ? 0x334155 : 0x1e293b, 0.55);
  const starCenter = new THREE.Mesh(track(new THREE.CylinderGeometry(0.06, 0.08, 0.08, 10)), legMat);
  starCenter.position.y = 0.07;
  chair.add(starCenter);

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.32, 0.035, 0.045)), legMat);
    arm.position.set(Math.cos(a) * 0.16, 0.06, Math.sin(a) * 0.16);
    arm.rotation.y = -a;
    const wheel = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10)), legMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(Math.cos(a) * 0.31, 0.035, Math.sin(a) * 0.31);
    chair.add(arm, wheel);
  }

  const stem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.045, 0.045, 0.42, 8)), legMat);
  stem.position.y = 0.27;
  chair.add(stem);

  const cushion = new THREE.Mesh(
    track(new RoundedBoxGeometry(0.64, 0.11, 0.62, 3, 0.03)),
    chairFabric
  );
  cushion.position.y = 0.49;
  cushion.castShadow = true;
  chair.add(cushion);

  const backrest = new THREE.Mesh(
    track(new RoundedBoxGeometry(0.6, 0.72, 0.1, 3, 0.03)),
    chairFabric
  );
  backrest.position.set(0, 0.86, 0.28);
  backrest.castShadow = true;
  chair.add(backrest);

  for (const ax of [-0.33, 0.33]) {
    const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.19, 0.05)), legMat);
    post.position.set(ax, 0.585, 0.05);
    const padArm = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.08, 0.04, 0.34, 2, 0.015)),
      chairFabric
    );
    padArm.position.set(ax, 0.68, 0.04);
    chair.add(post, padArm);
  }

  group.add(chair);
  group.traverse((obj) => {
    obj.userData = { hitType: 'desk', deskSlot: desk.slot };
  });

  return { group, lamp };
}

export function createGlassPartition(
  ctx: PrimitiveCtx,
  opts: {
    x: number;
    z: number;
    w: number;
    d: number;
    h?: number;
    glassMat: THREE.Material;
    frameMat: THREE.Material;
    headerBanner?: { title: string; subtitle: string; dir: 'x' | 'z' };
    doorGapCenter?: number; // local offset along major axis
  }
): THREE.Group {
  const { track } = ctx;
  const h = opts.h ?? 2.75;
  const g = new THREE.Group();
  g.position.set(opts.x, 0, opts.z);

  const majorIsX = opts.w >= opts.d;
  const totalLen = majorIsX ? opts.w : opts.d;
  const thick = majorIsX ? opts.d : opts.w;

  const pane = new THREE.Mesh(track(new THREE.BoxGeometry(opts.w, h, opts.d)), opts.glassMat);
  pane.position.y = h / 2;
  g.add(pane);

  const topRail = new THREE.Mesh(
    track(new THREE.BoxGeometry(opts.w + 0.04, 0.08, opts.d + 0.04)),
    opts.frameMat
  );
  topRail.position.y = h;
  const botRail = new THREE.Mesh(
    track(new THREE.BoxGeometry(opts.w + 0.04, 0.09, opts.d + 0.04)),
    opts.frameMat
  );
  botRail.position.y = 0.045;
  g.add(topRail, botRail);

  // Architectural vertical mullions every ~2.1m
  const steps = Math.max(1, Math.round(totalLen / 2.1));
  for (let i = 0; i <= steps; i++) {
    const off = -totalLen / 2 + (i / steps) * totalLen;
    const post = new THREE.Mesh(
      track(new THREE.BoxGeometry(thick + 0.05, h, thick + 0.05)),
      opts.frameMat
    );
    post.position.set(majorIsX ? off : 0, h / 2, majorIsX ? 0 : off);
    g.add(post);
  }

  // Optional Kien Tran cobalt-blue rounded header banner above glass wall
  if (opts.headerBanner) {
    const tex = track(
      createWallBannerTexture(
        opts.headerBanner.title,
        opts.headerBanner.subtitle,
        'studio_header'
      )
    );
    const sign = new THREE.Mesh(
      track(new THREE.PlaneGeometry(Math.min(3.4, totalLen * 0.72), 0.92)),
      track(new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide }))
    );
    sign.position.set(0, h + 0.52, 0);
    if (opts.headerBanner.dir === 'z') sign.rotation.y = Math.PI / 2;
    g.add(sign);
  }

  return g;
}

export function createBrickWall(
  ctx: PrimitiveCtx,
  opts: {
    x: number;
    y?: number;
    z: number;
    w: number;
    h: number;
    d: number;
    wallMat: THREE.Material;
    studMat: THREE.Material;
  }
): THREE.Group {
  const { track } = ctx;
  const g = new THREE.Group();
  const baseY = opts.y ?? 0;
  g.position.set(opts.x, baseY, opts.z);

  const wall = new THREE.Mesh(track(new THREE.BoxGeometry(opts.w, opts.h, opts.d)), opts.wallMat);
  wall.position.y = opts.h / 2;
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  // Instanced top studs along the wall length for crisp 60 FPS LEGO aesthetic!
  const majorIsX = opts.w >= opts.d;
  const len = majorIsX ? opts.w : opts.d;
  const count = Math.max(1, Math.floor(len / 0.5));
  const studGeo = track(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 10));
  const inst = new THREE.InstancedMesh(studGeo, opts.studMat, count);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const off = -len / 2 + 0.25 + i * 0.5;
    dummy.position.set(majorIsX ? off : 0, opts.h + 0.05, majorIsX ? 0 : off);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  g.add(inst);

  return g;
}

export function createLushPlant(
  ctx: PrimitiveCtx,
  style: 'modern' | 'brick',
  scale = 1
): THREE.Group {
  const { track, stdMat } = ctx;
  const g = new THREE.Group();
  g.scale.setScalar(scale);
  addContactShadow(g, ctx, 0.95, 0.95, 0.52, 0.013);

  const potMat = stdMat(style === 'brick' ? 0x78350f : 0xc28a5c, style === 'brick' ? 0.35 : 0.7);
  const soilMat = stdMat(0x27190e, 0.95);
  const pot = new THREE.Mesh(
    track(
      new THREE.CylinderGeometry(0.36, 0.26, 0.52, style === 'brick' ? 8 : 16)
    ),
    potMat
  );
  pot.position.y = 0.26;
  pot.castShadow = true;
  const soil = new THREE.Mesh(track(new THREE.CylinderGeometry(0.32, 0.32, 0.05, 12)), soilMat);
  soil.position.y = 0.51;
  g.add(pot, soil);

  const trunkMat = stdMat(0x5c3a21, 0.85);
  const trunk = new THREE.Mesh(track(new THREE.CylinderGeometry(0.055, 0.075, 0.85, 8)), trunkMat);
  trunk.position.y = 0.9;
  g.add(trunk);

  const greens = [0x16a34a, 0x22c55e, 0x15803d];
  const clusters: Array<[number, number, number, number]> = [
    [0, 1.56, 0, 0.44],
    [0.24, 1.38, 0.16, 0.32],
    [-0.24, 1.42, -0.14, 0.33],
    [0.14, 1.44, -0.22, 0.28],
    [-0.16, 1.32, 0.22, 0.29],
  ];
  clusters.forEach(([ox, oy, oz, r], idx) => {
    const mat = stdMat(greens[idx % greens.length], style === 'brick' ? 0.35 : 0.78);
    const geo =
      style === 'brick'
        ? track(new RoundedBoxGeometry(r * 1.45, r * 1.2, r * 1.45, 2, 0.06))
        : track(new THREE.DodecahedronGeometry(r, 1));
    const leaf = new THREE.Mesh(geo, mat);
    leaf.position.set(ox, oy, oz);
    leaf.castShadow = true;
    g.add(leaf);
  });

  return g;
}

export function createServerRack(
  ctx: PrimitiveCtx,
  ledColor = 0x38bdf8
): THREE.Group {
  const { track, stdMat } = ctx;
  const g = new THREE.Group();
  addContactShadow(g, ctx, 1.15, 1.15, 0.65, 0.013);
  const body = new THREE.Mesh(
    track(new RoundedBoxGeometry(0.86, 2.15, 0.88, 2, 0.03)),
    stdMat(0x0f172a, 0.35, 0.6)
  );
  body.position.y = 1.075;
  body.castShadow = true;
  g.add(body);

  const bezelMat = stdMat(0x1e293b, 0.45, 0.5);
  const ledMat = track(
    new THREE.MeshStandardMaterial({
      color: ledColor,
      emissive: ledColor,
      emissiveIntensity: 1.8,
    })
  );
  for (let i = 0; i < 6; i++) {
    const slot = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 0.18, 0.04)), bezelMat);
    slot.position.set(0, 0.36 + i * 0.3, 0.44);
    const led = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.035, 0.02)), ledMat);
    led.position.set(-0.14, 0.36 + i * 0.3, 0.465);
    g.add(slot, led);
  }
  return g;
}

export function createBookshelf(
  ctx: PrimitiveCtx,
  opts: { frameColor?: number; rainbow?: boolean; width?: number } = {}
): THREE.Group {
  const { track, stdMat } = ctx;
  const w = opts.width ?? 2.1;
  const g = new THREE.Group();
  addContactShadow(g, ctx, w + 0.3, 0.75, 0.5, 0.013);
  const frameMat = stdMat(opts.frameColor ?? 0x334155, 0.5);
  const back = new THREE.Mesh(track(new RoundedBoxGeometry(w, 2.05, 0.44, 2, 0.02)), frameMat);
  back.position.y = 1.025;
  back.castShadow = true;
  g.add(back);

  const bookColors = opts.rainbow
    ? [0xef4444, 0xf97316, 0xfacc15, 0x22c55e, 0x3b82f6, 0xa855f7, 0xec4899]
    : [0x3b82f6, 0xef4444, 0x10b981, 0xf59e0b, 0x6366f1];

  const perRow = Math.max(4, Math.floor((w - 0.3) / 0.24));
  for (let r = 0; r < 3; r++) {
    for (let bi = 0; bi < perRow; bi++) {
      const col = bookColors[(r * 3 + bi) % bookColors.length];
      const book = new THREE.Mesh(
        track(new RoundedBoxGeometry(0.16, 0.3 + ((bi + r) % 2) * 0.06, 0.3, 2, 0.01)),
        stdMat(col, 0.5)
      );
      book.position.set(-w / 2 + 0.28 + bi * 0.24, 0.46 + r * 0.56, 0.14);
      g.add(book);
    }
  }
  return g;
}

export function createSectionalLoungeSofa(
  ctx: PrimitiveCtx,
  primaryHex: number,
  pillowHex: number
): THREE.Group {
  const { track, stdMat } = ctx;
  const g = new THREE.Group();
  addContactShadow(g, ctx, 3.8, 2.2, 0.58, 0.013);
  const fabric = stdMat(primaryHex, 0.8);
  const pillowMat = stdMat(pillowHex, 0.75);
  const legMat = stdMat(0x1f2937, 0.4, 0.5);

  // Main seat bench + L chaise return
  const seat = new THREE.Mesh(track(new RoundedBoxGeometry(3.3, 0.38, 1.08, 3, 0.06)), fabric);
  seat.position.set(0, 0.28, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;

  const back = new THREE.Mesh(track(new RoundedBoxGeometry(3.3, 0.62, 0.28, 3, 0.06)), fabric);
  back.position.set(0, 0.64, 0.42);
  back.castShadow = true;

  for (const ax of [-1.52, 1.52]) {
    const arm = new THREE.Mesh(track(new RoundedBoxGeometry(0.28, 0.56, 1.08, 3, 0.06)), fabric);
    arm.position.set(ax, 0.44, 0);
    arm.castShadow = true;
    g.add(arm);
  }
  for (const [lx, lz] of [
    [-1.45, -0.4],
    [1.45, -0.4],
    [-1.45, 0.4],
    [1.45, 0.4],
  ]) {
    const leg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.025, 0.12, 8)), legMat);
    leg.position.set(lx, 0.06, lz);
    g.add(leg);
  }

  for (const px of [-1.05, 1.05]) {
    const pillow = new THREE.Mesh(
      track(new RoundedBoxGeometry(0.42, 0.34, 0.16, 3, 0.05)),
      pillowMat
    );
    pillow.position.set(px, 0.58, 0.22);
    pillow.rotation.set(-0.22, px < 0 ? 0.22 : -0.22, 0);
    g.add(pillow);
  }

  g.add(seat, back);
  return g;
}

export function createCurvedReceptionDesk(
  ctx: PrimitiveCtx,
  woodHex = 0x9c6b43,
  trimHex = 0xd6b48c
): THREE.Group {
  const { track, stdMat } = ctx;
  const g = new THREE.Group();
  addContactShadow(g, ctx, 3.0, 2.2, 0.55, 0.013);
  const woodMat = stdMat(woodHex, 0.38);
  const trimMat = stdMat(trimHex, 0.35);

  const counter = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.35, 1.35, 0.96, 20, 1, false, -Math.PI * 0.55, Math.PI * 1.1)),
    woodMat
  );
  counter.position.y = 0.48;
  counter.castShadow = true;
  g.add(counter);

  const lip = new THREE.Mesh(
    track(new THREE.CylinderGeometry(1.42, 1.42, 0.1, 20, 1, false, -Math.PI * 0.55, Math.PI * 1.1)),
    trimMat
  );
  lip.position.y = 0.98;
  g.add(lip);

  const monStand = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.035, 0.05, 0.24, 8)),
    stdMat(0x334155, 0.4, 0.5)
  );
  monStand.position.set(0, 1.08, 0.52);
  const mon = new THREE.Mesh(
    track(new RoundedBoxGeometry(0.66, 0.42, 0.05, 2, 0.01)),
    stdMat(0x0f172a, 0.35)
  );
  mon.position.set(0, 1.24, 0.52);
  g.add(monStand, mon);

  // Receptionist ergonomic chair tucked inside counter
  const rChair = new THREE.Group();
  rChair.position.set(0, 0, -0.35);
  const rcStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.24, 0.46, 10)), stdMat(0x334155, 0.4));
  rcStem.position.y = 0.23;
  const rcSeat = new THREE.Mesh(track(new RoundedBoxGeometry(0.5, 0.09, 0.48, 2, 0.02)), stdMat(0x1e293b, 0.55));
  rcSeat.position.y = 0.46;
  const rcBack = new THREE.Mesh(track(new RoundedBoxGeometry(0.48, 0.54, 0.09, 2, 0.02)), stdMat(0x1e293b, 0.55));
  rcBack.position.set(0, 0.74, -0.21);
  rChair.add(rcStem, rcSeat, rcBack);
  g.add(rChair);

  return g;
}

export function createCafeBistroTable(
  ctx: PrimitiveCtx,
  chairColors: [number, number, number]
): THREE.Group {
  const { track, stdMat } = ctx;
  const g = new THREE.Group();
  addContactShadow(g, ctx, 2.4, 2.4, 0.42, 0.013);
  const top = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.75, 0.75, 0.07, 22)),
    stdMat(0xf8fafc, 0.3)
  );
  top.position.y = 0.76;
  top.castShadow = true;
  const leg = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.06, 0.28, 0.74, 14)),
    stdMat(0x334155, 0.4, 0.5)
  );
  leg.position.y = 0.37;
  g.add(top, leg);

  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.3;
    const cMat = stdMat(chairColors[i], 0.45);
    const cg = new THREE.Group();
    cg.position.set(Math.cos(a) * 1.02, 0, Math.sin(a) * 1.02);
    cg.rotation.y = Math.PI / 2 - a;
    const seat = new THREE.Mesh(track(new RoundedBoxGeometry(0.46, 0.07, 0.44, 2, 0.02)), cMat);
    seat.position.y = 0.44;
    const back = new THREE.Mesh(track(new RoundedBoxGeometry(0.44, 0.42, 0.07, 2, 0.02)), cMat);
    back.position.set(0, 0.67, 0.19);
    const cleg = new THREE.Mesh(track(new THREE.CylinderGeometry(0.04, 0.18, 0.42, 8)), stdMat(0x475569, 0.5));
    cleg.position.y = 0.21;
    cg.add(seat, back, cleg);
    g.add(cg);
  }
  return g;
}

export function createGoldenRetrieverDog(ctx: PrimitiveCtx): {
  group: THREE.Group;
  tail: THREE.Mesh;
} {
  const { track, stdMat } = ctx;
  const g = new THREE.Group();
  addContactShadow(g, ctx, 1.35, 1.35, 0.55, 0.013);

  const bed = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.56, 0.62, 0.14, 20)),
    stdMat(0xb45309, 0.85)
  );
  bed.position.y = 0.07;
  const cushion = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.46, 0.46, 0.1, 18)),
    stdMat(0xfde68a, 0.9)
  );
  cushion.position.y = 0.12;
  g.add(bed, cushion);

  const fur = stdMat(0xf1c27d, 0.7);
  const earMat = stdMat(0xc68642, 0.72);
  const noseMat = stdMat(0x1e1b18, 0.3);

  const torso = new THREE.Mesh(track(new RoundedBoxGeometry(0.56, 0.34, 0.42, 3, 0.12)), fur);
  torso.position.set(0, 0.28, 0);
  torso.castShadow = true;
  g.add(torso);

  const head = new THREE.Mesh(track(new RoundedBoxGeometry(0.32, 0.3, 0.32, 3, 0.11)), fur);
  head.position.set(0.28, 0.42, -0.04);
  head.castShadow = true;
  const snout = new THREE.Mesh(track(new RoundedBoxGeometry(0.18, 0.14, 0.18, 2, 0.05)), fur);
  snout.position.set(0.44, 0.37, -0.04);
  const nose = new THREE.Mesh(track(new THREE.SphereGeometry(0.045, 8, 8)), noseMat);
  nose.position.set(0.53, 0.4, -0.04);
  const earL = new THREE.Mesh(track(new RoundedBoxGeometry(0.12, 0.18, 0.06, 2, 0.02)), earMat);
  earL.position.set(0.24, 0.39, -0.2);
  const earR = new THREE.Mesh(track(new RoundedBoxGeometry(0.12, 0.18, 0.06, 2, 0.02)), earMat);
  earR.position.set(0.24, 0.39, 0.12);
  g.add(head, snout, nose, earL, earR);

  const tail = new THREE.Mesh(track(new RoundedBoxGeometry(0.08, 0.32, 0.08, 2, 0.03)), earMat);
  tail.position.set(-0.34, 0.42, 0.02);
  tail.rotation.z = 0.72;
  g.add(tail);

  return { group: g, tail };
}

export function createCoffeeBar3D(
  ctx: PrimitiveCtx,
  mode: 'tower' | 'studio' | 'loft'
): THREE.Group {
  const { track, stdMat } = ctx;
  const isStudio = mode === 'studio';
  const isLoft = mode === 'loft';
  const g = new THREE.Group();
  addContactShadow(g, ctx, 2.2, 3.8, 0.52, 0.013);

  const bodyMat = stdMat(isStudio ? 0xf8fafc : isLoft ? 0x78350f : 0x5c3a21, 0.42);
  const topMat = stdMat(isStudio ? 0xe2e8f0 : 0xd6b48c, 0.32, 0.08);
  const chromeMat = stdMat(0xe2e8f0, 0.18, 0.85);
  const darkMat = stdMat(0x1e293b, 0.45, 0.3);

  // Main counter & overhanging counter slab
  const counter = new THREE.Mesh(track(new RoundedBoxGeometry(1.25, 0.96, 3.2, 2, 0.04)), bodyMat);
  counter.position.set(0, 0.48, 0);
  counter.castShadow = true;
  counter.receiveShadow = true;

  const counterTop = new THREE.Mesh(track(new RoundedBoxGeometry(1.34, 0.07, 3.3, 2, 0.025)), topMat);
  counterTop.position.set(0.02, 0.98, 0);
  counterTop.castShadow = true;
  counterTop.receiveShadow = true;
  g.add(counter, counterTop);

  // Sculpted Dual-Group Espresso Machine
  const machGroup = new THREE.Group();
  machGroup.position.set(0.02, 1.015, -0.35);

  const dripTray = new THREE.Mesh(track(new RoundedBoxGeometry(0.64, 0.06, 0.82, 2, 0.015)), chromeMat);
  dripTray.position.y = 0.03;
  const machBody = new THREE.Mesh(
    track(new RoundedBoxGeometry(0.54, 0.46, 0.78, 2, 0.04)),
    stdMat(isStudio ? 0xdc2626 : 0xb91c1c, 0.24, 0.45)
  );
  machBody.position.set(-0.04, 0.26, 0);
  machBody.castShadow = true;
  const topPlate = new THREE.Mesh(track(new RoundedBoxGeometry(0.5, 0.04, 0.74, 2, 0.01)), chromeMat);
  topPlate.position.set(-0.04, 0.5, 0);
  machGroup.add(dripTray, machBody, topPlate);

  // Dual chrome group heads + portafilter handles facing +X
  for (const gz of [-0.18, 0.18]) {
    const grp = new THREE.Mesh(track(new THREE.CylinderGeometry(0.065, 0.055, 0.11, 12)), chromeMat);
    grp.position.set(0.24, 0.27, gz);
    const handle = new THREE.Mesh(track(new THREE.CylinderGeometry(0.02, 0.022, 0.18, 8)), darkMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0.35, 0.23, gz);
    machGroup.add(grp, handle);
  }
  const steamWand = new THREE.Mesh(track(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8)), chromeMat);
  steamWand.position.set(0.25, 0.22, 0.32);
  steamWand.rotation.z = -0.35;
  machGroup.add(steamWand);

  // 4 ceramic espresso cups warmed on top rail
  const cupMat = stdMat(0xffffff, 0.22);
  for (const [cx, cz] of [
    [-0.1, -0.2],
    [-0.1, 0.0],
    [0.08, -0.18],
    [0.08, 0.14],
  ]) {
    const cup = new THREE.Mesh(track(new THREE.CylinderGeometry(0.048, 0.038, 0.085, 12)), cupMat);
    cup.position.set(cx, 0.56, cz);
    machGroup.add(cup);
  }
  g.add(machGroup);

  // Burr coffee grinder + bean hopper
  const grinderBase = new THREE.Mesh(track(new RoundedBoxGeometry(0.26, 0.34, 0.26, 2, 0.02)), darkMat);
  grinderBase.position.set(0.02, 1.18, 0.38);
  const hopper = new THREE.Mesh(
    track(new THREE.CylinderGeometry(0.11, 0.07, 0.22, 12)),
    track(new THREE.MeshPhysicalMaterial({ color: 0x334155, transparent: true, opacity: 0.72, roughness: 0.15 }))
  );
  hopper.position.set(0.02, 1.46, 0.38);
  g.add(grinderBase, hopper);

  // Glass pastry cloche + golden croissants/pastries
  const tray = new THREE.Mesh(track(new THREE.CylinderGeometry(0.24, 0.22, 0.04, 16)), topMat);
  tray.position.set(0.05, 1.03, 0.95);
  const pastryMat = stdMat(0xd97706, 0.65);
  for (const [px, pz] of [
    [0.02, 0.9],
    [0.09, 1.0],
  ]) {
    const p = new THREE.Mesh(track(new THREE.SphereGeometry(0.065, 10, 8)), pastryMat);
    p.scale.set(1.2, 0.75, 1.0);
    p.position.set(px, 1.09, pz);
    g.add(p);
  }
  const cloche = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.2, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2)),
    track(new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.36, roughness: 0.08 }))
  );
  cloche.position.set(0.05, 1.05, 0.95);
  g.add(tray, cloche);

  // Two cozy cafe barstools along the south end of counter
  const stoolMat = stdMat(isStudio ? 0x38bdf8 : 0xb45309, 0.55);
  for (const sz of [0.78, 1.32]) {
    const sg = new THREE.Group();
    sg.position.set(0.95, 0, sz);
    const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.035, 0.18, 0.62, 10)), darkMat);
    pole.position.y = 0.31;
    const seat = new THREE.Mesh(track(new THREE.CylinderGeometry(0.22, 0.21, 0.08, 14)), stoolMat);
    seat.position.y = 0.64;
    sg.add(pole, seat);
    g.add(sg);
  }

  return g;
}
