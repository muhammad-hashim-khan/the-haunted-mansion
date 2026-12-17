import * as THREE from 'three';
import { MansionMaterials } from './textures';
import { InteractableTarget } from '../types/game';

export interface BoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  enabled: boolean;
}

export interface WalkableZone {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  yStart: number;
  yEnd: number;
  slopeAxis?: 'x' | 'z';
  areaName: string;
}

export interface DoorObject {
  id: string;
  pivot: THREE.Group;
  collider: BoxCollider;
  isOpen: boolean;
  locked: boolean;
  requiredKeyId?: string;
  targetAngle: number;
  currentAngle: number;
  openAngle: number;
  isSliding?: boolean;
  slideAxis?: 'x' | 'z';
  closedPos?: number;
  openOffset?: number;
  interactMesh: THREE.Mesh;
}

export interface LightSwitchObject {
  id: string;
  lever: THREE.Mesh;
  isOn: boolean;
  linkedLightIndices: number[];
  interactMesh: THREE.Mesh;
}

export interface CabinetObject {
  id: string;
  doorPivot: THREE.Group;
  isOpen: boolean;
  searched: boolean;
  isDrawer?: boolean;
  rewardItem?: 'battery' | 'empty';
  interactMesh: THREE.Mesh;
}

export interface SwayingCurtain {
  mesh: THREE.Mesh;
  baseRotZ: number;
  seed: number;
  brokenWindow: boolean;
}

export interface InteractableObject {
  mesh: THREE.Object3D;
  target: InteractableTarget;
  hideViewPos?: THREE.Vector3;
  hideLookDir?: THREE.Vector3;
  exitPos?: THREE.Vector3;
  doorRef?: DoorObject;
  collectGroup?: THREE.Object3D;
  lightSwitchRef?: LightSwitchObject;
  cabinetRef?: CabinetObject;
}

export interface FlickerLight {
  light: THREE.PointLight;
  bulbMat?: THREE.MeshStandardMaterial;
  baseIntensity: number;
  seed: number;
  labOnly?: boolean;
  userEnabled: boolean;
  surgeTimer?: number;
}

export interface HangingFixture {
  group: THREE.Group;
  seed: number;
}

export interface WaypointNode {
  id: string;
  pos: THREE.Vector3;
  neighbors: string[];
  requiresDoorId?: string;
}

export interface HidingSpotNode {
  id: string;
  exitPos: THREE.Vector3;
  wardrobePos: THREE.Vector3;
}

export interface BuiltMansion {
  root: THREE.Group;
  colliders: BoxCollider[];
  slabOccluders: BoxCollider[];
  walkableZones: WalkableZone[];
  doors: Map<string, DoorObject>;
  lightSwitches: LightSwitchObject[];
  cabinets: CabinetObject[];
  swayingCurtains: SwayingCurtain[];
  hangingFixtures: HangingFixture[];
  hidingSpots: HidingSpotNode[];
  interactables: InteractableObject[];
  raycastMeshes: THREE.Object3D[];
  flickerLights: FlickerLight[];
  ambientMoonLights: THREE.PointLight[];
  waypoints: Map<string, WaypointNode>;
  dustParticles: THREE.Points;
  rainParticles: THREE.Points;
  sparkParticles: THREE.Points;
  spiritParticles: THREE.Points;
  smokeParticles: THREE.Points;
  mirrorGhostMesh: THREE.Mesh;
  fallingPainting: THREE.Group;
  fallingBottle: THREE.Group;
  slidingChair: THREE.Group;
  secretCompartmentDoor: THREE.Mesh;
  libraryDrawerMesh: THREE.Mesh;
  exitBeaconLight: THREE.PointLight;
  dispose: () => void;
}

