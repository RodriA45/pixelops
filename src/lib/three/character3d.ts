import * as THREE from 'three';
import type { AgentStatus, AvatarId, SceneId } from '@/lib/types';

export interface Character3DPalette {
  skin: number;
  hair: number;
  shirt: number;
  accent: number;
  pants: number;
  shoes: number;
  glasses?: boolean;
  hairStyle: 'long' | 'short' | 'bun' | 'glasses_short' | 'waves' | 'curly';
}

export const CHAR_3D_PALETTES: Record<AvatarId, Character3DPalette> = {
  cobalt: {
    skin: 0xf1c2a0,
    hair: 0x3b2417,
    shirt: 0x2563eb,
    accent: 0xffffff,
    pants: 0x1e293b,
    shoes: 0x111827,
    hairStyle: 'long',
  },
  emerald: {
    skin: 0xebb995,
    hair: 0x4b2e1b,
    shirt: 0x2e7d52,
    accent: 0x1f5c3b,
    pants: 0x272b33,
    shoes: 0x1f1d1b,
    hairStyle: 'short',
  },
  amber: {
    skin: 0xf6cbb0,
    hair: 0x8b4513,
    shirt: 0xc2832a,
    accent: 0xe5e0d5,
    pants: 0x1e3a5f,
    shoes: 0x6b4423,
    glasses: true,
    hairStyle: 'bun',
  },
  violet: {
    skin: 0xeac09f,
    hair: 0x18181b,
    shirt: 0x6d5fa8,
    accent: 0x475569,
    pants: 0x1e2430,
    shoes: 0x111827,
    glasses: true,
    hairStyle: 'glasses_short',
  },
  rose: {
    skin: 0xf3c5a6,
    hair: 0x63321e,
    shirt: 0xb85b6a,
    accent: 0xffffff,
    pants: 0x374151,
    shoes: 0x1f2937,
    hairStyle: 'waves',
  },
  slate: {
    skin: 0x7c4a32,
    hair: 0x18181b,
    shirt: 0x4f7482,
    accent: 0x334155,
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
  coffeeCup: THREE.Group;
  folderProp: THREE.Mesh;
  selectionRing: THREE.Mesh;
  statusHalo: THREE.Mesh;
}

/**
 * Builds an articulated 3D character rig with hinged arms, legs, sculpted hair,
 * expressive eyes, optional glasses, and toggleable coffee mug / handoff folder props.
 * In `loft` ("Maqueta 3D"), automatically styles the head & hands in charming toy-brick style!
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

  const mat = (color: number, roughness = 0.65, metalness = 0.05) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });

  const skinMat = mat(isToyBrick ? 0xf7c948 : pal.skin, 0.55);
  const hairMat = mat(pal.hair, 0.72);
  const shirtMat = mat(pal.shirt, 0.6);
  const accentMat = mat(pal.accent, 0.6);
  const pantsMat = mat(pal.pants, 0.75);
  const shoeMat = mat(pal.shoes, 0.5);
  const eyeMat = mat(0x111827, 0.2);

  // Floor Selection Ring
  const ringGeo = new THREE.RingGeometry(0.46, 0.58, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x0a84ff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  const selectionRing = new THREE.Mesh(ringGeo, ringMat);
  selectionRing.rotation.x = -Math.PI / 2;
  selectionRing.position.y = 0.03;
  root.add(selectionRing);

  // Subtle status pulse halo around feet
  const haloGeo = new THREE.RingGeometry(0.32, 0.44, 32);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0x30d158,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
  });
  const statusHalo = new THREE.Mesh(haloGeo, haloMat);
  statusHalo.rotation.x = -Math.PI / 2;
  statusHalo.position.y = 0.025;
  root.add(statusHalo);

  const body = new THREE.Group();
  root.add(body);

  // Legs pivoted at hip height (y = 0.68)
  const makeLeg = (xOff: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 0.68, 0);

    const legGeo = isToyBrick
      ? new THREE.BoxGeometry(0.21, 0.56, 0.22)
      : new THREE.BoxGeometry(0.18, 0.58, 0.20);
    const legMesh = new THREE.Mesh(legGeo, pantsMat);
    legMesh.position.y = -0.29;
    legMesh.castShadow = true;
    pivot.add(legMesh);

    const shoeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.12, 0.28), shoeMat);
    shoeMesh.position.set(0, -0.61, 0.04);
    shoeMesh.castShadow = true;
    pivot.add(shoeMesh);

    return pivot;
  };

  const leftLeg = makeLeg(-0.13);
  const rightLeg = makeLeg(0.13);
  body.add(leftLeg, rightLeg);

  // Torso (y = 0.68..1.32)
  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(isToyBrick ? 0.52 : 0.48, 0.62, 0.28),
    shirtMat
  );
  torso.position.y = 0.99;
  torso.castShadow = true;
  torso.receiveShadow = true;
  body.add(torso);

  // Inner shirt / collar accent on chest (+Z is forward)
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.03), accentMat);
  collar.position.set(0, 1.07, 0.14);
  body.add(collar);

  // Arms pivoted at shoulder (y = 1.24)
  const makeArm = (xOff: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(xOff, 1.24, 0);

    const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.44, 0.16), shirtMat);
    sleeve.position.y = -0.20;
    sleeve.castShadow = true;
    pivot.add(sleeve);

    const hand = new THREE.Mesh(
      isToyBrick ? new THREE.CylinderGeometry(0.08, 0.08, 0.11, 10) : new THREE.BoxGeometry(0.12, 0.12, 0.12),
      skinMat
    );
    hand.position.y = -0.46;
    hand.castShadow = true;
    pivot.add(hand);

    return pivot;
  };

  const leftArm = makeArm(-0.33);
  const rightArm = makeArm(0.33);
  body.add(leftArm, rightArm);

  // Coffee cup attached to right hand (hidden unless on coffee break)
  const coffeeCup = new THREE.Group();
  const cupBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.055, 0.14, 12),
    mat(0xf8fafc, 0.3)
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

  // Deliverable golden folder prop carried during handoff
  const folderProp = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.24, 0.06),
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

  const headMesh = new THREE.Mesh(
    isToyBrick
      ? new THREE.CylinderGeometry(0.22, 0.22, 0.38, 16)
      : new THREE.SphereGeometry(0.24, 18, 16),
    skinMat
  );
  headMesh.position.y = 0.22;
  headMesh.castShadow = true;
  head.add(headMesh);

  if (isToyBrick) {
    // Classic toy-brick top head stud
    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 12), skinMat);
    stud.position.y = 0.44;
    head.add(stud);
  }

  // Expressive Eyes (+Z forward)
  const leftEye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMat);
  leftEye.position.set(-0.085, 0.23, 0.21);
  const rightEye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMat);
  rightEye.position.set(0.085, 0.23, 0.21);
  head.add(leftEye, rightEye);

  // Optional Glasses
  if (pal.glasses) {
    const frameMat = mat(0x1e293b, 0.3, 0.4);
    const lRim = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.011, 6, 14), frameMat);
    lRim.position.set(-0.085, 0.23, 0.235);
    const rRim = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.011, 6, 14), frameMat);
    rRim.position.set(0.085, 0.23, 0.235);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.015), frameMat);
    bridge.position.set(0, 0.235, 0.235);
    head.add(lRim, rRim, bridge);
  }

  // Sculpted Hair by Style
  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.255, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairMat
  );
  cap.position.y = 0.24;
  cap.castShadow = true;
  head.add(cap);

  if (pal.hairStyle === 'long' || pal.hairStyle === 'waves') {
    const backHair = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.38, 0.16), hairMat);
    backHair.position.set(0, 0.12, -0.14);
    backHair.castShadow = true;
    head.add(backHair);
  } else if (pal.hairStyle === 'bun') {
    const bun = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), hairMat);
    bun.position.set(0, 0.44, -0.14);
    bun.castShadow = true;
    head.add(bun);
  } else if (pal.hairStyle === 'curly') {
    for (let i = 0; i < 6; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), hairMat);
      const ang = (i / 6) * Math.PI * 2;
      puff.position.set(Math.cos(ang) * 0.14, 0.42 + (i % 2) * 0.03, Math.sin(ang) * 0.13);
      head.add(puff);
    }
  }

  // Propagate agentId userData to all child meshes for instant raycasting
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
  const { elapsed, phaseOffset, walkCycle, isMoving, isSeated, status, hasCoffee, isSelected, isHovered } = p;

  // Selection ring & status halo
  const selMat = rig.selectionRing.material as THREE.MeshBasicMaterial;
  selMat.opacity = isSelected ? 0.92 : isHovered ? 0.5 : 0;
  selMat.color.setHex(isSelected ? 0x0a84ff : 0xffffff);

  const haloMat = rig.statusHalo.material as THREE.MeshBasicMaterial;
  if (status === 'working') {
    haloMat.color.setHex(0x38bdf8);
    haloMat.opacity = 0.35 + 0.25 * Math.sin(elapsed * 5);
  } else if (status === 'waiting_approval') {
    haloMat.color.setHex(0xfbbf24);
    haloMat.opacity = 0.45 + 0.35 * Math.sin(elapsed * 6);
  } else if (status === 'completed') {
    haloMat.color.setHex(0x30d158);
    haloMat.opacity = 0.6;
  } else if (status === 'error') {
    haloMat.color.setHex(0xef4444);
    haloMat.opacity = 0.65;
  } else {
    haloMat.opacity = 0;
  }

  rig.coffeeCup.visible = hasCoffee && !isMoving && !isSeated && status === 'idle';
  rig.folderProp.visible = status === 'handoff';

  if (isMoving) {
    // True articulated 3D walking stride!
    const swing = Math.sin(walkCycle);
    rig.body.position.y = Math.abs(swing) * 0.055;
    rig.body.rotation.x = 0.06;
    rig.leftLeg.rotation.x = swing * 0.65;
    rig.rightLeg.rotation.x = -swing * 0.65;

    rig.leftArm.rotation.x = -swing * 0.52;
    rig.rightArm.rotation.x = status === 'handoff' ? -0.95 : swing * 0.52;
    rig.leftArm.rotation.z = 0.06;
    rig.rightArm.rotation.z = -0.06;
    rig.head.rotation.y = Math.sin(walkCycle * 0.5) * 0.08;
    rig.head.rotation.x = 0;
  } else if (isSeated) {
    // Seated cleanly on 3D swivel chair or lounge sofa
    rig.body.position.y = -0.22;
    rig.leftLeg.rotation.x = -Math.PI * 0.46;
    rig.rightLeg.rotation.x = -Math.PI * 0.46;

    if (status === 'working') {
      // Energetic visible typing at the 3D keyboard!
      rig.body.rotation.x = 0.11;
      const t = elapsed * 16 + phaseOffset;
      rig.leftArm.rotation.x = -1.12 + Math.sin(t) * 0.14;
      rig.rightArm.rotation.x = -1.12 + Math.cos(t * 1.15) * 0.14;
      rig.leftArm.rotation.z = -0.14;
      rig.rightArm.rotation.z = 0.14;
      // Scanning between dual monitors
      rig.head.rotation.y = Math.sin(elapsed * 1.8 + phaseOffset) * 0.24;
      rig.head.rotation.x = 0.08 + Math.sin(t * 0.25) * 0.04;
    } else if (status === 'waiting_approval') {
      // Raise right hand gently to signal human review!
      rig.body.rotation.x = 0.04;
      rig.leftArm.rotation.x = -0.85;
      rig.rightArm.rotation.x = -2.1 + Math.sin(elapsed * 4) * 0.18;
      rig.leftArm.rotation.z = 0.05;
      rig.rightArm.rotation.z = -0.2;
      rig.head.rotation.y = Math.sin(elapsed * 2.2) * 0.25;
      rig.head.rotation.x = -0.08;
    } else if (status === 'completed') {
      // Cheer with both arms up briefly!
      rig.body.position.y = -0.20 + Math.abs(Math.sin(elapsed * 8)) * 0.08;
      rig.body.rotation.x = 0;
      rig.leftArm.rotation.x = -2.4;
      rig.rightArm.rotation.x = -2.4;
      rig.leftArm.rotation.z = 0.35;
      rig.rightArm.rotation.z = -0.35;
      rig.head.rotation.y = 0;
      rig.head.rotation.x = -0.1;
    } else {
      // Relaxed seated posture
      rig.body.rotation.x = 0.04;
      rig.leftArm.rotation.x = -0.78;
      rig.rightArm.rotation.x = -0.78;
      rig.leftArm.rotation.z = -0.08;
      rig.rightArm.rotation.z = 0.08;
      rig.head.rotation.y = Math.sin(elapsed * 0.9 + phaseOffset) * 0.18;
      rig.head.rotation.x = 0.03;
    }
  } else {
    // Standing idle in lounge / coffee / whiteboard
    const breathe = Math.sin(elapsed * 2.1 + phaseOffset);
    rig.body.position.y = breathe * 0.015;
    rig.body.rotation.x = 0;
    rig.leftLeg.rotation.x = 0;
    rig.rightLeg.rotation.x = 0;
    rig.leftArm.rotation.x = 0.04;
    rig.leftArm.rotation.z = 0.08;
    rig.rightArm.rotation.z = -0.08;

    if (hasCoffee) {
      // Sipping coffee motion
      const sip = Math.max(0, Math.sin(elapsed * 0.9 + phaseOffset) - 0.55) * 1.4;
      rig.rightArm.rotation.x = -0.78 - sip * 0.5;
    } else {
      rig.rightArm.rotation.x = -0.04;
    }
    rig.head.rotation.y = Math.sin(elapsed * 0.75 + phaseOffset) * 0.32;
    rig.head.rotation.x = 0;
  }
}
