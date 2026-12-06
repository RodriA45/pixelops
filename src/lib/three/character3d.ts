import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { AgentStatus, AvatarId, SceneId } from '@/lib/types';
import {
  createCharacterFaceTexture,
  createCharacterTorsoTexture,
  createSoftShadowTexture,
} from '@/lib/three/textures';

export interface Character3DPalette {
  skin: number;
  skinHex: string;
  hair: number;
  shirt: number;
  shirtHex: string;
  accent: number;
  accentHex: string;
  pants: number;
  shoes: number;
  glasses?: boolean;
  headphones?: boolean;
  hairStyle: 'long' | 'short' | 'bun' | 'glasses_short' | 'waves' | 'curly';
}

export const CHAR_3D_PALETTES: Record<AvatarId, Character3DPalette> = {
  cobalt: {
    skin: 0xf3c6a5,
    skinHex: '#f3c6a5',
    hair: 0x2c1b12,
    shirt: 0x2563eb,
    shirtHex: '#2563eb',
    accent: 0xffffff,
    accentHex: '#ffffff',
    pants: 0x1e293b,
    shoes: 0x111827,
    hairStyle: 'long',
  },
  emerald: {
    skin: 0xebb995,
    skinHex: '#ebb995',
    hair: 0x4b2e1b,
    shirt: 0x10b981,
    shirtHex: '#10b981',
    accent: 0x064e3b,
    accentHex: '#064e3b',
    pants: 0x272b33,
    shoes: 0x1f1d1b,
    headphones: true,
    hairStyle: 'short',
  },
  amber: {
    skin: 0xf6cbb0,
    skinHex: '#f6cbb0',
    hair: 0x8b4513,
    shirt: 0xd97706,
    shirtHex: '#d97706',
    accent: 0xfef3c7,
    accentHex: '#fef3c7',
    pants: 0x1e3a5f,
    shoes: 0x6b4423,
    glasses: true,
    hairStyle: 'bun',
  },
  violet: {
    skin: 0xeac09f,
    skinHex: '#eac09f',
    hair: 0x18181b,
    shirt: 0x7c3aed,
    shirtHex: '#7c3aed',
    accent: 0xede9fe,
    accentHex: '#ede9fe',
    pants: 0x1e2430,
    shoes: 0x111827,
    glasses: true,
    hairStyle: 'glasses_short',
  },
  rose: {
    skin: 0xf3c5a6,
    skinHex: '#f3c5a6',
    hair: 0x63321e,
    shirt: 0xe11d48,
    shirtHex: '#e11d48',
    accent: 0xffffff,
    accentHex: '#ffffff',
    pants: 0x374151,
    shoes: 0x1f2937,
    hairStyle: 'waves',
  },
  slate: {
    skin: 0x7c4a32,
    skinHex: '#7c4a32',
    hair: 0x18181b,
    shirt: 0x0284c7,
    shirtHex: '#0284c7',
    accent: 0xe0f2fe,
    accentHex: '#e0f2fe',
    pants: 0x1f242c,
    shoes: 0x111827,
    hairStyle: 'curly',
  },
};

export interface Character3DRig {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  coffeeCup: THREE.Group;
  folderProp: THREE.Mesh;
  selectionRing: THREE.Mesh;
  statusHalo: THREE.Mesh;
}

/**
 * Builds an expressive, tactile 3D character rig:
 * - In `loft` ("Maqueta 3D"): Glossy LEGO Minifigure with cylindrical studded head,
 *   printed minifigure face & blazer/outfit, sculpted glossy hairpiece, C-claw hands.
 * - In `tower` & `studio`: Smooth Vinyl / Chibi 3D character with printed expressive eyes/smile,
 *   detailed hair fringes, optional studio headphones/glasses, and tailored outfit.
 */