export function buildMansion(
  mats: MansionMaterials,
  difficulty: 'easy' | 'normal' | 'hard'
): BuiltMansion {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const colliders: BoxCollider[] = [];
  const slabOccluders: BoxCollider[] = [];
  const walkableZones: WalkableZone[] = [];
  const doors = new Map<string, DoorObject>();
  const lightSwitches: LightSwitchObject[] = [];
  const cabinets: CabinetObject[] = [];
  const swayingCurtains: SwayingCurtain[] = [];
  const hangingFixtures: HangingFixture[] = [];
  const hidingSpots: HidingSpotNode[] = [];
  const interactables: InteractableObject[] = [];
  const raycastMeshes: THREE.Object3D[] = [];
  const flickerLights: FlickerLight[] = [];
  const ambientMoonLights: THREE.PointLight[] = [];
  const waypoints = new Map<string, WaypointNode>();
  const extraMaterials: THREE.Material[] = [];
  const trackMat = <T extends THREE.Material>(m: T): T => {
    extraMaterials.push(m);
    return m;
  };

  // Shared geometries & materials for repeating props (cuts GPU memory & draw setup overhead)
  const hitProxyMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));
  const hitProxyGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.32, 0.45));
  const batteryBodyGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.18, 10));
  const batteryCapGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 8));
  const batteryBandGeo = trackGeo(new THREE.CylinderGeometry(0.057, 0.057, 0.08, 10));
  const batteryBandMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1a4731, roughness: 0.4 }));
  const paperGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.015, 0.36));
  const waxSealGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 8));
  const waxSealMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c1414, roughness: 0.5 }));
  const keyRingGeo = trackGeo(new THREE.TorusGeometry(0.045, 0.012, 8, 14));
  const keyShaftGeo = trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 8));
  const keyTeethGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.01, 0.035));
  const sconceBaseGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.08, 0.14, 10));
  const sconceShadeGeo = trackGeo(new THREE.ConeGeometry(0.22, 0.2, 10, 1, true));
  const sconceBulbGeo = trackGeo(new THREE.SphereGeometry(0.06, 8, 8));
  const switchPlateGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.28, 0.04));
  const switchLeverGeo = trackGeo(new THREE.BoxGeometry(0.04, 0.09, 0.06));
  const cabBodyGeo = trackGeo(new THREE.BoxGeometry(0.95, 1.15, 0.55));
  const cabDoorGeo = trackGeo(new THREE.BoxGeometry(0.88, 1.0, 0.05));
  const cabKnobGeo = trackGeo(new THREE.SphereGeometry(0.03, 8, 8));
  const wardrobeBodyGeo = trackGeo(new THREE.BoxGeometry(1.3, 2.35, 0.78));
  const wardrobeCrownGeo = trackGeo(new THREE.BoxGeometry(1.42, 0.14, 0.86));
  const wardrobeDoorGeo = trackGeo(new THREE.BoxGeometry(0.58, 2.05, 0.05));
  const wardrobeHandleGeo = trackGeo(new THREE.SphereGeometry(0.035, 8, 8));
  const cobwebGeo = trackGeo(new THREE.PlaneGeometry(1.15, 1.15));
  const clockFaceMat = trackMat(new THREE.MeshStandardMaterial({ map: mats.clockFaceTexture }));

  const addCollider = (
    id: string,
    minX: number,
    maxX: number,
    minY: number,
    maxY: number,
    minZ: number,
    maxZ: number,
    enabled = true
  ): BoxCollider => {
    const c: BoxCollider = { id, minX, maxX, minY, maxY, minZ, maxZ, enabled };
    colliders.push(c);
    return c;
  };

  const addBox = (
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: THREE.Material,
    collide = true,
    id = 'wall',
    castShadow = false,
    receiveShadow = true
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    root.add(mesh);
    if (collide) {
      addCollider(id, x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2);
    }
    return mesh;
  };

  const addSlabWithCutouts = (
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    yTop: number,
    thickness: number,
    topMat: THREE.Material,
    bottomMat: THREE.Material,
    holes: { minX: number; maxX: number; minZ: number; maxZ: number }[]
  ) => {
    const xs = Array.from(new Set([minX, maxX, ...holes.flatMap((h) => [h.minX, h.maxX])])).sort((a, b) => a - b);
    const zs = Array.from(new Set([minZ, maxZ, ...holes.flatMap((h) => [h.minZ, h.maxZ])])).sort((a, b) => a - b);

    for (let xi = 0; xi < xs.length - 1; xi++) {
      for (let zi = 0; zi < zs.length - 1; zi++) {
        const cx0 = xs[xi];
        const cx1 = xs[xi + 1];
        const cz0 = zs[zi];
        const cz1 = zs[zi + 1];
        const midX = (cx0 + cx1) / 2;
        const midZ = (cz0 + cz1) / 2;
        const inHole = holes.some((h) => midX > h.minX && midX < h.maxX && midZ > h.minZ && midZ < h.maxZ);
        if (inHole) continue;

        const w = cx1 - cx0;
        const d = cz1 - cz0;
        if (w < 0.05 || d < 0.05) continue;

        const topMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, thickness / 2, d)), topMat);
        topMesh.position.set(midX, yTop - thickness / 4, midZ);
        topMesh.receiveShadow = true;
        root.add(topMesh);

        const botMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, thickness / 2, d)), bottomMat);
        botMesh.position.set(midX, yTop - (thickness * 3) / 4, midZ);
        root.add(botMesh);

        slabOccluders.push({
          id: 'slab',
          minX: cx0,
          maxX: cx1,
          minY: yTop - thickness,
          maxY: yTop,
          minZ: cz0,
          maxZ: cz1,
          enabled: true,
        });
      }
    }
  };

  interface WallOpening {
    start: number;
    end: number;
    height: number; // top Y relative to yBase
    yLow?: number; // bottom Y relative to yBase (for windows)
  }

  const addWallWithOpenings = (
    axis: 'x' | 'z',
    fixedCoord: number,
    start: number,
    end: number,
    yBase: number,
    height: number,
    thickness: number,
    mat: THREE.Material,
    openings: WallOpening[] = []
  ) => {
    const sorted = [...openings].sort((a, b) => a.start - b.start);
    let cursor = start;

    for (const op of sorted) {
      if (op.start > cursor) {
        const len = op.start - cursor;
        const mid = cursor + len / 2;
        if (axis === 'z') {
          addBox(len, height, thickness, mid, yBase + height / 2, fixedCoord, mat, true, 'wall', true);
        } else {
          addBox(thickness, height, len, fixedCoord, yBase + height / 2, mid, mat, true, 'wall', true);
        }
      }
      const opLen = op.end - op.start;
      const opMid = op.start + opLen / 2;
      const yLow = op.yLow ?? 0;

      // Sill below window if yLow > 0
      if (yLow > 0.05) {
        if (axis === 'z') {
          addBox(opLen, yLow, thickness, opMid, yBase + yLow / 2, fixedCoord, mat, true, 'wall');
        } else {
          addBox(thickness, yLow, opLen, fixedCoord, yBase + yLow / 2, opMid, mat, true, 'wall');
        }
      }

      // Header above opening
      const headerH = height - op.height;
      if (headerH > 0.08) {
        if (axis === 'z') {
          addBox(opLen, headerH, thickness, opMid, yBase + op.height + headerH / 2, fixedCoord, mat, true, 'wall');
        } else {
          addBox(thickness, headerH, opLen, fixedCoord, yBase + op.height + headerH / 2, opMid, mat, true, 'wall');
        }
      }
      cursor = op.end;
    }

    if (cursor < end) {
      const len = end - cursor;
      const mid = cursor + len / 2;
      if (axis === 'z') {
        addBox(len, height, thickness, mid, yBase + height / 2, fixedCoord, mat, true, 'wall', true);
      } else {
        addBox(thickness, height, len, fixedCoord, yBase + height / 2, mid, mat, true, 'wall', true);
      }
    }
  };

  const addArchFrame = (
    x: number,
    yBase: number,
    z: number,
    orientation: 'x' | 'z',
    width: number,
    height: number,
    mat: THREE.Material = mats.darkWood
  ) => {
    const t = 0.14;
    const d = 0.34;
    if (orientation === 'z') {
      addBox(t, height, d, x - width / 2 + t / 2, yBase + height / 2, z, mat, false);
      addBox(t, height, d, x + width / 2 - t / 2, yBase + height / 2, z, mat, false);
      addBox(width + 0.16, t, d + 0.04, x, yBase + height + t / 2, z, mat, false);
    } else {
      addBox(d, height, t, x, yBase + height / 2, z - width / 2 + t / 2, mat, false);
      addBox(d, height, t, x, yBase + height / 2, z + width / 2 - t / 2, mat, false);
      addBox(d + 0.04, t, width + 0.16, x, yBase + height + t / 2, z, mat, false);
    }
  };

  const addWindow = (
    axis: 'x' | 'z',
    wallCoord: number,
    centerCoord: number,
    yBase: number,
    width: number,
    yLow: number,
    yHigh: number,
    inwardSign: 1 | -1,
    broken = false,
    addMoonlight = true
  ) => {
    const winH = yHigh - yLow;
    const cy = yBase + yLow + winH / 2;
    const wx = axis === 'x' ? wallCoord : centerCoord;
    const wz = axis === 'z' ? wallCoord : centerCoord;

    // Sill & Frame
    if (axis === 'z') {
      addBox(width + 0.2, 0.08, 0.45, wx, yBase + yLow, wz, mats.darkWood, false);
      addBox(width + 0.2, 0.08, 0.42, wx, yBase + yHigh, wz, mats.darkWood, false);
      addBox(0.08, winH, 0.4, wx - width / 2, cy, wz, mats.darkWood, false);
      addBox(0.08, winH, 0.4, wx + width / 2, cy, wz, mats.darkWood, false);
      addBox(0.05, winH, 0.1, wx, cy, wz, mats.darkWood, false); // vertical mullion
      addBox(width, 0.05, 0.1, wx, cy, wz, mats.darkWood, false); // horizontal mullion
    } else {
      addBox(0.45, 0.08, width + 0.2, wx, yBase + yLow, wz, mats.darkWood, false);
      addBox(0.42, 0.08, width + 0.2, wx, yBase + yHigh, wz, mats.darkWood, false);
      addBox(0.4, winH, 0.08, wx, cy, wz - width / 2, mats.darkWood, false);
      addBox(0.4, winH, 0.08, wx, cy, wz + width / 2, mats.darkWood, false);
      addBox(0.1, winH, 0.05, wx, cy, wz, mats.darkWood, false);
      addBox(0.1, 0.05, width, wx, cy, wz, mats.darkWood, false);
    }

    // Glass Pane (partially broken if broken=true)
    const paneH = broken ? winH * 0.55 : winH;
    const paneGeo = trackGeo(new THREE.PlaneGeometry(width - 0.12, paneH - 0.08));
    const pane = new THREE.Mesh(paneGeo, mats.glassWindow);
    pane.position.set(wx, broken ? yBase + yHigh - paneH / 2 : cy, wz);
    if (axis === 'x') pane.rotation.y = Math.PI / 2;
    root.add(pane);
    // Window glass collider so player stays inside
    if (axis === 'z') {
      addCollider(`win_${wx}_${wz}`, wx - width / 2, wx + width / 2, yBase + yLow, yBase + yHigh, wz - 0.2, wz + 0.2);
    } else {
      addCollider(`win_${wx}_${wz}`, wx - 0.2, wx + 0.2, yBase + yLow, yBase + yHigh, wz - width / 2, wz + width / 2);
    }

    // Swaying Velvet Curtains flanking the window inside
    const curOff = inwardSign * 0.28;
    const curGeo = trackGeo(new THREE.PlaneGeometry(0.48, winH + 0.45));
    curGeo.translate(0, -(winH + 0.45) / 2, 0); // pivot at curtain rod top
    [-1, 1].forEach((side) => {
      const cMesh = new THREE.Mesh(curGeo, mats.curtain);
      if (axis === 'z') {
        cMesh.position.set(wx + side * (width / 2 - 0.12), yBase + yHigh + 0.12, wz + curOff);
      } else {
        cMesh.position.set(wx + curOff, yBase + yHigh + 0.12, wz + side * (width / 2 - 0.12));
        cMesh.rotation.y = Math.PI / 2;
      }
      root.add(cMesh);
      swayingCurtains.push({
        mesh: cMesh,
        baseRotZ: 0,
        seed: Math.random() * 20,
        brokenWindow: broken,
      });
    });

    // Diagonal Moonlight Shaft + Cold Blue Interior Fill Light
    if (addMoonlight) {
      const beam = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(width * 0.9, 3.6)), mats.moonBeam);
      if (axis === 'z') {
        beam.position.set(wx, cy - 0.65, wz + inwardSign * 1.35);
        beam.rotation.x = inwardSign * 0.65;
      } else {
        beam.position.set(wx + inwardSign * 1.35, cy - 0.65, wz);
        beam.rotation.y = Math.PI / 2;
        beam.rotation.x = -inwardSign * 0.65;
      }
      root.add(beam);

      const moonPool = new THREE.PointLight(0x6e98d6, 0.75, 7.5, 1.8);
      if (axis === 'z') {
        moonPool.position.set(wx, yBase + 1.8, wz + inwardSign * 1.5);
      } else {
        moonPool.position.set(wx + inwardSign * 1.5, yBase + 1.8, wz);
      }
      root.add(moonPool);
      ambientMoonLights.push(moonPool);
    }
  };

  const addDoor = (
    id: string,
    x: number,
    yBase: number,
    z: number,
    orientation: 'x' | 'z',
    width: number,
    height: number,
    locked: boolean,
    requiredKeyId?: string,
    mat: THREE.Material = mats.darkWood,
    promptLabel = 'Open Door',
    isSliding = false
  ): DoorObject => {
    // Always frame the doorway cleanly (skip frame on secret hidden wall panel)
    if (!isSliding || id === 'lab_door') {
      addArchFrame(x, yBase, z, orientation, width, height, id === 'lab_door' ? mats.rustedIron : mats.darkWood);
    }

    const pivot = new THREE.Group();
    if (orientation === 'z') {
      pivot.position.set(x - width / 2, yBase, z);
    } else {
      pivot.position.set(x, yBase, z - width / 2);
    }
    root.add(pivot);

    const doorGroup = new THREE.Group();
    const panel = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(orientation === 'z' ? width : 0.12, height, orientation === 'z' ? 0.12 : width)),
      mat
    );
    panel.position.set(
      orientation === 'z' ? width / 2 : 0,
      height / 2,
      orientation === 'z' ? 0 : width / 2
    );
    panel.castShadow = true;
    panel.receiveShadow = true;
    doorGroup.add(panel);

    const knob = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.06, 10, 10)), mats.brass);
    knob.position.set(
      orientation === 'z' ? width - 0.18 : 0.08,
      1.05,
      orientation === 'z' ? 0.08 : width - 0.18
    );
    doorGroup.add(knob);
    const knob2 = knob.clone();
    knob2.position.set(
      orientation === 'z' ? width - 0.18 : -0.08,
      1.05,
      orientation === 'z' ? -0.08 : width - 0.18
    );
    doorGroup.add(knob2);

    pivot.add(doorGroup);

    const collider = addCollider(
      `door_${id}`,
      orientation === 'z' ? x - width / 2 : x - 0.15,
      orientation === 'z' ? x + width / 2 : x + 0.15,
      yBase,
      yBase + height,
      orientation === 'z' ? z - 0.15 : z - width / 2,
      orientation === 'z' ? z + 0.15 : z + width / 2,
      true
    );

    const doorObj: DoorObject = {
      id,
      pivot,
      collider,
      isOpen: false,
      locked,
      requiredKeyId,
      targetAngle: 0,
      currentAngle: 0,
      openAngle: Math.PI * 0.48,
      isSliding,
      slideAxis: orientation === 'z' ? 'x' : 'z',
      closedPos: orientation === 'z' ? x - width / 2 : z - width / 2,
      openOffset: width * 0.92,
      interactMesh: panel,
    };

    doors.set(id, doorObj);

    panel.userData.interactableIndex = interactables.length;
    raycastMeshes.push(panel);
    interactables.push({
      mesh: panel,
      doorRef: doorObj,
      target: {
        id: `door_${id}`,
        type: 'door',
        prompt: locked ? `Locked (${promptLabel})` : promptLabel,
        locked,
        requiredKeyId,
        isOpen: false,
      },
    });

    return doorObj;
  };

  const registerInteractable = (
    mesh: THREE.Object3D,
    target: InteractableTarget,
    extra?: Partial<InteractableObject>
  ) => {
    mesh.userData.interactableIndex = interactables.length;
    raycastMeshes.push(mesh);
    interactables.push({ mesh, target, ...extra });
  };

  const addFlickerLamp = (
    x: number,
    y: number,
    z: number,
    color = 0xffb366,
    intensity = 1.6,
    labOnly = false
  ): number => {
    const sconce = new THREE.Group();
    sconce.position.set(x, y, z);
    const base = new THREE.Mesh(sconceBaseGeo, mats.rustedIron);
    const shade = new THREE.Mesh(sconceShadeGeo, mats.brass);
    shade.position.y = -0.1;
    const bulbMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffeedd,
        emissive: color,
        emissiveIntensity: labOnly ? 0 : 1.5,
      })
    );
    const bulb = new THREE.Mesh(sconceBulbGeo, bulbMat);
    bulb.position.y = -0.12;
    sconce.add(base, shade, bulb);
    root.add(sconce);

    const seed = Math.random() * 100;
    hangingFixtures.push({ group: sconce, seed });

    const light = new THREE.PointLight(color, labOnly ? 0 : intensity, 10.5, 1.8);
    light.position.set(x, y - 0.25, z);
    root.add(light);

    const idx = flickerLights.length;
    flickerLights.push({
      light,
      bulbMat,
      baseIntensity: intensity,
      seed,
      labOnly,
      userEnabled: true,
      surgeTimer: 0,
    });
    return idx;
  };

  const addLightSwitch = (
    id: string,
    x: number,
    y: number,
    z: number,
    rotY: number,
    linkedLightIndices: number[],
    roomLabel: string
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const plate = new THREE.Mesh(switchPlateGeo, mats.brass);
    const lever = new THREE.Mesh(switchLeverGeo, mats.rustedIron);
    lever.position.z = 0.03;
    lever.rotation.x = -0.35;
    g.add(plate, lever);
    root.add(g);

    const swObj: LightSwitchObject = {
      id,
      lever,
      isOn: true,
      linkedLightIndices,
      interactMesh: plate,
    };
    lightSwitches.push(swObj);

    registerInteractable(
      plate,
      {
        id: `switch_${id}`,
        type: 'light_switch',
        prompt: `Turn OFF ${roomLabel} Light`,
      },
      { lightSwitchRef: swObj }
    );
  };

  const addSearchableCabinet = (
    id: string,
    x: number,
    yBase: number,
    z: number,
    rotY: number,
    rewardItem: 'battery' | 'empty',
    label = 'Cabinet'
  ) => {
    const g = new THREE.Group();
    g.position.set(x, yBase, z);
    g.rotation.y = rotY;

    const body = new THREE.Mesh(cabBodyGeo, mats.darkWood);
    body.position.y = 0.575;
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.44, 0.575, 0.29);
    const doorMesh = new THREE.Mesh(cabDoorGeo, mats.woodFloor);
    doorMesh.position.x = 0.44;
    const knob = new THREE.Mesh(cabKnobGeo, mats.brass);
    knob.position.set(0.78, 0, 0.04);
    doorPivot.add(doorMesh, knob);
    g.add(body, doorPivot);
    root.add(g);

    const isZ = Math.abs(Math.sin(rotY)) < 0.7;
    const hw = isZ ? 0.5 : 0.3;
    const hd = isZ ? 0.3 : 0.5;
    addCollider(`cab_${id}`, x - hw, x + hw, yBase, yBase + 1.2, z - hd, z + hd);

    const cabObj: CabinetObject = {
      id,
      doorPivot,
      isOpen: false,
      searched: false,
      rewardItem,
      interactMesh: doorMesh,
    };
    cabinets.push(cabObj);

    registerInteractable(
      doorMesh,
      { id, type: 'cabinet', prompt: `Search ${label}` },
      { cabinetRef: cabObj }
    );
  };

  const addCollectibleItem = (
    worldId: string,
    itemId: string,
    x: number,
    y: number,
    z: number,
    prompt: string,
    kind: 'item' | 'document' = 'item'
  ) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);

    if (itemId.includes('battery')) {
      const body = new THREE.Mesh(batteryBodyGeo, mats.brass);
      const cap = new THREE.Mesh(batteryCapGeo, mats.rustedIron);
      cap.position.y = 0.1;
      const band = new THREE.Mesh(batteryBandGeo, batteryBandMat);
      g.add(body, cap, band);
    } else if (kind === 'document' || itemId.includes('letter') || itemId.includes('clue') || itemId.includes('evidence') || itemId.includes('photo')) {
      const page = new THREE.Mesh(paperGeo, mats.paperNote);
      page.rotation.y = (Math.random() - 0.5) * 0.4;
      const seal = new THREE.Mesh(waxSealGeo, waxSealMat);
      seal.position.set(0.06, 0.01, 0.08);
      g.add(page, seal);
    } else {
      const ring = new THREE.Mesh(keyRingGeo, mats.brass);
      ring.rotation.x = Math.PI / 2;
      const shaft = new THREE.Mesh(keyShaftGeo, mats.brass);
      shaft.rotation.z = Math.PI / 2;
      shaft.position.x = 0.1;
      const teeth = new THREE.Mesh(keyTeethGeo, mats.brass);
      teeth.position.set(0.16, 0, 0.02);
      g.add(ring, shaft, teeth);
    }

    const hitProxy = new THREE.Mesh(hitProxyGeo, hitProxyMat);
    hitProxy.position.y = 0.08;
    g.add(hitProxy);
    root.add(g);

    registerInteractable(
      hitProxy,
      {
        id: worldId,
        type: kind,
        prompt,
        itemId,
        documentId: itemId,
      },
      { collectGroup: g }
    );
  };

  const addWardrobe = (
    id: string,
    x: number,
    yBase: number,
    z: number,
    rotY: number
  ) => {
    const g = new THREE.Group();
    g.position.set(x, yBase, z);
    g.rotation.y = rotY;

    const body = new THREE.Mesh(wardrobeBodyGeo, mats.darkWood);
    body.position.y = 1.175;
    body.castShadow = true;
    body.receiveShadow = true;
    const crown = new THREE.Mesh(wardrobeCrownGeo, mats.darkWood);
    crown.position.y = 2.38;
    const doorL = new THREE.Mesh(wardrobeDoorGeo, mats.woodFloor);
    doorL.position.set(-0.31, 1.12, 0.4);
    const doorR = new THREE.Mesh(wardrobeDoorGeo, mats.woodFloor);
    doorR.position.set(0.31, 1.12, 0.4);
    const handleL = new THREE.Mesh(wardrobeHandleGeo, mats.brass);
    handleL.position.set(-0.07, 1.12, 0.44);
    const handleR = handleL.clone();
    handleR.position.set(0.07, 1.12, 0.44);

    g.add(body, crown, doorL, doorR, handleL, handleR);
    root.add(g);

    const isZ = Math.abs(Math.sin(rotY)) < 0.7;
    const hw = isZ ? 0.68 : 0.42;
    const hd = isZ ? 0.42 : 0.68;
    addCollider(`wardrobe_${id}`, x - hw, x + hw, yBase, yBase + 2.4, z - hd, z + hd);

    const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
    const hideViewPos = new THREE.Vector3(x, yBase + 1.45, z).addScaledVector(forward, 0.12);
    const exitPos = new THREE.Vector3(x, yBase, z).addScaledVector(forward, 1.25);

    hidingSpots.push({
      id,
      exitPos: exitPos.clone(),
      wardrobePos: new THREE.Vector3(x, yBase, z),
    });

    registerInteractable(
      body,
      { id, type: 'hide', prompt: 'Hide Inside Wardrobe' },
      { hideViewPos, hideLookDir: forward, exitPos }
    );
  };

  const addBed = (x: number, yBase: number, z: number, rotY: number, isChild = false) => {
    const g = new THREE.Group();
    g.position.set(x, yBase, z);
    g.rotation.y = rotY;
    const w = isChild ? 1.15 : 1.7;
    const l = isChild ? 1.9 : 2.3;
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.42, l)), mats.darkWood);
    frame.position.y = 0.25;
    const headboard = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 1.15, 0.12)), mats.darkWood);
    headboard.position.set(0, 0.6, -l / 2 + 0.06);
    const mattress = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w - 0.1, 0.28, l - 0.15)), mats.fabricBed);
    mattress.position.y = 0.56;
    const pillow = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w * 0.6, 0.14, 0.36)), mats.paperNote);
    pillow.position.set(0, 0.75, -l / 2 + 0.35);
    g.add(frame, headboard, mattress, pillow);
    root.add(g);
    const isZ = Math.abs(Math.sin(rotY)) < 0.7;
    addCollider(`bed_${x}_${z}`, x - (isZ ? w / 2 : l / 2), x + (isZ ? w / 2 : l / 2), yBase, yBase + 1.1, z - (isZ ? l / 2 : w / 2), z + (isZ ? l / 2 : w / 2));
  };

  const addTable = (x: number, yBase: number, z: number, w = 2.0, d = 1.1, h = 0.8) => {
    const g = new THREE.Group();
    g.position.set(x, yBase, z);
    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, 0.08, d)), mats.darkWood);
    top.position.y = h;
    top.castShadow = true;
    top.receiveShadow = true;
    g.add(top);
    const legGeo = trackGeo(new THREE.BoxGeometry(0.1, h, 0.1));
    [
      [-w / 2 + 0.1, -d / 2 + 0.1],
      [w / 2 - 0.1, -d / 2 + 0.1],
      [-w / 2 + 0.1, d / 2 - 0.1],
      [w / 2 - 0.1, d / 2 - 0.1],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, mats.darkWood);
      leg.position.set(lx, h / 2, lz);
      g.add(leg);
    });
    root.add(g);
    addCollider(`table_${x}_${z}`, x - w / 2, x + w / 2, yBase, yBase + h + 0.05, z - d / 2, z + d / 2);
    return g;
  };

  const addChair = (x: number, yBase: number, z: number, rotY = 0, isArmchair = false) => {
    const g = new THREE.Group();
    g.position.set(x, yBase, z);
    g.rotation.y = rotY;
    const mat = isArmchair ? mats.fabricBed : mats.darkWood;
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(isArmchair ? 0.78 : 0.52, 0.1, isArmchair ? 0.78 : 0.52)), mat);
    seat.position.y = 0.45;
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(isArmchair ? 0.78 : 0.52, 0.65, 0.1)), mat);
    back.position.set(0, 0.78, -(isArmchair ? 0.34 : 0.21));
    const legs = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.4, 0.42)), mats.darkWood);
    legs.position.y = 0.2;
    g.add(seat, back, legs);
    if (isArmchair) {
      const armL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.3, 0.74)), mat);
      armL.position.set(-0.34, 0.6, 0);
      const armR = armL.clone();
      armR.position.x = 0.34;
      g.add(armL, armR);
    }
    root.add(g);
    addCollider(`chair_${x}_${z}`, x - 0.36, x + 0.36, yBase, yBase + 1.0, z - 0.36, z + 0.36);
  };

  const addCobweb = (x: number, y: number, z: number, rotY = 0) => {
    const web = new THREE.Mesh(cobwebGeo, mats.cobweb);
    web.position.set(x, y, z);
    web.rotation.y = rotY;
    root.add(web);
  };

  // =========================================================================
  // 1. AREA 1: EXTERIOR GROUNDS & FOREST (y = 0)
  // =========================================================================
  const groundMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(180, 180)), mats.forestGround);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.receiveShadow = true;
  root.add(groundMesh);

  walkableZones.push({
    id: 'exterior_garden',
    minX: -32,
    maxX: 32,
    minZ: 14.3, // Clean boundary with porch_steps at z = 14.3
    maxZ: 34,
    yStart: 0,
    yEnd: 0,
    areaName: 'Mansion Grounds',
  });

  const pathMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.4, 0.06, 18)), mats.stonePath);
  pathMesh.position.set(0, 0.02, 23);
  pathMesh.receiveShadow = true;
  root.add(pathMesh);

  for (let s = 0; s < 4; s++) {
    const stepY = 0.08 * (s + 1);
    const stepZ = 14.0 - s * 0.45;
    addBox(4.8, stepY, 0.5, 0, stepY / 2, stepZ, mats.exteriorStone, false);
  }
  addBox(7.2, 0.35, 1.8, 0, 0.175, 12.6, mats.exteriorStone, false);
  walkableZones.push({
    id: 'porch_steps',
    minX: -2.4,
    maxX: 2.4,
    minZ: 11.8,
    maxZ: 14.3,
    yStart: 0.35,
    yEnd: 0.0,
    slopeAxis: 'z',
    areaName: 'Front Porch',
  });
  addBox(0.45, 4.2, 0.45, -2.6, 2.3, 13.2, mats.exteriorStone, true, 'porch_pillar_l', true);
  addBox(0.45, 4.2, 0.45, 2.6, 2.3, 13.2, mats.exteriorStone, true, 'porch_pillar_r', true);
  addBox(6.6, 0.4, 2.1, 0, 4.3, 12.7, mats.roofSlate, false);

  addFlickerLamp(-2.1, 3.1, 13.0, 0xffaa55, 2.2);
  addFlickerLamp(2.1, 3.1, 13.0, 0xffaa55, 2.2);

  addBox(22, 2.2, 0.25, -13.5, 1.1, 27, mats.rustedIron, true, 'fence_l');
  addBox(22, 2.2, 0.25, 13.5, 1.1, 27, mats.rustedIron, true, 'fence_r');
  addBox(0.8, 3.1, 0.8, -2.4, 1.55, 27, mats.exteriorStone, true, 'gate_pl');
  addBox(0.8, 3.1, 0.8, 2.4, 1.55, 27, mats.exteriorStone, true, 'gate_pr');
  const gateWingL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 2.3, 0.12)), mats.rustedIron);
  gateWingL.position.set(-2.3, 1.2, 26.1);
  gateWingL.rotation.y = Math.PI * 0.45;
  root.add(gateWingL);
  const gateWingR = gateWingL.clone();
  gateWingR.position.set(2.3, 1.2, 26.1);
  gateWingR.rotation.y = -Math.PI * 0.45;
  root.add(gateWingR);

  // Broken Fountain
  const fountainGroup = new THREE.Group();
  fountainGroup.position.set(-6.5, 0, 20.5);
  const basinPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(2.1, 0),
    new THREE.Vector2(2.2, 0.65),
    new THREE.Vector2(1.95, 0.65),
    new THREE.Vector2(1.85, 0.18),
    new THREE.Vector2(0.55, 0.18),
    new THREE.Vector2(0.45, 1.35),
    new THREE.Vector2(1.1, 1.55),
    new THREE.Vector2(0.25, 1.7),
    new THREE.Vector2(0.01, 2.2),
  ];
  const fountainMesh = new THREE.Mesh(trackGeo(new THREE.LatheGeometry(basinPts, 18)), mats.exteriorStone);
  fountainMesh.castShadow = true;
  fountainMesh.receiveShadow = true;
  fountainGroup.add(fountainMesh);
  root.add(fountainGroup);
  addCollider('fountain', -8.7, -4.3, 0, 2.2, 18.3, 22.7);

  const createDeadTree = (x: number, z: number, scale = 1) => {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);
    const trunk = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.22, 0.42, 5.2, 7)), mats.darkWood);
    trunk.position.y = 2.6;
    trunk.rotation.z = 0.06;
    const b1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.18, 2.8, 6)), mats.darkWood);
    b1.position.set(0.8, 4.4, 0.2);
    b1.rotation.z = -0.7;
    const b2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.07, 0.16, 2.5, 6)), mats.darkWood);
    b2.position.set(-0.7, 3.9, -0.3);
    b2.rotation.z = 0.65;
    const b3 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.12, 2.1, 5)), mats.darkWood);
    b3.position.set(0.1, 4.8, 0.7);
    b3.rotation.x = 0.65;
    tree.add(trunk, b1, b2, b3);
    root.add(tree);
  };
  createDeadTree(7.5, 20.5, 1.15);
  createDeadTree(-10.5, 17.0, 1.0);
  createDeadTree(11.5, 15.5, 1.25);

  const treeCount = 96;
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.25, 0.4, 4.5, 6));
  const pineGeo = trackGeo(new THREE.ConeGeometry(2.2, 7.5, 7));
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x0f1a12, roughness: 0.95 });
  extraMaterials.push(pineMat);
  const trunkInst = new THREE.InstancedMesh(trunkGeo, mats.darkWood, treeCount);
  const pineInst = new THREE.InstancedMesh(pineGeo, pineMat, treeCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < treeCount; i++) {
    const angle = (i / treeCount) * Math.PI * 2;
    const radius = 34 + (i % 5) * 6 + Math.random() * 5;
    const tx = Math.cos(angle) * radius;
    const tz = Math.sin(angle) * radius + 4;
    const s = 0.85 + Math.random() * 0.55;
    dummy.position.set(tx, 2.2 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.rotation.y = Math.random() * Math.PI;
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);
    dummy.position.set(tx, 6.2 * s, tz);
    dummy.updateMatrix();
    pineInst.setMatrixAt(i, dummy.matrix);
  }
  trunkInst.computeBoundingSphere();
  pineInst.computeBoundingSphere();
  root.add(trunkInst, pineInst);

  addCollider('yard_west', -32, -31.5, 0, 5, -20, 35);
  addCollider('yard_east', 31.5, 32, 0, 5, -20, 35);
  addCollider('yard_south', -32, 32, 0, 5, 33, 34);

  // Exterior Roof & Gables
  const roofL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(29.5, 0.4, 15.5)), mats.roofSlate);
  roofL.position.set(0, 10.7, 5.5);
  roofL.rotation.x = 0.36;
  const roofR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(29.5, 0.4, 15.5)), mats.roofSlate);
  roofR.position.set(0, 10.7, -7.8);
  roofR.rotation.x = -0.36;
  root.add(roofL, roofR);

  // =========================================================================
  // 2. GROUND FLOOR (y = 0.35 .. 4.35)
  // =========================================================================
  addSlabWithCutouts(-14, 14, -14, 12, 0.35, 0.35, mats.woodFloor, mats.basementWall, [
    { minX: 4.2, maxX: 13.8, minZ: -11.5, maxZ: -6.5 },
  ]);

  // Walkable zones carved cleanly around Main Staircase (x: -1.8..1.8, z: -4.6..1.6)
  walkableZones.push(
    { id: 'gf_foyer_front', minX: -4, maxX: 4, minZ: 1.6, maxZ: 12, yStart: 0.35, yEnd: 0.35, areaName: 'Main Entrance Hall' },
    { id: 'gf_foyer_w', minX: -4, maxX: -1.8, minZ: -5.8, maxZ: 1.6, yStart: 0.35, yEnd: 0.35, areaName: 'Main Entrance Hall' },
    { id: 'gf_foyer_e', minX: 1.8, maxX: 4, minZ: -5.8, maxZ: 1.6, yStart: 0.35, yEnd: 0.35, areaName: 'Main Entrance Hall' },
    { id: 'gf_living', minX: -14, maxX: -4, minZ: 2, maxZ: 12, yStart: 0.35, yEnd: 0.35, areaName: 'Living Room' },
    { id: 'gf_dining', minX: -14, maxX: -4, minZ: -6, maxZ: 2, yStart: 0.35, yEnd: 0.35, areaName: 'Dining Room' },
    { id: 'gf_kitchen', minX: -14, maxX: -4, minZ: -14, maxZ: -6, yStart: 0.35, yEnd: 0.35, areaName: 'Kitchen' },
    { id: 'gf_storage', minX: -4, maxX: 4, minZ: -14, maxZ: -6, yStart: 0.35, yEnd: 0.35, areaName: 'Storage Room' },
    { id: 'gf_library', minX: 4, maxX: 14, minZ: -2, maxZ: 12, yStart: 0.35, yEnd: 0.35, areaName: 'Library' }
  );

  // Exterior Ground Floor Walls WITH WINDOW OPENINGS
  addWallWithOpenings('z', 12, -14, 14, 0.35, 4.2, 0.35, mats.exteriorStone, [
    { start: -10.2, end: -7.8, yLow: 1.1, height: 3.1 }, // Living south window
    { start: -1.1, end: 1.1, height: 2.9 }, // Main front door
    { start: 7.8, end: 10.2, yLow: 1.1, height: 3.1 }, // Library south window
  ]);
  addWallWithOpenings('z', -14, -14, 14, 0.35, 4.2, 0.35, mats.exteriorStone, []);
  addWallWithOpenings('x', -14, -14, 12, 0.35, 4.2, 0.35, mats.exteriorStone, [
    { start: -3.2, end: -0.8, yLow: 1.1, height: 3.1 }, // Dining west window
    { start: 5.8, end: 8.2, yLow: 1.1, height: 3.1 }, // Living west window
  ]);
  addWallWithOpenings('x', 14, -14, 12, 0.35, 4.2, 0.35, mats.exteriorStone, [
    { start: 3.8, end: 6.2, yLow: 1.1, height: 3.1 }, // Library east window
  ]);

  // Windows & Curtains & Moonlight (Ground Floor)
  addWindow('z', 12, -9.0, 0.35, 2.4, 1.1, 3.1, -1, true, true);
  addWindow('z', 12, 9.0, 0.35, 2.4, 1.1, 3.1, -1, false, true);
  addWindow('x', -14, 7.0, 0.35, 2.4, 1.1, 3.1, 1, false, true);
  addWindow('x', -14, -2.0, 0.35, 2.4, 1.1, 3.1, 1, true, true);
  addWindow('x', 14, 5.0, 0.35, 2.4, 1.1, 3.1, -1, false, true);

  // Ground Floor Interior Walls & Arch Frames
  addWallWithOpenings('x', -4, -14, 12, 0.35, 4.2, 0.25, mats.wallpaper, [
    { start: -10, end: -8, height: 2.7 },
    { start: -2, end: 0, height: 2.7 },
    { start: 5, end: 7, height: 2.7 },
  ]);
  addArchFrame(-4, 0.35, -9, 'x', 2.0, 2.7);
  addArchFrame(-4, 0.35, -1, 'x', 2.0, 2.7);
  addArchFrame(-4, 0.35, 6, 'x', 2.0, 2.7);

  addWallWithOpenings('x', 4, -14, 12, 0.35, 4.2, 0.25, mats.wallpaper, [
    { start: -10, end: -8, height: 2.7 },
    { start: 4, end: 6, height: 2.7 },
  ]);
  addWallWithOpenings('z', 2, -14, -4, 0.35, 4.2, 0.25, mats.wallpaper, [{ start: -10, end: -8, height: 2.7 }]);
  addWallWithOpenings('z', -6, -14, 14, 0.35, 4.2, 0.25, mats.wallpaper, [{ start: -10, end: -8, height: 2.7 }]);
  addWallWithOpenings('z', -2, 4, 14, 0.35, 4.2, 0.25, mats.wallpaper, []);

  // Ground Floor Doors
  addDoor('main_entrance', 0, 0.35, 12, 'z', 2.2, 2.9, false, undefined, mats.darkWood, 'Open Main Entrance');
  addDoor('library_door', 4, 0.35, 5, 'x', 2.0, 2.7, true, 'key_library', mats.darkWood, 'Library Door');
  addDoor('basement_door', 4, 0.35, -9, 'x', 2.0, 2.7, true, 'key_basement', mats.rustedIron, 'Basement Door');
  addDoor('dining_door', -9, 0.35, 2, 'z', 2.0, 2.7, false, undefined, mats.darkWood, 'Dining Room Door');
  addDoor('kitchen_door', -9, 0.35, -6, 'z', 2.0, 2.7, false, undefined, mats.darkWood, 'Kitchen Door');

  // Ground Floor Main Staircase (x: -1.8..1.8, z: 1.5 -> -4.5, y: 0.35 -> 4.55)
  const mainSteps = 14;
  for (let i = 0; i < mainSteps; i++) {
    const t = (i + 0.5) / mainSteps;
    const sy = 0.35 + t * 4.2;
    const sz = 1.5 - t * 6.0;
    addBox(3.5, 0.3, 0.52, 0, sy - 0.12, sz, mats.darkWood, false);
  }
  // Side stair balustrades/walls so player enters at z=1.6 cleanly
  addBox(0.18, 4.2, 6.2, -1.82, 2.45, -1.5, mats.darkWood, true, 'stair_rail_l');
  addBox(0.18, 4.2, 6.2, 1.82, 2.45, -1.5, mats.darkWood, true, 'stair_rail_r');
  walkableZones.push({
    id: 'main_staircase',
    minX: -1.8,
    maxX: 1.8,
    minZ: -4.6,
    maxZ: 1.6,
    yStart: 4.55,
    yEnd: 0.35,
    slopeAxis: 'z',
    areaName: 'Main Staircase',
  });

  // Grand Foyer Props, Lights & Switch
  const foyerRug = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.4, 7.0)), mats.carpet);
  foyerRug.rotation.x = -Math.PI / 2;
  foyerRug.position.set(0, 0.37, 6.2);
  root.add(foyerRug);
  const foyerLightIdx = addFlickerLamp(0, 4.1, 6.5, 0xffb86b, 1.7);
  addLightSwitch('foyer', 2.4, 1.75, 11.75, Math.PI, [foyerLightIdx], 'Entrance Hall');
  // Grandfather clock & console table in Foyer
  addTable(3.2, 0.35, 9.2, 0.9, 1.8, 0.85);
  addBox(0.65, 2.35, 0.45, -3.55, 1.52, 9.2, mats.darkWood, true, 'foyer_gf_clock');
  const foyerClkFace = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.2, 16)), clockFaceMat);
  foyerClkFace.position.set(-3.3, 2.25, 9.2);
  foyerClkFace.rotation.y = Math.PI / 2;
  root.add(foyerClkFace);
  addCobweb(-3.4, 3.8, 11.4, Math.PI * 0.25);

  // Living Room Furniture, Clocks (Puzzle 2), TV, Fireplace, Armchairs, Light Switch
  const livingLightIdx = addFlickerLamp(-9, 4.1, 7, 0xffa652, 1.5);
  addLightSwitch('living', -4.25, 1.75, 4.4, -Math.PI / 2, [livingLightIdx], 'Living Room');
  addBox(0.8, 2.4, 2.8, -13.6, 1.55, 7, mats.exteriorStone, true, 'fireplace');
  // Mantle candlesticks
  [-0.9, 0.9].forEach((cz) => {
    const stick = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.06, 0.28, 8)), mats.brass);
    stick.position.set(-13.25, 2.88, 7 + cz);
    root.add(stick);
  });
  const secretCompartmentDoor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.55, 0.85)), mats.brass);
  secretCompartmentDoor.position.set(-13.15, 1.85, 7);
  root.add(secretCompartmentDoor);
  addCollectibleItem('item_library_key', 'key_library', -12.9, 1.55, 7.0, 'Take Ornate Library Key', 'item');
  addCollectibleItem('item_battery_living', 'battery', -12.9, 1.55, 6.4, 'Collect Spare Battery', 'item');

  const wallClockCaseGeo = trackGeo(new THREE.BoxGeometry(0.85, 1.5, 0.25));
  const wallClockFaceGeo = trackGeo(new THREE.CircleGeometry(0.32, 20));
  [-11.2, -9.0, -6.8].forEach((cx, idx) => {
    const clockGroup = new THREE.Group();
    clockGroup.position.set(cx, 2.2, 11.7);
    const caseMesh = new THREE.Mesh(wallClockCaseGeo, mats.darkWood);
    const face = new THREE.Mesh(wallClockFaceGeo, clockFaceMat);
    face.rotation.y = Math.PI;
    face.position.set(0, 0.22, -0.14);
    clockGroup.add(caseMesh, face);
    root.add(clockGroup);
    if (idx === 1) {
      registerInteractable(caseMesh, {
        id: 'puzzle_family_clocks',
        type: 'puzzle',
        puzzleId: 'family_clocks',
        prompt: 'Inspect Family Clocks (Puzzle)',
      });
    }
  });
  addBox(3.2, 0.85, 1.0, -9, 0.78, 9.8, mats.fabricBed, true, 'sofa');
  addTable(-9, 0.35, 7.2, 2.0, 1.0, 0.55);
  addChair(-11.0, 0.35, 7.2, Math.PI / 2, true);
  addChair(-7.0, 0.35, 7.2, -Math.PI / 2, true);
  const livingRug = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(4.5, 4.5)), mats.carpet);
  livingRug.rotation.x = -Math.PI / 2;
  livingRug.position.set(-9.0, 0.37, 7.4);
  root.add(livingRug);
  addBox(0.9, 0.75, 0.7, -5.2, 0.95, 10.6, mats.rustedIron, true, 'old_tv');
  const tvScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.68, 0.5)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x223034, emissive: 0x0b161a, roughness: 0.2 }))
  );
  tvScreen.position.set(-5.2, 0.98, 10.24);
  tvScreen.rotation.y = Math.PI;
  root.add(tvScreen);
  addWardrobe('hide_living', -5.2, 0.35, 3.2, -Math.PI / 2);

  // Dining Room Table, Chairs, Candelabra, Sideboard
  addTable(-9, 0.35, -2, 3.6, 1.4, 0.82);
  addChair(-10.2, 0.35, -0.9, Math.PI);
  addChair(-8.2, 0.35, -0.9, Math.PI);
  addChair(-10.2, 0.35, -3.1, 0);
  addChair(-11.3, 0.35, -2.0, Math.PI / 2);
  // Candelabra on dining table
  const candStem = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.09, 0.42, 8)), mats.brass);
  candStem.position.set(-9.5, 1.4, -2.0);
  root.add(candStem);
  addCollectibleItem('doc_clock_note', 'letter_dining_clocks', -8.3, 1.2, -2.0, 'Read Steward’s Clock Note', 'document');
  const slidingChair = new THREE.Group();
  slidingChair.position.set(-7.6, 0.35, -3.1);
  const cSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.08, 0.55)), mats.darkWood);
  cSeat.position.y = 0.48;
  const cBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.65, 0.08)), mats.darkWood);
  cBack.position.set(0, 0.8, -0.24);
  slidingChair.add(cSeat, cBack);
  root.add(slidingChair);
  addFlickerLamp(-9, 4.1, -2, 0xffaa66, 1.2);

  // Kitchen Counters, Stove, Icebox, Searchable Cabinet, Pantry Wardrobe
  addBox(1.1, 1.0, 5.5, -13.3, 0.85, -10.2, mats.darkWood, true, 'kitchen_counter');
  addBox(0.95, 1.05, 1.1, -13.3, 0.87, -7.2, mats.rustedIron, true, 'kitchen_stove');
  addBox(1.0, 2.0, 1.0, -5.2, 1.35, -13.2, mats.rustedIron, true, 'kitchen_fridge');
  addSearchableCabinet('cabinet_kitchen', -7.2, 0.35, -13.5, 0, 'battery', 'Kitchen Cabinet');
  addCollectibleItem('item_battery_kitchen', 'battery', -13.1, 1.4, -11.5, 'Collect Spare Battery', 'item');
  addWardrobe('hide_kitchen', -12.8, 0.35, -6.9, 0);
  addFlickerLamp(-9, 4.1, -10, 0xffe0aa, 1.1);

  // Storage Room Crates, Shelf, Falling Bottle, Searchable Cabinet
  addBox(1.2, 1.1, 1.2, 1.5, 0.9, -12.4, mats.darkWood, true, 'crate1');
  addBox(1.0, 0.9, 1.0, -1.8, 0.8, -12.5, mats.darkWood, true, 'crate2');
  addBox(0.6, 2.2, 2.6, -3.5, 1.45, -12.2, mats.darkWood, true, 'storage_rack');
  addSearchableCabinet('cabinet_storage', 1.8, 0.35, -6.5, Math.PI, 'empty', 'Storage Cabinet');
  const fallingBottle = new THREE.Group();
  fallingBottle.position.set(-3.3, 2.1, -12.0);
  const botMesh = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.35, 8)), mats.glassWindow);
  fallingBottle.add(botMesh);
  root.add(fallingBottle);
  addCobweb(3.2, 3.7, -13.3, -Math.PI * 0.25);

  // Library Bookshelves, Reading Chair, Desk (Puzzle 1 + Drawer), Light Switch, Wardrobe
  const libLightIdx = addFlickerLamp(9, 4.1, 5, 0xffb866, 1.5);
  addLightSwitch('library', 4.3, 1.75, 3.6, Math.PI / 2, [libLightIdx], 'Library');
  const shelfMat = new THREE.MeshStandardMaterial({ map: mats.bookshelfTexture, roughness: 0.82 });
  extraMaterials.push(shelfMat);
  addBox(0.65, 3.2, 6.2, 13.5, 1.95, 5.0, shelfMat, true, 'bookshelf_east');
  addBox(4.8, 3.2, 0.65, 9.0, 1.95, 11.5, shelfMat, true, 'bookshelf_north');
  addBox(0.65, 3.2, 4.2, 4.5, 1.95, 0.8, shelfMat, true, 'bookshelf_west');
  addChair(11.6, 0.35, 9.5, -Math.PI * 0.75, true);
  addTable(9.2, 0.35, 3.8, 2.2, 1.1, 0.82);
  const libraryDrawerMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.85, 0.28, 0.14)), mats.brass);
  libraryDrawerMesh.position.set(9.2, 0.92, 4.36);
  root.add(libraryDrawerMesh);
  registerInteractable(libraryDrawerMesh, {
    id: 'puzzle_library_drawer',
    type: 'puzzle',
    puzzleId: 'library_drawer',
    prompt: 'Unlock Scientist’s Drawer (4-Digit Code)',
  });
  addCollectibleItem('doc_library_ledger', 'clue_library_books', 12.6, 1.25, 6.2, 'Read Annotated Ledger', 'document');
  addCollectibleItem('doc_family_photo', 'evidence_family_photo', 8.5, 1.22, 3.7, 'Collect Family Photograph (Evidence 2/7)', 'document');
  addCollectibleItem('item_basement_key', 'key_basement', 9.2, 1.22, 4.0, 'Take Rusty Key', 'item');
  addWardrobe('hide_library', 5.2, 0.35, 10.6, 0);

  // =========================================================================
  // 3. FIRST FLOOR (y = 4.55 .. 8.55)
  // =========================================================================
  addSlabWithCutouts(-14, 14, -14, 12, 4.55, 0.35, mats.woodFloor, mats.ceiling, [
    { minX: -2.0, maxX: 2.0, minZ: -4.6, maxZ: 2.0 },
  ]);

  // Attic Alcove split cleanly around attic_staircase (x: -1.6..1.6)
  walkableZones.push(
    { id: 'ff_corridor', minX: -14, maxX: 14, minZ: -7.5, maxZ: -4.5, yStart: 4.55, yEnd: 4.55, areaName: 'First Floor Corridor' },
    { id: 'ff_master', minX: -14, maxX: -4, minZ: -4.5, maxZ: 12, yStart: 4.55, yEnd: 4.55, areaName: 'Master Bedroom' },
    { id: 'ff_child', minX: 4, maxX: 14, minZ: -4.5, maxZ: 12, yStart: 4.55, yEnd: 4.55, areaName: 'Children’s Bedroom' },
    { id: 'ff_guest', minX: -14, maxX: -4, minZ: -14, maxZ: -7.5, yStart: 4.55, yEnd: 4.55, areaName: 'Guest Bedroom' },
    { id: 'ff_bath', minX: 4, maxX: 14, minZ: -14, maxZ: -7.5, yStart: 4.55, yEnd: 4.55, areaName: 'Bathroom' },
    { id: 'ff_attic_l', minX: -4, maxX: -1.6, minZ: -14, maxZ: -7.5, yStart: 4.55, yEnd: 4.55, areaName: 'Hidden Passage' },
    { id: 'ff_attic_r', minX: 1.6, maxX: 4, minZ: -14, maxZ: -7.5, yStart: 4.55, yEnd: 4.55, areaName: 'Hidden Passage' }
  );

  // First Floor Exterior Walls WITH WINDOWS
  addWallWithOpenings('z', 12, -14, 14, 4.55, 4.0, 0.35, mats.exteriorStone, [
    { start: -10.2, end: -7.8, yLow: 1.1, height: 3.1 },
    { start: 7.8, end: 10.2, yLow: 1.1, height: 3.1 },
  ]);
  addWallWithOpenings('z', -14, -14, 14, 4.55, 4.0, 0.35, mats.exteriorStone, []);
  addWallWithOpenings('x', -14, -14, 12, 4.55, 4.0, 0.35, mats.exteriorStone, [
    { start: -6.9, end: -5.1, yLow: 1.1, height: 3.1 }, // Corridor west window
    { start: 5.3, end: 7.7, yLow: 1.1, height: 3.1 }, // Master bed window
  ]);
  addWallWithOpenings('x', 14, -14, 12, 4.55, 4.0, 0.35, mats.exteriorStone, [
    { start: -6.9, end: -5.1, yLow: 1.1, height: 3.1 }, // Corridor east window
    { start: 5.3, end: 7.7, yLow: 1.1, height: 3.1 }, // Children bed window
  ]);

  addWindow('z', 12, -9.0, 4.55, 2.4, 1.1, 3.1, -1, false, true);
  addWindow('z', 12, 9.0, 4.55, 2.4, 1.1, 3.1, -1, true, true);
  addWindow('x', -14, -6.0, 4.55, 1.8, 1.1, 3.1, 1, true, true);
  addWindow('x', 14, -6.0, 4.55, 1.8, 1.1, 3.1, -1, false, true);
  addWindow('x', -14, 6.5, 4.55, 2.4, 1.1, 3.1, 1, false, false);
  addWindow('x', 14, 6.5, 4.55, 2.4, 1.1, 3.1, -1, false, false);

  // Corridor Walls & Open Archways
  addWallWithOpenings('z', -4.5, -14, -4, 4.55, 4.0, 0.25, mats.wallpaper, [{ start: -10, end: -8, height: 2.7 }]);
  addWallWithOpenings('z', -4.5, 4, 14, 4.55, 4.0, 0.25, mats.wallpaper, [{ start: 8, end: 10, height: 2.7 }]);
  addWallWithOpenings('z', -7.5, -14, 14, 4.55, 4.0, 0.25, mats.wallpaper, [
    { start: -10, end: -8, height: 2.7 },
    { start: -1.1, end: 1.1, height: 2.8 },
    { start: 8, end: 10, height: 2.7 },
  ]);
  addWallWithOpenings('x', -4, -14, 12, 4.55, 4.0, 0.25, mats.wallpaper, [{ start: -7.5, end: -4.5, height: 3.5 }]);
  addWallWithOpenings('x', 4, -14, 12, 4.55, 4.0, 0.25, mats.wallpaper, [{ start: -7.5, end: -4.5, height: 3.5 }]);
  addArchFrame(-4, 4.55, -6, 'x', 2.8, 3.5);
  addArchFrame(4, 4.55, -6, 'x', 2.8, 3.5);

  // First Floor Doors
  addDoor('master_door', -9, 4.55, -4.5, 'z', 2.0, 2.7, false, undefined, mats.darkWood, 'Master Bedroom Door');
  addDoor('child_door', 9, 4.55, -4.5, 'z', 2.0, 2.7, false, undefined, mats.darkWood, 'Children’s Room Door');
  addDoor('guest_door', -9, 4.55, -7.5, 'z', 2.0, 2.7, false, undefined, mats.darkWood, 'Guest Bedroom Door');
  addDoor('bath_door', 9, 4.55, -7.5, 'z', 2.0, 2.7, false, undefined, mats.darkWood, 'Bathroom Door');
  addDoor('attic_secret_door', 0, 4.55, -7.5, 'z', 2.2, 2.8, true, 'puzzle_painting_order', mats.wallpaper, 'Secret Passage Panel', true);

  // Corridor Runner & Paintings (Puzzle 3)
  const corridorRug = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(24, 1.8)), mats.carpet);
  corridorRug.rotation.x = -Math.PI / 2;
  corridorRug.position.set(0, 4.57, -6.0);
  root.add(corridorRug);

  const paintingGroup = new THREE.Group();
  const paintingFrameGeo = trackGeo(new THREE.BoxGeometry(1.15, 1.45, 0.08));
  const paintingCanvasGeo = trackGeo(new THREE.PlaneGeometry(0.95, 1.25));
  const portraitMaterials = mats.portraitTextures.map((tex) =>
    trackMat(new THREE.MeshStandardMaterial({ map: tex }))
  );
  [-6.2, -3.5, 3.5, 6.2].forEach((px, idx) => {
    const frame = new THREE.Mesh(paintingFrameGeo, mats.brass);
    frame.position.set(px, 6.3, -7.32);
    const canvas = new THREE.Mesh(paintingCanvasGeo, portraitMaterials[(idx + 2) % 4]);
    canvas.position.z = 0.05;
    frame.add(canvas);
    paintingGroup.add(frame);
    if (idx === 1) {
      registerInteractable(frame, {
        id: 'puzzle_painting_order',
        type: 'puzzle',
        puzzleId: 'painting_order',
        prompt: 'Arrange Family Paintings (Puzzle)',
      });
    }
  });
  root.add(paintingGroup);

  const fallingPainting = new THREE.Group();
  fallingPainting.position.set(-12.2, 6.3, -7.32);
  const fpFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.0, 1.3, 0.07)), mats.darkWood);
  const fpArt = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.84, 1.12)), portraitMaterials[3]);
  fpArt.position.z = 0.04;
  fallingPainting.add(fpFrame, fpArt);
  root.add(fallingPainting);

  addFlickerLamp(0, 8.2, -6.0, 0x99bbff, 1.3);
  addFlickerLamp(-9, 8.2, -6.0, 0xffaa66, 1.1);
  addFlickerLamp(9, 8.2, -6.0, 0xffaa66, 1.1);

  // Master Bedroom Props + Light Switch + Searchable Vanity Cabinet
  const masterLightIdx = addFlickerLamp(-9, 8.2, 4, 0xffb36b, 1.35);
  addLightSwitch('master', -7.6, 5.95, -4.3, 0, [masterLightIdx], 'Master Bedroom');
  addBed(-10.5, 4.55, 6.5, 0);
  addChair(-6.5, 4.55, 4.2, -Math.PI * 0.6, true);
  addTable(-6.2, 4.55, 10.6, 1.5, 0.8, 0.8);
  addSearchableCabinet('cabinet_master', -13.1, 4.55, 2.0, Math.PI / 2, 'empty', 'Master Vanity Cabinet');
  addCollectibleItem('ev_scientist_diary', 'evidence_scientist_diary', -6.65, 5.4, 10.6, 'Collect Scientist’s Diary (Evidence 1/7)', 'document');
  addCollectibleItem('doc_painting_dates', 'clue_painting_dates', -5.75, 5.4, 10.6, 'Inspect Family Portrait Dates', 'document');
  addCollectibleItem('item_battery_master', 'battery', -12.6, 5.05, 8.5, 'Collect Spare Battery', 'item');
  addWardrobe('hide_master', -5.2, 4.55, 2.5, -Math.PI / 2);

  // Children's Bedroom Props
  addFlickerLamp(9, 8.2, 4, 0xffaa77, 1.15);
  addBed(11.2, 4.55, 7.0, 0, true);
  addChair(6.4, 4.55, 2.6, Math.PI / 4, false);
  addBox(1.1, 0.55, 0.65, 12.6, 4.82, 10.8, mats.darkWood, true, 'toy_chest');
  addBox(0.35, 0.35, 0.35, 7.5, 4.73, 4.5, mats.brass, false);
  addBox(0.32, 0.32, 0.32, 7.9, 4.71, 4.8, mats.bloodDecal, false);
  addTable(6.2, 4.55, 9.5, 1.3, 0.8, 0.75);
  addCollectibleItem('doc_child_note', 'clue_child_lullaby', 6.2, 5.34, 9.5, 'Read Clara’s Bedside Note', 'document');
  addWardrobe('hide_child', 13.0, 4.55, 1.5, -Math.PI / 2);

  // Guest Bedroom Props
  addBed(-10.5, 4.55, -11.5, Math.PI);
  addChair(-6.5, 4.55, -9.8, -Math.PI / 2, false);
  addBox(1.0, 0.55, 0.65, -12.8, 4.82, -13.0, mats.darkWood, true, 'guest_trunk');
  addTable(-6.0, 4.55, -12.5, 1.2, 0.8, 0.75);
  addCollectibleItem('ev_medical_records', 'evidence_medical_records', -6.0, 5.34, -12.5, 'Collect Medical Records (Evidence 4/7)', 'document');
  addCollectibleItem('item_attic_key', 'key_attic_chest', -12.6, 5.12, -13.0, 'Take Silver Chest Key', 'item');
  addWardrobe('hide_guest', -13.0, 4.55, -9.2, Math.PI / 2);

  // Bathroom Props + Mirror Ghost Reflection
  addFlickerLamp(9, 8.2, -10.5, 0x9fc4d4, 1.0);
  addBox(1.8, 0.65, 0.95, 12.2, 4.88, -12.8, mats.bathroomTile, true, 'bathtub');
  addBox(1.1, 0.85, 0.6, 6.2, 4.98, -13.4, mats.bathroomTile, true, 'sink');
  const mirrorFrame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 1.35, 0.08)), mats.brass);
  mirrorFrame.position.set(6.2, 6.3, -13.75);
  const mirrorMat = new THREE.MeshStandardMaterial({ color: 0x6f858c, metalness: 0.92, roughness: 0.1 });
  extraMaterials.push(mirrorMat);
  const mirrorSurface = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(0.95, 1.2)), mirrorMat);
  mirrorSurface.position.z = 0.05;
  mirrorFrame.add(mirrorSurface);
  root.add(mirrorFrame);
  const mirrorGhostMat = new THREE.MeshBasicMaterial({ color: 0x99ccff, transparent: true, opacity: 0 });
  extraMaterials.push(mirrorGhostMat);
  const mirrorGhostMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.6, 1.0)),
    mirrorGhostMat
  );
  mirrorGhostMesh.position.set(6.2, 6.3, -13.68);
  root.add(mirrorGhostMesh);
  addCollectibleItem('item_battery_bath', 'battery', 6.4, 5.45, -13.3, 'Collect Spare Battery', 'item');

  // =========================================================================
  // 4. AREA 5: ATTIC (y = 8.75 .. 11.8)
  // =========================================================================
  const atticSteps = 13;
  for (let i = 0; i < atticSteps; i++) {
    const t = (i + 0.5) / atticSteps;
    const sy = 4.55 + t * 4.2;
    const sz = -7.8 - t * 4.6;
    addBox(2.8, 0.25, 0.48, 0, sy - 0.1, sz, mats.darkWood, false);
  }
  addBox(0.16, 4.2, 5.0, -1.62, 6.65, -10.1, mats.darkWood, true, 'attic_rail_l');
  addBox(0.16, 4.2, 5.0, 1.62, 6.65, -10.1, mats.darkWood, true, 'attic_rail_r');
  walkableZones.push({
    id: 'attic_staircase',
    minX: -1.6,
    maxX: 1.6,
    minZ: -12.6,
    maxZ: -7.5,
    yStart: 8.75,
    yEnd: 4.55,
    slopeAxis: 'z',
    areaName: 'Attic Staircase',
  });

  addSlabWithCutouts(-10, 10, -14, 4, 8.75, 0.35, mats.woodFloor, mats.ceiling, [
    { minX: -1.8, maxX: 1.8, minZ: -12.6, maxZ: -7.8 },
  ]);
  walkableZones.push(
    { id: 'attic_main', minX: -10, maxX: 10, minZ: -7.8, maxZ: 4, yStart: 8.75, yEnd: 8.75, areaName: 'Attic' },
    { id: 'attic_landing_n', minX: -10, maxX: 10, minZ: -14, maxZ: -12.6, yStart: 8.75, yEnd: 8.75, areaName: 'Attic' },
    { id: 'attic_left', minX: -10, maxX: -1.8, minZ: -12.6, maxZ: -7.8, yStart: 8.75, yEnd: 8.75, areaName: 'Attic' },
    { id: 'attic_right', minX: 1.8, maxX: 10, minZ: -12.6, maxZ: -7.8, yStart: 8.75, yEnd: 8.75, areaName: 'Attic' }
  );
  addWallWithOpenings('z', 4, -10, 10, 8.75, 3.2, 0.35, mats.darkWood, [
    { start: -1.0, end: 1.0, yLow: 0.9, height: 2.5 },
  ]);
  addWindow('z', 4, 0, 8.75, 2.0, 0.9, 2.5, -1, true, true);
  addBox(20, 3.2, 0.35, 0, 10.35, -14, mats.darkWood, true, 'attic_wall_n');
  addBox(0.35, 3.2, 18, -10, 10.35, -5, mats.darkWood, true, 'attic_wall_w');
  addBox(0.35, 3.2, 18, 10, 10.35, -5, mats.darkWood, true, 'attic_wall_e');

  // Attic exposed beams, timber switch post & sheet-draped dusty furniture
  [-9, -3, 2].forEach((bz) => {
    addBox(20, 0.25, 0.25, 0, 11.7, bz, mats.darkWood, false);
  });
  addBox(0.28, 3.1, 0.28, 2.2, 10.3, -7.78, mats.darkWood, true, 'attic_switch_post');
  const atticLightIdx = addFlickerLamp(0, 11.4, -2, 0xffaa66, 1.3);
  addLightSwitch('attic', 2.2, 10.1, -7.62, 0, [atticLightIdx], 'Attic');
  addBox(1.5, 1.1, 1.5, -7.2, 9.3, -1.5, mats.darkWood, true, 'attic_box1');
  addBox(1.2, 0.9, 1.2, 7.5, 9.2, -3.2, mats.darkWood, true, 'attic_box2');
  addBox(2.2, 0.95, 1.05, -5.8, 9.22, 2.0, mats.dustySheet, true, 'attic_draped_sofa');
  addBox(1.1, 1.05, 1.05, 6.0, 9.28, 1.8, mats.dustySheet, true, 'attic_draped_chair');
  addCobweb(-9.2, 11.0, 3.2, Math.PI * 0.25);
  addCollectibleItem('ev_attic_document', 'evidence_attic_document', -7.2, 9.9, -1.5, 'Collect Attic Document (Evidence 6/7)', 'document');

  const chestGroup = new THREE.Group();
  chestGroup.position.set(0, 8.75, 2.2);
  const chestBase = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.72, 0.85)), mats.darkWood);
  chestBase.position.y = 0.36;
  const chestLid = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.44, 0.22, 0.88)), mats.brass);
  chestLid.position.y = 0.82;
  chestGroup.add(chestBase, chestLid);
  root.add(chestGroup);
  addCollider('attic_chest', -0.75, 0.75, 8.75, 9.75, 1.75, 2.65);
  registerInteractable(chestBase, {
    id: 'attic_locked_chest',
    type: 'chest',
    prompt: 'Unlock Heirloom Chest (Requires Silver Chest Key)',
    locked: true,
    requiredKeyId: 'key_attic_chest',
  });

  // =========================================================================
  // 5. AREA 4: BASEMENT & SECRET LABORATORY (y = -3.85 .. 0.0)
  // =========================================================================
  const baseSteps = 15;
  for (let i = 0; i < baseSteps; i++) {
    const t = (i + 0.5) / baseSteps;
    const sy = 0.35 - t * 4.2;
    const sx = 4.4 + t * 8.0;
    addBox(0.55, 0.28, 3.0, sx, sy - 0.12, -9.0, mats.basementWall, false);
  }
  // Enclose Basement Stairwell walls cleanly so player can't walk under slope
  addBox(8.2, 4.2, 0.25, 8.2, -1.75, -10.8, mats.basementWall, true, 'base_stair_wall_n');
  addBox(8.2, 4.2, 0.25, 8.2, -1.75, -7.2, mats.basementWall, true, 'base_stair_wall_s');

  walkableZones.push({
    id: 'basement_staircase',
    minX: 4.0,
    maxX: 12.6,
    minZ: -11.0,
    maxZ: -7.0,
    yStart: 0.35,
    yEnd: -3.85,
    slopeAxis: 'x',
    areaName: 'Basement Stairs',
  });

  addSlabWithCutouts(-14, 14, -14, 12, -3.85, 0.35, mats.labFloor, mats.basementWall, []);
  // Basement walkable zones carved cleanly around stairwell landing (x: 4..12.6, z: -11..-7)
  walkableZones.push(
    { id: 'base_hall_main', minX: -4, maxX: 14, minZ: -7.0, maxZ: 4, yStart: -3.85, yEnd: -3.85, areaName: 'Basement Storage & Hall' },
    { id: 'base_hall_north', minX: -4, maxX: 4, minZ: -14, maxZ: -7.0, yStart: -3.85, yEnd: -3.85, areaName: 'Basement Corridor' },
    { id: 'base_hall_east', minX: 12.6, maxX: 14, minZ: -14, maxZ: -7.0, yStart: -3.85, yEnd: -3.85, areaName: 'Basement Stairs Landing' },
    { id: 'base_boiler', minX: -14, maxX: -4, minZ: -14, maxZ: -2, yStart: -3.85, yEnd: -3.85, areaName: 'Electrical Control Room' },
    { id: 'base_prep', minX: -14, maxX: -4, minZ: -2, maxZ: 4, yStart: -3.85, yEnd: -3.85, areaName: 'Experiment Room' },
    { id: 'base_lab', minX: -14, maxX: 14, minZ: 4, maxZ: 12, yStart: -3.85, yEnd: -3.85, areaName: 'Underground Laboratory' }
  );

  addBox(28, 4.1, 0.35, 0, -1.8, 12, mats.labWall, true, 'base_wall_s');
  addBox(28, 4.1, 0.35, 0, -1.8, -14, mats.basementWall, true, 'base_wall_n');
  addBox(0.35, 4.1, 26, -14, -1.8, -1, mats.basementWall, true, 'base_wall_w');
  addBox(0.35, 4.1, 26, 14, -1.8, -1, mats.basementWall, true, 'base_wall_e');

  addWallWithOpenings('x', -4, -14, 4, -3.85, 4.1, 0.3, mats.basementWall, [
    { start: -9, end: -7, height: 2.8 },
    { start: 0, end: 2, height: 2.8 },
  ]);
  addArchFrame(-4, -3.85, -8, 'x', 2.0, 2.8, mats.rustedIron);
  addArchFrame(-4, -3.85, 1, 'x', 2.0, 2.8, mats.rustedIron);
  addWallWithOpenings('z', -2, -14, -4, -3.85, 4.1, 0.3, mats.basementWall, []);
  addWallWithOpenings('z', 4, -14, 14, -3.85, 4.1, 0.35, mats.labWall, [{ start: -1.1, end: 1.1, height: 2.8 }]);
  addDoor('lab_door', 0, -3.85, 4, 'z', 2.2, 2.8, true, 'puzzle_electrical_switches', mats.rustedIron, 'Secret Laboratory Door', true);

  // Basement Hall Lamp & Switch + Basement Storage Area Props
  const baseLightIdx = addFlickerLamp(4.0, -0.3, -2.5, 0xd4a46a, 1.1);
  addLightSwitch('basement', 13.7, -2.4, -5.8, -Math.PI / 2, [baseLightIdx], 'Basement');
  addTable(11.5, -3.85, -4.5, 1.3, 0.8, 0.8);
  addCollectibleItem('doc_electrical_clue', 'clue_electrical_panel', 11.5, -3.0, -4.5, 'Read Breaker Sequence Tag', 'document');
  // Basement Storage racks & drums
  addBox(1.1, 2.1, 3.2, 13.2, -2.8, 0.8, mats.rustedIron, true, 'base_storage_rack');
  const drum1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 12)), mats.rustedIron);
  drum1.position.set(10.5, -3.3, 2.4);
  root.add(drum1);
  addCollider('base_drum1', 10.0, 11.0, -3.85, -2.7, 1.9, 2.9);

  // Electrical Control Room (Boilers, Overhead Pipes, Breaker Panel)
  const panelGroup = new THREE.Group();
  panelGroup.position.set(-13.6, -2.0, -8);
  const panelBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 1.4, 1.2)), mats.rustedIron);
  panelGroup.add(panelBox);
  for (let i = 0; i < 4; i++) {
    const sw = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.15, 0.25, 0.14)), mats.brass);
    sw.position.set(0.22, 0.1, -0.36 + i * 0.24);
    panelGroup.add(sw);
  }
  root.add(panelGroup);
  registerInteractable(panelBox, {
    id: 'puzzle_electrical_switches',
    type: 'puzzle',
    puzzleId: 'electrical_switches',
    prompt: 'Operate Electrical Breaker Panel (Puzzle)',
  });
  const boiler = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.9, 0.9, 2.8, 12)), mats.rustedIron);
  boiler.position.set(-8.5, -2.45, -11.5);
  root.add(boiler);
  addCollider('boiler_tank', -9.5, -7.5, -3.85, -1.0, -12.5, -10.5);
  const pipe = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 9.5, 8)), mats.brass);
  pipe.rotation.z = Math.PI / 2;
  pipe.position.set(-9.0, -0.35, -8.0);
  root.add(pipe);

  // Experiment Room (Prep): Gurney, IV Pole, Medical Cabinet, Blood Decal, Wardrobe
  addTable(-9.5, -3.85, 1.2, 2.2, 0.95, 0.85);
  addCollectibleItem('doc_october_17', 'clue_october_17', -10.0, -2.95, 1.2, 'Read October 17 Lab Memo', 'document');
  addCollectibleItem('ev_experiment_report', 'evidence_experiment_report', -8.9, -2.95, 1.2, 'Collect Experiment Report (Evidence 3/7)', 'document');
  const ivPole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 6)), mats.rustedIron);
  ivPole.position.set(-11.1, -2.9, 1.2);
  root.add(ivPole);
  addSearchableCabinet('cabinet_med', -12.8, -3.85, 3.2, Math.PI, 'battery', 'Medical Supply Cabinet');
  const bloodPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.2, 2.2)), mats.bloodDecal);
  bloodPlane.rotation.x = -Math.PI / 2;
  bloodPlane.position.set(-9.5, -3.83, 2.5);
  root.add(bloodPlane);
  addCollectibleItem('item_battery_base', 'battery', -12.8, -3.0, -0.8, 'Collect Spare Battery', 'item');
  addWardrobe('hide_basement', -5.0, -3.85, 2.8, -Math.PI / 2);

  // Underground Secret Laboratory
  addFlickerLamp(0, -0.2, 8, 0xff4444, 2.0, true);
  addFlickerLamp(-8, -0.2, 8, 0x77b5cc, 1.5, true);
  addFlickerLamp(8, -0.2, 8, 0x77b5cc, 1.5, true);

  const podBase = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.35, 1.45, 0.4, 16)), mats.rustedIron);
  podBase.position.set(0, -3.65, 9.2);
  const podTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(1.35, 1.35, 0.35, 16)), mats.rustedIron);
  podTop.position.set(0, -0.6, 9.2);
  const podGlass = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(1.22, 1.22, 2.7, 16, 1, true, 0, Math.PI * 1.45)),
    mats.glassWindow
  );
  podGlass.position.set(0, -2.15, 9.2);
  root.add(podBase, podTop, podGlass);
  addCollider('lab_pod', -1.4, 1.4, -3.85, -0.5, 7.8, 10.6);

  // Chalkboard on North Lab Wall
  const boardMesh = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(3.6, 1.7)), mats.chalkboard);
  boardMesh.position.set(-7.5, -1.9, 11.75);
  boardMesh.rotation.y = Math.PI;
  root.add(boardMesh);

  addTable(-7.5, -3.85, 8.0, 2.6, 1.1, 0.85);
  addCollectibleItem('ev_final_notes', 'evidence_final_notes', -7.5, -2.95, 8.0, 'Collect Final Experiment Notes (Evidence 7/7)', 'document');
  addTable(3.2, -3.85, 9.2, 1.1, 0.8, 0.8);
  addCollectibleItem('ev_lab_recording', 'evidence_lab_recording', 3.2, -3.0, 9.2, 'Collect Laboratory Recording (Evidence 5/7)', 'document');
  const vialGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.42, 10));
  const vialMatGreen = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x22aa88, emissive: 0x0b3a2e, roughness: 0.2 })
  );
  const vialMatRed = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x883322, emissive: 0x220808, roughness: 0.2 })
  );
  [-8.2, -7.8, -6.8].forEach((vx, idx) => {
    const vial = new THREE.Mesh(vialGeo, idx === 1 ? vialMatGreen : vialMatRed);
    vial.position.set(vx, -2.75, 8.2);
    root.add(vial);
  });

  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(8.5, -3.85, 8.5);
  const consolePedestal = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.5, 1.15, 0.9)), mats.rustedIron);
  consolePedestal.position.y = 0.575;
  const consoleScreen = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.2, 0.45, 0.12)),
    trackMat(new THREE.MeshStandardMaterial({ color: 0x112222, emissive: 0x18554a, roughness: 0.3 }))
  );
  consoleScreen.position.set(0, 1.25, -0.15);
  consoleScreen.rotation.x = -0.35;
  consoleGroup.add(consolePedestal, consoleScreen);
  root.add(consoleGroup);
  addCollider('lab_console', 7.7, 9.3, -3.85, -2.5, 8.0, 9.0);
  registerInteractable(consolePedestal, {
    id: 'puzzle_final_symbols',
    type: 'puzzle',
    puzzleId: 'final_symbols',
    prompt: 'Activate Lockdown Override Console (Final Puzzle)',
  });

  const exitBeaconLight = new THREE.PointLight(0x33dd77, 0, 12, 1.5);
  exitBeaconLight.position.set(0, 3.2, 11.2);
  root.add(exitBeaconLight);

  // =========================================================================
  // 6. EXTRA SPARE BATTERIES (Difficulty-based)
  // =========================================================================
  if (difficulty === 'easy' || difficulty === 'normal') {
    addCollectibleItem('item_battery_foyer', 'battery', -3.2, 0.4, 9.5, 'Collect Spare Battery', 'item');
    addCollectibleItem('item_battery_attic', 'battery', 7.5, 9.68, -3.2, 'Collect Spare Battery', 'item');
  }
  if (difficulty === 'easy') {
    addCollectibleItem('item_battery_corridor', 'battery', 12.2, 4.6, -5.8, 'Collect Spare Battery', 'item');
  }

  // =========================================================================
  // 7. ATMOSPHERIC DUST & EXTERIOR RAIN PARTICLES
  // =========================================================================
  const dustCount = 420;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * 26;
    dustPos[i * 3 + 1] = -3.4 + Math.random() * 14;
    dustPos[i * 3 + 2] = -13 + Math.random() * 24;
  }
  const dustGeo = trackGeo(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = trackMat(
    new THREE.PointsMaterial({
      size: 0.08,
      map: mats.dustTex,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      color: 0xd9d6c8,
    })
  );
  const dustParticles = new THREE.Points(dustGeo, dustMat);
  root.add(dustParticles);

  const rainCount = 700;
  const rainPos = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPos[i * 3] = (Math.random() - 0.5) * 52;
    rainPos[i * 3 + 1] = Math.random() * 20;
    rainPos[i * 3 + 2] = 12 + Math.random() * 26;
  }
  const rainGeo = trackGeo(new THREE.BufferGeometry());
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.PointsMaterial({
    size: 0.12,
    color: 0x8eaac4,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  extraMaterials.push(rainMat);
  const rainParticles = new THREE.Points(rainGeo, rainMat);
  root.add(rainParticles);

  // Electrical sparks near Basement Breaker Panel (-13.4, -2.0, -8.0)
  const sparkCount = 36;
  const sparkPos = new Float32Array(sparkCount * 3);
  for (let i = 0; i < sparkCount; i++) {
    sparkPos[i * 3] = -13.4 + (Math.random() - 0.5) * 0.85;
    sparkPos[i * 3 + 1] = -2.0 - Math.random() * 1.4;
    sparkPos[i * 3 + 2] = -8.0 + (Math.random() - 0.5) * 0.85;
  }
  const sparkGeo = trackGeo(new THREE.BufferGeometry());
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparkMat = new THREE.PointsMaterial({
    size: 0.085,
    map: mats.dustTex,
    color: 0xffa845,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  extraMaterials.push(sparkMat);
  const sparkParticles = new THREE.Points(sparkGeo, sparkMat);
  root.add(sparkParticles);

  // Supernatural cyan energy particles swirling around Lab Containment Pod (0, -2.2, 9.2)
  const spiritCount = 45;
  const spiritPos = new Float32Array(spiritCount * 3);
  for (let i = 0; i < spiritCount; i++) {
    const angle = (i / spiritCount) * Math.PI * 2;
    const rad = 0.7 + Math.random() * 0.95;
    spiritPos[i * 3] = Math.cos(angle) * rad;
    spiritPos[i * 3 + 1] = -3.6 + Math.random() * 2.5;
    spiritPos[i * 3 + 2] = 9.2 + Math.sin(angle) * rad;
  }
  const spiritGeo = trackGeo(new THREE.BufferGeometry());
  spiritGeo.setAttribute('position', new THREE.BufferAttribute(spiritPos, 3));
  const spiritMat = new THREE.PointsMaterial({
    size: 0.11,
    map: mats.dustTex,
    color: 0x7ce0ff,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  extraMaterials.push(spiritMat);
  const spiritParticles = new THREE.Points(spiritGeo, spiritMat);
  root.add(spiritParticles);

  // Low-lying mist / smoke particles in Basement & Attic
  const smokeCount = 56;
  const smokePos = new Float32Array(smokeCount * 3);
  for (let i = 0; i < smokeCount; i++) {
    const inAttic = i >= smokeCount / 2;
    smokePos[i * 3] = (Math.random() - 0.5) * 18;
    smokePos[i * 3 + 1] = inAttic ? 8.95 + Math.random() * 0.7 : -3.55 + Math.random() * 0.7;
    smokePos[i * 3 + 2] = (Math.random() - 0.5) * 20;
  }
  const smokeGeo = trackGeo(new THREE.BufferGeometry());
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3));
  const smokeMat = new THREE.PointsMaterial({
    size: 0.85,
    map: mats.dustTex,
    color: 0x7c8692,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  extraMaterials.push(smokeMat);
  const smokeParticles = new THREE.Points(smokeGeo, smokeMat);
  root.add(smokeParticles);

  // =========================================================================
  // 8. CONNECTED AI WAYPOINT GRAPH ACROSS ALL FLOORS
  // =========================================================================
  const addWP = (id: string, x: number, y: number, z: number, neighbors: string[], requiresDoorId?: string) => {
    waypoints.set(id, { id, pos: new THREE.Vector3(x, y, z), neighbors, requiresDoorId });
  };

  addWP('gf_foyer_s', 0, 0.35, 9.5, ['gf_foyer_n', 'gf_living_door']);
  addWP('gf_foyer_n', 0, 0.35, 3.0, ['gf_foyer_s', 'gf_stair_bot', 'gf_lib_door', 'gf_dining_door']);
  addWP('gf_living_door', -4, 0.35, 6.0, ['gf_foyer_s', 'gf_living_c']);
  addWP('gf_living_c', -6.8, 0.35, 5.2, ['gf_living_door', 'gf_dining_s']);
  addWP('gf_dining_door', -4, 0.35, -1.0, ['gf_foyer_n', 'gf_dining_c']);
  addWP('gf_dining_s', -9.0, 0.35, 0.4, ['gf_living_c', 'gf_dining_c']);
  addWP('gf_dining_c', -6.2, 0.35, -1.2, ['gf_dining_door', 'gf_dining_s', 'gf_dining_n']);
  addWP('gf_dining_n', -9.0, 0.35, -4.5, ['gf_dining_c', 'gf_kitchen_c']);
  addWP('gf_kitchen_c', -9, 0.35, -9.0, ['gf_dining_n', 'gf_storage_c']);
  addWP('gf_storage_c', -1, 0.35, -9.0, ['gf_kitchen_c', 'base_stair_top']);
  addWP('gf_lib_door', 4, 0.35, 5.0, ['gf_foyer_n', 'gf_lib_c'], 'library_door');
  addWP('gf_lib_c', 7.2, 0.35, 5.5, ['gf_lib_door']);

  addWP('gf_stair_bot', 0, 0.45, 1.5, ['gf_foyer_n', 'stair_mid']);
  addWP('stair_mid', 0, 2.45, -1.5, ['gf_stair_bot', 'ff_corridor_c']);
  addWP('ff_corridor_c', 0, 4.55, -5.8, ['stair_mid', 'ff_corridor_w', 'ff_corridor_e', 'attic_stair_bot']);
  addWP('ff_corridor_w', -9, 4.55, -5.8, ['ff_corridor_c', 'ff_master_c', 'ff_guest_c']);
  addWP('ff_corridor_e', 9, 4.55, -5.8, ['ff_corridor_c', 'ff_child_c', 'ff_bath_c']);
  addWP('ff_master_c', -8.0, 4.55, 2.5, ['ff_corridor_w']);
  addWP('ff_child_c', 8.5, 4.55, 2.5, ['ff_corridor_e']);
  addWP('ff_guest_c', -8.8, 4.55, -9.5, ['ff_corridor_w']);
  addWP('ff_bath_c', 9, 4.55, -10.5, ['ff_corridor_e']);

  addWP('attic_stair_bot', 0, 4.55, -7.8, ['ff_corridor_c', 'attic_stair_top'], 'attic_secret_door');
  addWP('attic_stair_top', 0, 8.75, -12.8, ['attic_stair_bot', 'attic_side']);
  addWP('attic_side', -3.5, 8.75, -10.2, ['attic_stair_top', 'attic_c']);
  addWP('attic_c', 0, 8.75, -2.5, ['attic_side']);

  addWP('base_stair_top', 4.3, 0.35, -9.0, ['gf_storage_c', 'base_stair_bot'], 'basement_door');
  addWP('base_stair_bot', 13.0, -3.85, -9.0, ['base_stair_top', 'base_hall_c']);
  addWP('base_hall_c', 3.0, -3.85, -4.0, ['base_stair_bot', 'base_boiler_c', 'base_prep_c', 'base_lab_c']);
  addWP('base_boiler_c', -8.5, -3.85, -8.0, ['base_hall_c']);
  addWP('base_prep_c', -7.2, -3.85, 0.5, ['base_hall_c']);
  addWP('base_lab_c', 0, -3.85, 6.0, ['base_hall_c'], 'lab_door');

  return {
    root,
    colliders,
    slabOccluders,
    walkableZones,
    doors,
    lightSwitches,
    cabinets,
    swayingCurtains,
    hangingFixtures,
    hidingSpots,
    interactables,
    raycastMeshes,
    flickerLights,
    ambientMoonLights,
    waypoints,
    dustParticles,
    rainParticles,
    sparkParticles,
    spiritParticles,
    smokeParticles,
    mirrorGhostMesh,
    fallingPainting,
    fallingBottle,
    slidingChair,
    secretCompartmentDoor,
    libraryDrawerMesh,
    exitBeaconLight,
    dispose: () => {
      geometries.forEach((g) => g.dispose());
      extraMaterials.forEach((m) => m.dispose());
    },
  };
}
