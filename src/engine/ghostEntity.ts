import * as THREE from 'three';
import { Difficulty, GhostState, GraphicsQuality } from '../types/game';
import { getDifficultyConfig } from '../data/gameData';
import { BoxCollider, DoorObject, HidingSpotNode, WaypointNode } from './mansionBuilder';
import { soundEngine } from '../audio/SoundEngine';

const _toPlayer = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _moveVec = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _prevPos = new THREE.Vector3();

export class GhostAI {
  public group: THREE.Group;
  public state: GhostState = 'IDLE';
  public position = new THREE.Vector3(-9, 0.35, -4.5); // Starts in Dining/Ground Floor away from entrance
  public difficulty: Difficulty = 'normal';
  public graphicsQuality: GraphicsQuality = 'medium';
  public active = false;

  private headGroup: THREE.Group;
  private torsoGroup: THREE.Group;
  private leftArm: THREE.Group;
  private rightArm: THREE.Group;
  private leftEye: THREE.Mesh;
  private rightEye: THREE.Mesh;
  private eyeMat: THREE.MeshBasicMaterial;
  private auraLight: THREE.PointLight;
  private cloakMat: THREE.MeshStandardMaterial;

  private waypoints: Map<string, WaypointNode>;
  private doors: Map<string, DoorObject>;
  private wallColliders: BoxCollider[];
  private hidingSpots: HidingSpotNode[];

  private currentPath: THREE.Vector3[] = [];
  private pathRecalcTimer = 0;
  private sensorTimer = 0;
  private cachedInVision = false;
  private stateTimer = 0;
  private patrolIds = [
    'gf_living_c',
    'gf_dining_n',
    'gf_foyer_n',
    'ff_corridor_c',
    'ff_corridor_w',
    'ff_corridor_e',
    'gf_kitchen_c',
    'gf_lib_c',
    'base_hall_c',
  ];
  private patrolIdx = 0;
  private lastKnownPlayerPos = new THREE.Vector3();
  private investigateTarget = new THREE.Vector3();
  private inspectHideSpot: HidingSpotNode | null = null;
  private sawPlayerHide = false;
  private idleVoiceTimer = 6.0;
  private breathingTimer = 4.5;
  private footstepTimer = 0;
  private stuckTimer = 0;
  private attackCooldown = 0;
  private yaw = 0;
  private animTime = 0;

  private disposables: { dispose: () => void }[] = [];