export function createCharacter3D(
  avatarId: AvatarId,
  agentId: string,
  sceneId: SceneId
): Character3DRig {
  const pal = CHAR_3D_PALETTES[avatarId] ?? CHAR_3D_PALETTES.cobalt;
  const isToyBrick = sceneId === 'loft';

  const root = new THREE.Group();
  root.userData = { hitType: 'agent', agentId };

  const roughBase = isToyBrick ? 0.28 : 0.52;
  const mat = (color: number, roughness = roughBase, metalness = 0.06) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const skinColor = isToyBrick ? 0xf7c948 : pal.skin;
  const skinHex = isToyBrick ? '#f7c948' : pal.skinHex;

  const skinMat = mat(skinColor, isToyBrick ? 0.26 : 0.55);
  const hairMat = mat(pal.hair, isToyBrick ? 0.24 : 0.62);
  const shirtMat = mat(pal.shirt, isToyBrick ? 0.28 : 0.55);
  const pantsMat = mat(pal.pants, isToyBrick ? 0.3 : 0.7);
  const shoeMat = mat(pal.shoes, 0.42);

  // Soft floor contact shadow directly under character
  const shadowTex = createSoftShadowTexture();
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1.05, 1.05),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    })
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.015;
  root.add(shadowPlane);

  // Glowing Corsenta-style Selection Ring
  const selectionRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.58, 36),
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    })
  );
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.032;
  root.add(selectionRing);

  // Inner Status Pulse Halo
  const statusHalo = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.43, 36),
    new THREE.MeshBasicMaterial({
      color: 0x30d158,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    })
  );
  statusHalo.rotation.x = -Math.PI / 2;
  statusHalo.position.y = 0.028;
  root.add(statusHalo);

  const body = new THREE.Group();
  root.add(body);

  // Two-segment articulated legs (thigh at hip y=0.68, shin+shoe at knee y=-0.28)
  const makeLeg = (xOff: number): { hip: THREE.Group; shin: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(xOff, 0.68, 0);

    const thighGeo = isToyBrick
      ? new RoundedBoxGeometry(0.22, 0.31, 0.23, 2, 0.025)
      : new RoundedBoxGeometry(0.18, 0.31, 0.2, 3, 0.04);
    const thighMesh = new THREE.Mesh(thighGeo, pantsMat);
    thighMesh.position.y = -0.14;
    thighMesh.castShadow = true;
    hip.add(thighMesh);

    const shin = new THREE.Group();
    shin.position.set(0, -0.28, 0);
    hip.add(shin);

    const shinGeo = isToyBrick
      ? new RoundedBoxGeometry(0.21, 0.3, 0.22, 2, 0.025)
      : new RoundedBoxGeometry(0.17, 0.3, 0.19, 3, 0.035);
    const shinMesh = new THREE.Mesh(shinGeo, pantsMat);
    shinMesh.position.y = -0.15;
    shinMesh.castShadow = true;
    shin.add(shinMesh);

    const shoeMesh = new THREE.Mesh(
      new RoundedBoxGeometry(0.21, 0.13, 0.28, 3, 0.04),
      shoeMat
    );
    shoeMesh.position.set(0, -0.33, 0.04);
    shoeMesh.castShadow = true;
    shin.add(shoeMesh);

    return { hip, shin };
  };

  const leftLegBuild = makeLeg(-0.13);
  const rightLegBuild = makeLeg(0.13);
  const leftLeg = leftLegBuild.hip;
  const rightLeg = rightLegBuild.hip;
  const leftShin = leftLegBuild.shin;
  const rightShin = rightLegBuild.shin;
  body.add(leftLeg, rightLeg);

  // Waist belt bridge (especially clean for LEGO hips)
  const waist = new THREE.Mesh(
    new RoundedBoxGeometry(isToyBrick ? 0.52 : 0.46, 0.1, 0.27, 2, 0.02),
    pantsMat
  );
  waist.position.y = 0.7;
  body.add(waist);

  // Textured Front + Side Torso (y = 0.72..1.32)
  const torsoTex = createCharacterTorsoTexture(
    avatarId,
    pal.shirtHex,
    pal.accentHex,
    isToyBrick
  );
  const torsoFrontMat = new THREE.MeshStandardMaterial({
    map: torsoTex,
    roughness: isToyBrick ? 0.28 : 0.55,
    metalness: 0.05,
  });
  const torsoGeo = new RoundedBoxGeometry(
    isToyBrick ? 0.54 : 0.49,
    0.6,
    0.29,
    3,
    isToyBrick ? 0.03 : 0.06
  );
  const torso = new THREE.Mesh(torsoGeo, [
    shirtMat,
    shirtMat,
    shirtMat,
    shirtMat,
    torsoFrontMat,
    shirtMat,
  ]);
  torso.position.y = 1.01;
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Arms pivoted at shoulder (y = 1.24)
  const makeArm = (xOff: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 1.24, 0);

    const sleeve = new THREE.Mesh(
      new RoundedBoxGeometry(0.16, 0.44, 0.17, 3, 0.045),
      shirtMat
    );
    sleeve.position.y = -0.2;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    if (isToyBrick) {
      // Classic C-shaped LEGO grip hand
      const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 10), skinMat);
      wrist.position.y = -0.43;
      const grip = new THREE.Mesh(
        new THREE.TorusGeometry(0.072, 0.032, 8, 14, Math.PI * 1.45),
        skinMat
      );
      grip.rotation.set(Math.PI / 2, 0, Math.PI * 0.25);
      grip.position.set(0, -0.49, 0.02);
      pivot.add(wrist, grip);
    } else {
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 10), skinMat);
      hand.position.y = -0.46;
      hand.castShadow = true;
      pivot.add(hand);
    }

    return pivot;
  };

  const leftArm = makeArm(-0.34);
  const rightArm = makeArm(0.34);
  body.add(leftArm, rightArm);

  // Coffee cup prop attached to right hand
  const coffeeCup = new THREE.Group();
  const cupBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.055, 0.14, 12),
    mat(0xf8fafc, 0.28)
  );
  const coffeeTop = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.056, 0.01, 12),
    mat(0x451a03, 0.2)
  );
  coffeeTop.position.y = 0.068;
  coffeeCup.add(cupBody, coffeeTop);
  coffeeCup.position.set(0, -0.49, 0.11);
  coffeeCup.visible = false;
  rightArm.add(coffeeCup);

  // Golden deliverable folder prop during handoff
  const folderProp = new THREE.Mesh(
    new RoundedBoxGeometry(0.32, 0.24, 0.05, 2, 0.01),
    mat(0xf59e0b, 0.35, 0.15)
  );
  folderProp.position.set(0, -0.44, 0.18);
  folderProp.rotation.x = 0.35;
  folderProp.visible = false;
  rightArm.add(folderProp);

  // Head group pivoted at neck (y = 1.32)
  const head = new THREE.Group();
  head.position.set(0, 1.32, 0);
  body.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.1, 12), skinMat);
  neck.position.y = 0.04;
  head.add(neck);

  const faceTex = createCharacterFaceTexture(
    skinHex,
    avatarId,
    isToyBrick,
    Boolean(isToyBrick && pal.glasses)
  );
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTex,
    roughness: isToyBrick ? 0.25 : 0.45,
    metalness: 0.04,
  });

  if (isToyBrick) {
    // Classic LEGO Cylindrical Minifigure Head + Top Stud + Printed Front Face
    const headCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.235, 0.235, 0.36, 20),
      skinMat
    );
    headCyl.position.y = 0.245;
    headCyl.castShadow = true;
    head.add(headCyl);

    // Printed curved face decal mapped cleanly on the +Z cylinder front arc
    const faceArc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.238, 0.238, 0.33, 16, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
      faceMat
    );
    faceArc.position.y = 0.245;
    head.add(faceArc);

    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.08, 14), skinMat);
    stud.position.y = 0.46;
    head.add(stud);
  } else {
    // Charming Vinyl Chibi Rounded Head + Textured Front Face
    const headSphere = new THREE.Mesh(
      new RoundedBoxGeometry(0.49, 0.46, 0.46, 4, 0.18),
      [skinMat, skinMat, skinMat, skinMat, faceMat, skinMat]
    );
    headSphere.position.y = 0.27;
    headSphere.castShadow = true;
    head.add(headSphere);
  }

  // Optional 3D Glasses Rim + Temple Arms (Chibi / Minifigure)
  if (pal.glasses && !isToyBrick) {
    const rimMat = mat(0x111827, 0.25, 0.5);
    const lRim = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.011, 8, 18), rimMat);
    lRim.position.set(-0.088, 0.268, 0.233);
    const rRim = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.011, 8, 18), rimMat);
    rRim.position.set(0.088, 0.268, 0.233);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.015, 0.015), rimMat);
    bridge.position.set(0, 0.273, 0.233);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.015, 0.18), rimMat);
    armL.position.set(-0.242, 0.273, 0.145);
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.015, 0.18), rimMat);
    armR.position.set(0.242, 0.273, 0.145);
    head.add(lRim, rRim, bridge, armL, armR);
  }

  // Optional Studio Headphones on Emerald Coder
  if (pal.headphones && !isToyBrick) {
    const hpMat = mat(0x0f172a, 0.3, 0.5);
    const padMat = mat(0x38bdf8, 0.4);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.024, 8, 24, Math.PI), hpMat);
    band.position.y = 0.29;
    const cupL = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12), padMat);
    cupL.rotation.z = Math.PI / 2;
    cupL.position.set(-0.275, 0.27, 0);
    const cupR = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 12), padMat);
    cupR.rotation.z = Math.PI / 2;
    cupR.position.set(0.275, 0.27, 0);
    head.add(band, cupL, cupR);
  }

  // Full Watertight Back-and-Sides Hair Coverage (Zero bald skulls from any 360° angle)
  if (isToyBrick) {
    const topCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.252, 0.256, 0.13, 24), hairMat);
    topCyl.position.set(0, 0.41, 0);
    topCyl.castShadow = true;
    const topDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.252, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.46),
      hairMat
    );
    topDome.position.set(0, 0.42, 0);
    topDome.castShadow = true;
    const backShell = new THREE.Mesh(new THREE.CylinderGeometry(0.252, 0.246, 0.3, 24), hairMat);
    backShell.position.set(0, 0.24, -0.048);
    backShell.castShadow = true;
    head.add(topCyl, topDome, backShell);
  } else {
    const crownHair = new THREE.Mesh(
      new RoundedBoxGeometry(0.525, 0.18, 0.495, 4, 0.085),
      hairMat
    );
    crownHair.position.set(0, 0.44, 0);
    crownHair.castShadow = true;
    const backAndSidesHair = new THREE.Mesh(
      new RoundedBoxGeometry(0.525, 0.37, 0.31, 4, 0.11),
      hairMat
    );
    backAndSidesHair.position.set(0, 0.275, -0.095);
    backAndSidesHair.castShadow = true;
    const sideburnGeo = new RoundedBoxGeometry(0.06, 0.16, 0.1, 2, 0.025);
    const sideburnL = new THREE.Mesh(sideburnGeo, hairMat);
    sideburnL.position.set(-0.242, 0.31, 0.08);
    const sideburnR = new THREE.Mesh(sideburnGeo, hairMat);
    sideburnR.position.set(0.242, 0.31, 0.08);
    head.add(crownHair, backAndSidesHair, sideburnL, sideburnR);
  }

  if (pal.hairStyle === 'long' || pal.hairStyle === 'waves') {
    const backHair = new THREE.Mesh(
      new RoundedBoxGeometry(0.53, 0.46, 0.19, 4, 0.07),
      hairMat
    );
    backHair.position.set(0, 0.15, -0.16);
    backHair.castShadow = true;
    head.add(backHair);
  } else if (pal.hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 14), hairMat);
    bun.position.set(0, 0.55, -0.14);
    bun.castShadow = true;
    const hairband = new THREE.Mesh(
      new THREE.TorusGeometry(0.11, 0.022, 8, 16),
      mat(pal.shirt, 0.45)
    );
    hairband.rotation.x = Math.PI * 0.32;
    hairband.position.set(0, 0.5, -0.12);
    head.add(bun, hairband);
  } else if (pal.hairStyle === 'curly') {
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), hairMat);
      const ang = (i / 6) * Math.PI * 2;
      puff.position.set(Math.cos(ang) * 0.14, 0.52 + (i % 2) * 0.03, Math.sin(ang) * 0.13);
      head.add(puff);
    }
  }

  root.traverse((obj) => {
    obj.userData = { hitType: 'agent', agentId };
  });

  return {
    root,
    body,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftShin,
    rightShin,
    coffeeCup,
    folderProp,
    selectionRing,
    statusHalo,
  };
}

export interface CharacterPoseParams {
  elapsed: number;
  phaseOffset: number;
  walkCycle: number;
  isMoving: boolean;
  isSeated: boolean;
  status: AgentStatus;
  hasCoffee: boolean;
  isSelected: boolean;
  isHovered: boolean;
}

/** Smoothly articulates arms, legs, head, and props at 60 FPS */
export function updateCharacter3DPose(rig: Character3DRig, p: CharacterPoseParams): void {
  const {
    elapsed,
    phaseOffset,
    walkCycle,
    isMoving,
    isSeated,
    status,
    hasCoffee,
    isSelected,
    isHovered,
  } = p;

  const selMat = rig.selectionRing.material as THREE.MeshBasicMaterial;
  selMat.opacity = isSelected ? 0.95 : isHovered ? 0.55 : 0;
  selMat.color.setHex(isSelected ? 0x38bdf8 : 0xffffff);

  const haloMat = rig.statusHalo.material as THREE.MeshBasicMaterial;
  if (status === 'working') {
    haloMat.color.setHex(0x38bdf8);
    haloMat.opacity = 0.4 + 0.3 * Math.sin(elapsed * 5);
  } else if (status === 'waiting_approval') {
    haloMat.color.setHex(0xfbbf24);
    haloMat.opacity = 0.5 + 0.35 * Math.sin(elapsed * 6);
  } else if (status === 'completed') {
    haloMat.color.setHex(0x30d158);
    haloMat.opacity = 0.7;
  } else if (status === 'error') {
    haloMat.color.setHex(0xef4444);
    haloMat.opacity = 0.7;
  } else {
    haloMat.opacity = 0;
  }

  rig.coffeeCup.visible = hasCoffee && !isMoving && !isSeated && status === 'idle';
  rig.folderProp.visible = status === 'handoff';

  if (isMoving) {
    const swing = Math.sin(walkCycle);
    rig.body.position.y = Math.abs(swing) * 0.055;
    rig.body.rotation.x = 0.06;
    rig.leftLeg.rotation.x = swing * 0.62;
    rig.rightLeg.rotation.x = -swing * 0.62;
    rig.leftShin.rotation.x = Math.max(0, -swing) * 0.55;
    rig.rightShin.rotation.x = Math.max(0, swing) * 0.55;

    rig.leftArm.rotation.x = -swing * 0.52;
    rig.rightArm.rotation.x = status === 'handoff' ? -0.95 : swing * 0.52;
    rig.leftArm.rotation.z = 0.06;
    rig.rightArm.rotation.z = -0.06;
    rig.head.rotation.y = Math.sin(walkCycle * 0.5) * 0.08;
    rig.head.rotation.x = 0;
  } else if (isSeated) {
    rig.body.position.y = -0.12;
    rig.leftLeg.rotation.x = -Math.PI * 0.48;
    rig.rightLeg.rotation.x = -Math.PI * 0.48;
    rig.leftShin.rotation.x = Math.PI * 0.48;
    rig.rightShin.rotation.x = Math.PI * 0.48;

    if (status === 'working') {
      rig.body.rotation.x = 0.1;
      const t = elapsed * 16 + phaseOffset;
      rig.leftArm.rotation.x = -1.08 + Math.sin(t) * 0.13;
      rig.rightArm.rotation.x = -1.08 + Math.cos(t * 1.15) * 0.13;
      rig.leftArm.rotation.z = -0.14;
      rig.rightArm.rotation.z = 0.14;
      rig.head.rotation.y = Math.sin(elapsed * 1.8 + phaseOffset) * 0.22;
      rig.head.rotation.x = 0.08 + Math.sin(t * 0.25) * 0.04;
    } else if (status === 'waiting_approval') {
      rig.body.rotation.x = 0.04;
      rig.leftArm.rotation.x = -0.92;
      rig.rightArm.rotation.x = -2.1 + Math.sin(elapsed * 4) * 0.18;
      rig.leftArm.rotation.z = 0.05;
      rig.rightArm.rotation.z = -0.2;
      rig.head.rotation.y = Math.sin(elapsed * 2.2) * 0.22;
      rig.head.rotation.x = -0.08;
    } else if (status === 'completed') {
      rig.body.position.y = -0.11 + Math.abs(Math.sin(elapsed * 8)) * 0.06;
      rig.body.rotation.x = 0;
      rig.leftArm.rotation.x = -2.4;
      rig.rightArm.rotation.x = -2.4;
      rig.leftArm.rotation.z = 0.35;
      rig.rightArm.rotation.z = -0.35;
      rig.head.rotation.y = 0;
      rig.head.rotation.x = -0.1;
    } else {
      rig.body.rotation.x = 0.06;
      const micro = Math.sin(elapsed * 5.2 + phaseOffset) * 0.04;
      rig.leftArm.rotation.x = -0.96 + micro;
      rig.rightArm.rotation.x = -0.96 - micro;
      rig.leftArm.rotation.z = -0.1;
      rig.rightArm.rotation.z = 0.1;
      rig.head.rotation.y = Math.sin(elapsed * 0.9 + phaseOffset) * 0.18;
      rig.head.rotation.x = 0.04;
    }
  } else {
    const breathe = Math.sin(elapsed * 2.1 + phaseOffset);
    rig.body.position.y = breathe * 0.015;
    rig.body.rotation.x = 0;
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.leftShin.rotation.x = 0;
    rig.rightShin.rotation.x = 0;
    rig.leftArm.rotation.x = 0.04;
    rig.leftArm.rotation.z = 0.08;
    rig.rightArm.rotation.z = -0.08;

    if (hasCoffee) {
      const sip = Math.max(0, Math.sin(elapsed * 0.9 + phaseOffset) - 0.55) * 1.4;
      rig.rightArm.rotation.x = -0.78 - sip * 0.5;
    } else {
      rig.rightArm.rotation.x = -0.04;
    }
    rig.head.rotation.y = Math.sin(elapsed * 0.75 + phaseOffset) * 0.28;
    rig.head.rotation.x = 0;
  }
}