  constructor(
    waypoints: Map<string, WaypointNode>,
    doors: Map<string, DoorObject>,
    colliders: BoxCollider[],
    hidingSpots: HidingSpotNode[],
    difficulty: Difficulty
  ) {
    this.waypoints = waypoints;
    this.doors = doors;
    this.wallColliders = colliders;
    this.hidingSpots = hidingSpots;
    this.difficulty = difficulty;

    this.group = new THREE.Group();
    this.torsoGroup = new THREE.Group();
    this.group.add(this.torsoGroup);

    // Composite horror silhouette (tall gaunt humanoid)
    this.cloakMat = new THREE.MeshStandardMaterial({
      color: 0x101216,
      roughness: 0.9,
      metalness: 0.05,
      transparent: true,
      opacity: 0.9,
    });
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xb7c0c4,
      roughness: 0.68,
      emissive: 0x0b1215,
    });
    this.eyeMat = new THREE.MeshBasicMaterial({ color: 0xbbe8ff });
    this.disposables.push(this.cloakMat, skinMat, this.eyeMat);

    // 1. Tattered lower shroud
    const skirtGeo = new THREE.ConeGeometry(0.42, 1.35, 10, 1, true);
    const skirt = new THREE.Mesh(skirtGeo, this.cloakMat);
    skirt.position.y = 0.72;
    this.torsoGroup.add(skirt);
    this.disposables.push(skirtGeo);

    // 2. Gaunt torso
    const torsoGeo = new THREE.CylinderGeometry(0.22, 0.29, 0.88, 8);
    const torso = new THREE.Mesh(torsoGeo, this.cloakMat);
    torso.position.y = 1.56;
    this.torsoGroup.add(torso);
    this.disposables.push(torsoGeo);

    // 3. Shoulders & collar
    const shGeo = new THREE.BoxGeometry(0.7, 0.18, 0.28);
    const shoulders = new THREE.Mesh(shGeo, this.cloakMat);
    shoulders.position.y = 1.94;
    this.torsoGroup.add(shoulders);
    this.disposables.push(shGeo);

    // 4. Head + Pale Distorted Face + Hair veil
    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 2.2, 0.04);
    const headGeo = new THREE.SphereGeometry(0.17, 12, 12);
    const head = new THREE.Mesh(headGeo, skinMat);
    head.scale.set(0.86, 1.22, 0.94);
    this.disposables.push(headGeo);

    const hairGeo = new THREE.ConeGeometry(0.22, 0.48, 9, 1, true);
    const hair = new THREE.Mesh(hairGeo, this.cloakMat);
    hair.position.set(0, -0.04, -0.04);
    this.disposables.push(hairGeo);

    // 5. Subtle glowing eyes
    const eyeGeo = new THREE.SphereGeometry(0.023, 6, 6);
    this.leftEye = new THREE.Mesh(eyeGeo, this.eyeMat);
    this.leftEye.position.set(-0.055, 0.03, 0.145);
    this.rightEye = new THREE.Mesh(eyeGeo, this.eyeMat);
    this.rightEye.position.set(0.055, 0.03, 0.145);
    this.disposables.push(eyeGeo);

    this.headGroup.add(head, hair, this.leftEye, this.rightEye);
    this.torsoGroup.add(this.headGroup);

    // 6-7. Elongated skeletal arms
    const armGeo = new THREE.CylinderGeometry(0.042, 0.024, 1.02, 7);
    this.disposables.push(armGeo);

    this.leftArm = new THREE.Group();
    this.leftArm.position.set(-0.35, 1.9, 0);
    const lMesh = new THREE.Mesh(armGeo, this.cloakMat);
    lMesh.position.y = -0.45;
    this.leftArm.add(lMesh);
    this.torsoGroup.add(this.leftArm);

    this.rightArm = new THREE.Group();
    this.rightArm.position.set(0.35, 1.9, 0);
    const rMesh = new THREE.Mesh(armGeo, this.cloakMat);
    rMesh.position.y = -0.45;
    this.rightArm.add(rMesh);
    this.torsoGroup.add(this.rightArm);

    // 8. Subtle cold spectral rim light
    this.auraLight = new THREE.PointLight(0x7ab4d4, 0.75, 4.8, 2);
    this.auraLight.position.set(0, 1.85, 0.25);
    this.group.add(this.auraLight);

    this.group.position.copy(this.position);
    this.group.visible = false;
  }

  public activate() {
    this.active = true;
    this.group.visible = true;
    this.state = 'PATROL';
    this.stateTimer = 0;
    this.sensorTimer = 0;
  }

  public reset(pos?: THREE.Vector3) {
    this.position.copy(pos ?? new THREE.Vector3(-9, 0.35, -4.5));
    this.group.position.copy(this.position);
    this.state = 'IDLE';
    this.active = false;
    this.group.visible = false;
    this.currentPath = [];
    this.inspectHideSpot = null;
    this.sawPlayerHide = false;
    this.cachedInVision = false;
    this.attackCooldown = 0;
    this.stuckTimer = 0;
  }

  public notifyNoise(sourcePos: THREE.Vector3, baseRadius: number) {
    if (!this.active) return;
    if (this.state === 'CHASE' || this.state === 'DETECT') return;
    const cfg = getDifficultyConfig(this.difficulty);
    const effectiveRadius = baseRadius * cfg.soundSensitivity;
    const dist = this.position.distanceTo(sourcePos);
    if (dist <= effectiveRadius) {
      this.investigateTarget.copy(sourcePos);
      this.state = 'INVESTIGATE';
      this.stateTimer = 7.5;
      this.pathRecalcTimer = 0;
      this.inspectHideSpot = null;
    }
  }

  private isDoorPassable(doorId: string): boolean {
    const d = this.doors.get(doorId);
    if (!d) return true;
    return !d.locked;
  }

  private openDoorsNearGhost() {
    for (const door of this.doors.values()) {
      if (door.locked || door.isOpen) continue;
      const p = door.pivot.position;
      const dx = Math.abs(p.x - this.position.x);
      const dz = Math.abs(p.z - this.position.z);
      const dy = Math.abs(p.y - this.position.y);
      if (dy < 1.6 && dx < 1.9 && dz < 1.9) {
        door.isOpen = true;
        door.targetAngle = door.openAngle;
        door.collider.enabled = false;
        soundEngine.playDoor('open', p);
      }
    }
  }

  private findClosestWaypoint(pos: THREE.Vector3): WaypointNode | null {
    let best: WaypointNode | null = null;
    let bestDist = Infinity;
    for (const wp of this.waypoints.values()) {
      if (wp.requiresDoorId && !this.isDoorPassable(wp.requiresDoorId)) continue;
      const dy = Math.abs(wp.pos.y - pos.y);
      const dist = wp.pos.distanceTo(pos) + dy * 2.5;
      if (dist < bestDist) {
        bestDist = dist;
        best = wp;
      }
    }
    return best;
  }

  private computePath(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] {
    const startWp = this.findClosestWaypoint(from);
    const goalWp = this.findClosestWaypoint(to);
    if (!startWp || !goalWp) return [to.clone()];
    if (startWp.id === goalWp.id) return [to.clone()];

    // Dijkstra shortest path across connected mansion nodes
    const dist = new Map<string, number>();
    const prev = new Map<string, string>();
    const queue = new Set<string>();

    for (const id of this.waypoints.keys()) {
      dist.set(id, Infinity);
    }
    dist.set(startWp.id, 0);
    queue.add(startWp.id);

    while (queue.size > 0) {
      let uId: string | null = null;
      let uDist = Infinity;
      for (const id of queue) {
        const d = dist.get(id) ?? Infinity;
        if (d < uDist) {
          uDist = d;
          uId = id;
        }
      }
      if (!uId || uId === goalWp.id) break;
      queue.delete(uId);

      const uNode = this.waypoints.get(uId)!;
      for (const vId of uNode.neighbors) {
        const vNode = this.waypoints.get(vId);
        if (!vNode) continue;
        if (vNode.requiresDoorId && !this.isDoorPassable(vNode.requiresDoorId)) continue;

        const alt = uDist + uNode.pos.distanceTo(vNode.pos);
        if (alt < (dist.get(vId) ?? Infinity)) {
          dist.set(vId, alt);
          prev.set(vId, uId);
          queue.add(vId);
        }
      }
    }

    const path: THREE.Vector3[] = [];
    let cur: string | undefined = goalWp.id;
    while (cur && cur !== startWp.id) {
      const node = this.waypoints.get(cur);
      if (node) path.unshift(node.pos.clone());
      cur = prev.get(cur);
    }
    path.push(to.clone());
    return path;
  }

  private findNearbyHidingSpot(pos: THREE.Vector3, maxDist: number): HidingSpotNode | null {
    let best: HidingSpotNode | null = null;
    let bestD = maxDist;
    for (let i = 0; i < this.hidingSpots.length; i++) {
      const hs = this.hidingSpots[i];
      const dy = Math.abs(hs.exitPos.y - pos.y);
      if (dy > 1.8) continue;
      const d = hs.exitPos.distanceTo(pos);
      if (d < bestD) {
        bestD = d;
        best = hs;
      }
    }
    return best;
  }

  private hasLineOfSight(playerPos: THREE.Vector3, playerCrouching: boolean): boolean {
    _rayOrigin.set(this.position.x, this.position.y + 1.85, this.position.z);
    const targetEyeY = playerPos.y + (playerCrouching ? 0.92 : 1.48);
    _rayDir.set(playerPos.x, targetEyeY, playerPos.z).sub(_rayOrigin);
    const totalDist = _rayDir.length();
    if (totalDist < 0.1) return true;
    _rayDir.divideScalar(totalDist);

    // Step ray against wall/closed-door/furniture AABBs (allocation-free)
    const step = 0.42;
    const steps = Math.floor(totalDist / step);
    for (let i = 1; i < steps; i++) {
      const px = _rayOrigin.x + _rayDir.x * (i * step);
      const py = _rayOrigin.y + _rayDir.y * (i * step);
      const pz = _rayOrigin.z + _rayDir.z * (i * step);
      for (let c = 0; c < this.wallColliders.length; c++) {
        const box = this.wallColliders[c];
        if (!box.enabled) continue;
        if (
          px >= box.minX &&
          px <= box.maxX &&
          py >= box.minY &&
          py <= box.maxY &&
          pz >= box.minZ &&
          pz <= box.maxZ
        ) {
          return false;
        }
      }
    }
    return true;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    playerHiding: boolean,
    playerCrouching: boolean,
    playerFlashlight: boolean,
    onAttackPlayer: (damage: number) => void,
    onFlushHidingPlayer?: () => void
  ) {
    if (!this.active) return;

    this.animTime += dt;
    if (this.attackCooldown > 0) this.attackCooldown -= dt;

    const cfg = getDifficultyConfig(this.difficulty);
    _toPlayer.copy(playerPos).sub(this.position);
    const distToPlayer = _toPlayer.length();

    // Throttled vision & LOS sensor (scaled by quality tier for mobile battery/CPU efficiency)
    this.sensorTimer -= dt;
    if (this.sensorTimer <= 0) {
      this.sensorTimer =
        this.graphicsQuality === 'low' ? 0.22 : this.graphicsQuality === 'medium' ? 0.15 : 0.12;
      _forward.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
      const flatLen = Math.hypot(_toPlayer.x, _toPlayer.z);
      let inVision = false;

      if (!playerHiding && Math.abs(_toPlayer.y) < 3.2) {
        let detectRadius = cfg.ghostDetectRange * (playerFlashlight ? 1.25 : 1.0);
        let fovHalf = cfg.ghostVisionAngle;
        if (playerCrouching) {
          detectRadius *= 0.65;
          fovHalf *= 0.82;
        }

        if (flatLen < detectRadius) {
          const dot =
            flatLen > 0.01
              ? (_forward.x * _toPlayer.x + _forward.z * _toPlayer.z) / flatLen
              : 1;
          const angle = Math.acos(THREE.MathUtils.clamp(dot, -1, 1));
          const closeSense = playerCrouching ? 1.9 : 2.8;
          if (angle <= fovHalf || distToPlayer < closeSense) {
            if (this.hasLineOfSight(playerPos, playerCrouching)) {
              inVision = true;
            }
          }
        }
      }
      this.cachedInVision = inVision;
    }

    const inVision = this.cachedInVision;

    // Distant haunted sounds & breathing in passive/search states
    this.idleVoiceTimer -= dt;
    if (this.idleVoiceTimer <= 0) {
      this.idleVoiceTimer = 9 + Math.random() * 10;
      if ((this.state === 'IDLE' || this.state === 'PATROL') && distToPlayer < 22) {
        soundEngine.playWhisper(this.position);
      }
    }
    this.breathingTimer -= dt;
    if (this.breathingTimer <= 0) {
      this.breathingTimer = this.state === 'SEARCH' ? 2.8 : 4.6;
      if ((this.state === 'PATROL' || this.state === 'INVESTIGATE' || this.state === 'SEARCH') && distToPlayer < 14) {
        soundEngine.playGhostBreathing(this.position);
      }
    }

    // Finite State Machine transitions
    switch (this.state) {
      case 'IDLE': {
        this.stateTimer -= dt;
        if (inVision) {
          this.state = 'DETECT';
          this.stateTimer = playerCrouching ? 0.72 : 0.5;
          this.lastKnownPlayerPos.copy(playerPos);
          soundEngine.playScareSting();
        } else if (this.stateTimer <= 0) {
          this.state = 'PATROL';
          this.currentPath = [];
        }
        break;
      }
      case 'PATROL': {
        if (inVision) {
          this.state = 'DETECT';
          this.stateTimer = playerCrouching ? 0.72 : 0.5;
          this.lastKnownPlayerPos.copy(playerPos);
          soundEngine.playScareSting();
        } else if (this.currentPath.length === 0) {
          // Pick next reachable patrol point
          let picked: WaypointNode | undefined;
          for (let tries = 0; tries < this.patrolIds.length; tries++) {
            this.patrolIdx = (this.patrolIdx + 1) % this.patrolIds.length;
            const cand = this.waypoints.get(this.patrolIds[this.patrolIdx]);
            if (cand && (!cand.requiresDoorId || this.isDoorPassable(cand.requiresDoorId))) {
              picked = cand;
              break;
            }
          }
          if (picked) {
            this.currentPath = this.computePath(this.position, picked.pos);
          }
        }
        break;
      }
      case 'INVESTIGATE': {
        this.stateTimer -= dt;
        if (inVision) {
          this.state = 'DETECT';
          this.stateTimer = 0.42;
          this.lastKnownPlayerPos.copy(playerPos);
          soundEngine.playScareSting();
        } else if (this.pathRecalcTimer <= 0) {
          this.currentPath = this.computePath(this.position, this.investigateTarget);
          this.pathRecalcTimer = 1.5;
        }
        if (this.stateTimer <= 0 || this.position.distanceTo(this.investigateTarget) < 1.3) {
          this.state = 'SEARCH';
          this.stateTimer = cfg.ghostSearchTime;
          this.inspectHideSpot = this.findNearbyHidingSpot(this.investigateTarget, 6.5);
          if (this.inspectHideSpot) {
            this.currentPath = this.computePath(this.position, this.inspectHideSpot.exitPos);
          }
        }
        break;
      }
      case 'DETECT': {
        this.stateTimer -= dt;
        this.yaw = Math.atan2(_toPlayer.x, _toPlayer.z);
        if (!inVision && this.stateTimer < 0.2 && !playerHiding) {
          // Brief glance lost before full lock
          this.lastKnownPlayerPos.copy(playerPos);
        }
        if (this.stateTimer <= 0) {
          this.state = 'CHASE';
          this.stateTimer = 4.5 * cfg.hideTolerance;
          this.pathRecalcTimer = 0;
          this.sawPlayerHide = false;
          soundEngine.playGhostScream(this.position);
        }
        break;
      }
      case 'CHASE': {
        if (playerHiding) {
          // Did ghost directly see the player dive into the wardrobe nearby?
          this.sawPlayerHide = distToPlayer < 6.5 * (1 / cfg.hideTolerance) && this.hasLineOfSight(playerPos, false);
          this.state = 'SEARCH';
          this.stateTimer = cfg.ghostSearchTime;
          this.inspectHideSpot = this.findNearbyHidingSpot(this.lastKnownPlayerPos, 6.5);
          const target = this.inspectHideSpot ? this.inspectHideSpot.exitPos : this.lastKnownPlayerPos;
          this.currentPath = this.computePath(this.position, target);
          break;
        }

        if (inVision) {
          this.lastKnownPlayerPos.copy(playerPos);
          this.stateTimer = 4.5 * cfg.hideTolerance;
        } else {
          this.stateTimer -= dt;
          if (this.stateTimer <= 0) {
            this.state = 'SEARCH';
            this.stateTimer = cfg.ghostSearchTime;
            this.inspectHideSpot = this.findNearbyHidingSpot(this.lastKnownPlayerPos, 6.5);
            const target = this.inspectHideSpot ? this.inspectHideSpot.exitPos : this.lastKnownPlayerPos;
            this.currentPath = this.computePath(this.position, target);
          }
        }

        if (this.pathRecalcTimer <= 0) {
          this.currentPath = this.computePath(this.position, this.lastKnownPlayerPos);
          this.pathRecalcTimer = this.graphicsQuality === 'low' ? 0.72 : 0.55;
        }

        // Attack check with damage cooldown
        if (distToPlayer < 1.55 && this.attackCooldown <= 0) {
          this.attackCooldown = 2.2;
          onAttackPlayer(cfg.ghostDamage);
        }
        break;
      }
      case 'SEARCH': {
        this.stateTimer -= dt;
        if (inVision) {
          this.state = 'CHASE';
          this.lastKnownPlayerPos.copy(playerPos);
          this.stateTimer = 4.5 * cfg.hideTolerance;
          this.inspectHideSpot = null;
          this.sawPlayerHide = false;
        } else if (
          playerHiding &&
          this.inspectHideSpot &&
          this.position.distanceTo(this.inspectHideSpot.exitPos) < 1.35
        ) {
          // Ghost is standing right outside the wardrobe inspecting it!
          const wx = this.inspectHideSpot.wardrobePos.x - this.position.x;
          const wz = this.inspectHideSpot.wardrobePos.z - this.position.z;
          this.yaw = Math.atan2(wx, wz);

          if (this.sawPlayerHide && this.stateTimer < cfg.ghostSearchTime - 1.3 && this.attackCooldown <= 0) {
            this.sawPlayerHide = false;
            this.attackCooldown = 2.4;
            onFlushHidingPlayer?.();
            onAttackPlayer(cfg.ghostDamage);
            this.state = 'CHASE';
            this.stateTimer = 4.0;
          } else if (this.stateTimer <= 0) {
            this.inspectHideSpot = null;
            this.state = 'IDLE';
            this.stateTimer = 2.0;
            this.currentPath = [];
          }
        } else if (this.stateTimer <= 0) {
          this.inspectHideSpot = null;
          this.sawPlayerHide = false;
          this.state = 'IDLE';
          this.stateTimer = 2.2;
          this.currentPath = [];
        }
        break;
      }
    }

    this.pathRecalcTimer -= dt;

    // Move along path
    const speed =
      this.state === 'CHASE'
        ? cfg.ghostChaseSpeed
        : this.state === 'INVESTIGATE'
          ? cfg.ghostPatrolSpeed * 1.18
          : this.state === 'IDLE' || this.state === 'DETECT'
            ? 0
            : cfg.ghostPatrolSpeed;

    if (speed > 0 && this.currentPath.length > 0) {
      this.openDoorsNearGhost();
      _prevPos.copy(this.position);

      const target = this.currentPath[0];
      _moveVec.copy(target).sub(this.position);
      const dist = _moveVec.length();
      if (dist < 0.45) {
        this.currentPath.shift();
        this.stuckTimer = 0;
        if (this.currentPath.length === 0 && this.state === 'PATROL') {
          // Pause briefly in IDLE between patrol legs
          this.state = 'IDLE';
          this.stateTimer = 1.8 + Math.random() * 1.6;
        }
      } else {
        _moveVec.divideScalar(dist);
        const stepDist = Math.min(dist, speed * dt);
        this.position.addScaledVector(_moveVec, stepDist);
        const targetYaw = Math.atan2(_moveVec.x, _moveVec.z);
        let diff = targetYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * Math.min(1, dt * 8);

        if (_prevPos.distanceToSquared(this.position) < 0.00001) {
          this.stuckTimer += dt;
          if (this.stuckTimer > 2.5) {
            this.currentPath = [];
            this.stuckTimer = 0;
          }
        } else {
          this.stuckTimer = 0;
        }

        this.footstepTimer -= dt;
        if (this.footstepTimer <= 0) {
          this.footstepTimer = this.state === 'CHASE' ? 0.32 : 0.6;
          soundEngine.playGhostFootstep(this.position);
        }
      }
    }

    // Unnatural horror animations & supernatural shimmer
    this.group.position.copy(this.position);
    this.group.position.y += Math.sin(this.animTime * 2.6) * 0.055;
    this.group.rotation.y = this.yaw;

    this.torsoGroup.rotation.z =
      this.state === 'CHASE'
        ? Math.sin(this.animTime * 5.2) * 0.07
        : Math.sin(this.animTime * 1.4) * 0.03;

    const twitch =
      this.state === 'CHASE' || this.state === 'DETECT'
        ? Math.sin(this.animTime * 23) * 0.16
        : Math.sin(this.animTime * 1.8) * 0.07;
    this.headGroup.rotation.z = twitch;

    const armRaise =
      this.state === 'CHASE'
        ? -1.2 + Math.sin(this.animTime * 6.5) * 0.12
        : -0.25 + Math.sin(this.animTime * 2.2) * 0.14;
    this.leftArm.rotation.x = armRaise;
    this.rightArm.rotation.x = armRaise + Math.cos(this.animTime * 2.7) * 0.16;

    // Subtle transparency flicker & eye color shift during chase
    this.cloakMat.opacity = 0.84 + Math.sin(this.animTime * 3.8) * 0.08;
    if (this.state === 'CHASE' || this.state === 'DETECT') {
      this.eyeMat.color.setHex(0xff9a8a);
      this.auraLight.color.setHex(0xc86464);
      this.auraLight.intensity = 1.45;
    } else {
      this.eyeMat.color.setHex(0xbbe8ff);
      this.auraLight.color.setHex(0x7ab4d4);
      this.auraLight.intensity = 0.7;
    }
  }

  public dispose() {
    this.disposables.forEach((d) => d.dispose());
  }
}
