import * as THREE from 'three';
import { BuiltMansion, DoorObject } from './mansionBuilder';
import { GhostAI } from './ghostEntity';
import { soundEngine } from '../audio/SoundEngine';

export type ParanormalEventId =
  | 'sudden_door_closure'
  | 'flickering_lights'
  | 'falling_painting'
  | 'falling_bottle'
  | 'moving_shadow'
  | 'moving_furniture'
  | 'mirror_apparition'
  | 'whispering'
  | 'behind_footsteps'
  | 'flashlight_disturbance'
  | 'supernatural_appearance';

export interface HorrorDirectorCallbacks {
  onDistortionPulse: () => void;
  onCameraImpulse: (fovDelta: number, shakeMag: number, duration: number) => void;
  onFlashlightStrobe: (duration: number) => void;
  onNotification: (msg: string, tone?: 'info' | 'warning' | 'mission' | 'horror') => void;
}

export interface HorrorUpdateContext {
  dt: number;
  elapsed: number;
  playerPos: THREE.Vector3;
  playerYaw: number;
  playerPitch: number;
  currentArea: string;
  isIndoor: boolean;
  isHiding: boolean;
  flashlightOn: boolean;
  mainDoorLocked: boolean;
  solvedCount: number;
  evidenceCount: number;
  ghostDistance: number;
}

const _camForward = new THREE.Vector3();
const _toTarget = new THREE.Vector3();
const _spatialTmp = new THREE.Vector3();
const _mirrorPos = new THREE.Vector3(6.2, 6.3, -13.68);
const _chairWorldPos = new THREE.Vector3();

interface QueuedFootstep {
  delay: number;
  worldPos: THREE.Vector3;
}

export class HorrorDirector {
  private scene: THREE.Scene;
  private mansion: BuiltMansion;
  private ghost: GhostAI;
  private callbacks: HorrorDirectorCallbacks;

  private shadowSilhouette: THREE.Mesh;
  private shadowMat: THREE.MeshBasicMaterial;
  private shadowGeo: THREE.BufferGeometry;

  private distantApparition: THREE.Group;
  private appBodyMat: THREE.MeshBasicMaterial;
  private appEyeMat: THREE.MeshBasicMaterial;
  private appGeos: THREE.BufferGeometry[] = [];

  // Progression & state tracking
  private triggeredOneShots = new Set<string>();
  private lastArea = '';
  private timeInRoom = 0;
  private tension = 0;
  private ambientTimer = 14;
  private roomSoundTimer = 9;
  private jumpscareCooldown = 0;
  private suspicionTimer = 0;

  // Active event animation states
  private mirrorTimer = 0;
  private shadowCrossTimer = 0;
  private shadowVelocityX = 5.2;
  private apparitionTimer = 0;
  private paintingFallAnim = 0;
  private bottleFallAnim = 0;
  private chairSlideAnim = 0;
  private behindStepQueue: QueuedFootstep[] = [];

  constructor(
    scene: THREE.Scene,
    mansion: BuiltMansion,
    ghost: GhostAI,
    callbacks: HorrorDirectorCallbacks
  ) {
    this.scene = scene;
    this.mansion = mansion;
    this.ghost = ghost;
    this.callbacks = callbacks;

    // 1. Moving Shadow Silhouette (Event 4)
    this.shadowGeo = new THREE.BoxGeometry(0.58, 1.98, 0.22);
    this.shadowMat = new THREE.MeshBasicMaterial({
      color: 0x030306,
      transparent: true,
      opacity: 0,
    });
    this.shadowSilhouette = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    this.shadowSilhouette.visible = false;
    this.scene.add(this.shadowSilhouette);

    // 2. Distant Supernatural Apparition (Event 10)
    this.distantApparition = new THREE.Group();
    this.appBodyMat = new THREE.MeshBasicMaterial({
      color: 0x0c1118,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.appEyeMat = new THREE.MeshBasicMaterial({
      color: 0xaadfff,
      transparent: true,
      opacity: 0,
    });

    const robeGeo = new THREE.CylinderGeometry(0.2, 0.44, 1.78, 10);
    this.appGeos.push(robeGeo);
    const robe = new THREE.Mesh(robeGeo, this.appBodyMat);
    robe.position.y = 0.89;

    const headGeo = new THREE.SphereGeometry(0.17, 10, 10);
    this.appGeos.push(headGeo);
    const head = new THREE.Mesh(headGeo, this.appBodyMat);
    head.position.y = 1.96;

    const eyeGeo = new THREE.SphereGeometry(0.025, 6, 6);
    this.appGeos.push(eyeGeo);
    const eyeL = new THREE.Mesh(eyeGeo, this.appEyeMat);
    eyeL.position.set(-0.055, 1.98, 0.145);
    const eyeR = new THREE.Mesh(eyeGeo, this.appEyeMat);
    eyeR.position.set(0.055, 1.98, 0.145);

    this.distantApparition.add(robe, head, eyeL, eyeR);
    this.distantApparition.visible = false;
    this.scene.add(this.distantApparition);
  }

  public bindMansionAndGhost(mansion: BuiltMansion, ghost: GhostAI) {
    this.mansion = mansion;
    this.ghost = ghost;
    this.reset();
  }

  public reset() {
    this.triggeredOneShots.clear();
    this.lastArea = '';
    this.timeInRoom = 0;
    this.tension = 0;
    this.ambientTimer = 14;
    this.roomSoundTimer = 9;
    this.jumpscareCooldown = 0;
    this.suspicionTimer = 0;

    this.mirrorTimer = 0;
    this.shadowCrossTimer = 0;
    this.apparitionTimer = 0;
    this.paintingFallAnim = 0;
    this.bottleFallAnim = 0;
    this.chairSlideAnim = 0;
    this.behindStepQueue = [];

    this.shadowSilhouette.visible = false;
    this.shadowMat.opacity = 0;
    this.distantApparition.visible = false;
    this.appBodyMat.opacity = 0;
    this.appEyeMat.opacity = 0;
  }

  public get isSuspicionActive(): boolean {
    return (
      this.suspicionTimer > 0 ||
      this.mirrorTimer > 0 ||
      this.apparitionTimer > 0 ||
      this.shadowCrossTimer > 0
    );
  }

  public get tensionLevel(): number {
    return this.tension;
  }

  public hasTriggered(eventKey: string): boolean {
    return this.triggeredOneShots.has(eventKey);
  }

  public update(ctx: HorrorUpdateContext) {
    const { dt, elapsed, playerPos, playerYaw, playerPitch } = ctx;

    // Room dwell timer & area transition tracking
    if (ctx.currentArea !== this.lastArea) {
      this.lastArea = ctx.currentArea;
      this.timeInRoom = 0;
    } else {
      this.timeInRoom += dt;
    }

    // Dynamic tension 0..1 from mission progress & ghost distance
    const missionRatio = Math.min(1, (ctx.solvedCount + ctx.evidenceCount * 0.6) / 6.5);
    const proxRatio = ctx.ghostDistance < 18 ? 1 - ctx.ghostDistance / 18 : 0;
    this.tension = Math.min(1, Math.max(missionRatio * 0.72, proxRatio));

    if (this.jumpscareCooldown > 0) this.jumpscareCooldown -= dt;
    if (this.suspicionTimer > 0) this.suspicionTimer -= dt;

    // Compute camera forward vector once per frame
    const cosPitch = Math.cos(playerPitch);
    _camForward.set(
      -Math.sin(playerYaw) * cosPitch,
      Math.sin(playerPitch),
      -Math.cos(playerYaw) * cosPitch
    ).normalize();

    this.updateActiveAnimations(ctx);

    if (!ctx.isIndoor || ctx.isHiding) return;

    // =========================================================================
    // LOCATION & CONTEXTUAL PARANORMAL TRIGGERS (Events 1–10)
    // =========================================================================

    // Event 5: Moving Furniture (Dining Room Chair slides ONLY when not staring directly at it)
    if (
      !this.triggeredOneShots.has('moving_furniture') &&
      playerPos.x < -4.2 &&
      playerPos.x > -12.5 &&
      playerPos.z < 1.5 &&
      playerPos.z > -5.5 &&
      playerPos.y < 2.0
    ) {
      this.mansion.slidingChair.getWorldPosition(_chairWorldPos);
      _toTarget.copy(_chairWorldPos).sub(playerPos).normalize();
      const lookDot = _camForward.dot(_toTarget);
      if (lookDot < 0.55) {
        this.triggerEvent('moving_furniture', ctx);
      }
    }

    // Event 3b: Storage Room Bottle Falls
    if (
      !this.triggeredOneShots.has('falling_bottle') &&
      Math.abs(playerPos.x) < 3.8 &&
      playerPos.z < -8.0 &&
      playerPos.y < 2.0
    ) {
      this.triggerEvent('falling_bottle', ctx);
    }

    // Event 3a: First Floor Corridor Painting Falls
    if (
      !this.triggeredOneShots.has('falling_painting') &&
      playerPos.y > 4.0 &&
      playerPos.z < -4.4 &&
      playerPos.x < -5.0
    ) {
      this.triggerEvent('falling_painting', ctx);
    }

    // Event 6: Bathroom Mirror Apparition (Controlled Jumpscare #1)
    if (
      !this.triggeredOneShots.has('mirror_apparition') &&
      playerPos.y > 4.0 &&
      playerPos.x > 4.5 &&
      playerPos.z < -8.0
    ) {
      this.triggerEvent('mirror_apparition', ctx);
    }

    // Event 4: Moving Shadow crosses First Floor Corridor
    if (
      !this.triggeredOneShots.has('moving_shadow') &&
      playerPos.y > 4.0 &&
      Math.abs(playerPos.x) < 3.5 &&
      playerPos.z < -4.5
    ) {
      this.triggerEvent('moving_shadow', ctx);
    }

    // Event 1: Sudden Door Closure on First Floor or Basement approach
    if (
      ctx.mainDoorLocked &&
      !this.triggeredOneShots.has('sudden_door_closure') &&
      this.timeInRoom > 2.0
    ) {
      const candidate = this.findNearbyOpenInteriorDoor(playerPos, 5.2);
      if (candidate) {
        this.triggerDoorSlam(candidate);
        this.triggeredOneShots.add('sudden_door_closure');
      }
    }

    // Event 10: Supernatural Apparition down Basement Corridor or Upper Hall
    if (
      ctx.mainDoorLocked &&
      !this.triggeredOneShots.has('supernatural_appearance') &&
      (ctx.solvedCount >= 1 || playerPos.y < -1.5) &&
      (Math.abs(playerPos.x) < 3.2 || playerPos.y < -1.5) &&
      this.jumpscareCooldown <= 0
    ) {
      this.triggerEvent('supernatural_appearance', ctx);
    }

    // =========================================================================
    // PERIODIC ROOM SOUNDS & ESCALATING HORROR DIRECTOR POOL
    // =========================================================================
    if (ctx.mainDoorLocked) {
      this.roomSoundTimer -= dt;
      if (this.roomSoundTimer <= 0) {
        this.roomSoundTimer = 10 + Math.random() * 11;
        this.playLocationAmbientSound(playerPos, playerYaw);
      }

      this.ambientTimer -= dt;
      if (this.ambientTimer <= 0) {
        // Higher tension -> shorter gaps between paranormal disturbances
        const minGap = THREE.MathUtils.lerp(18, 9.5, this.tension);
        this.ambientTimer = minGap + Math.random() * 11;
        this.triggerDynamicEvent(ctx);
      }
    }
    void elapsed;
  }

  public triggerEvent(id: ParanormalEventId, ctx: HorrorUpdateContext): boolean {
    const { playerPos, playerYaw } = ctx;

    switch (id) {
      case 'sudden_door_closure': {
        const door = this.findNearbyOpenInteriorDoor(playerPos, 7.5);
        if (!door) return false;
        this.triggerDoorSlam(door);
        this.suspicionTimer = 4.0;
        return true;
      }

      case 'flickering_lights': {
        let pulsed = 0;
        let soundPos: THREE.Vector3 | undefined;
        for (let i = 0; i < this.mansion.flickerLights.length; i++) {
          const fl = this.mansion.flickerLights[i];
          if (!fl.userEnabled || fl.labOnly) continue;
          if (fl.light.position.distanceTo(playerPos) < 12) {
            fl.surgeTimer = 2.6;
            if (!soundPos) soundPos = fl.light.position;
            pulsed++;
          }
        }
        if (pulsed === 0) return false;
        soundEngine.playPipeNoise(soundPos ?? playerPos);
        this.suspicionTimer = 3.5;
        return true;
      }

      case 'falling_painting': {
        this.triggeredOneShots.add('falling_painting');
        this.paintingFallAnim = 0.01;
        _spatialTmp.set(-12.2, 5.5, -7.32);
        soundEngine.playDoor('slam', _spatialTmp);
        this.ghost.notifyNoise(_spatialTmp, 13);
        this.triggerControlledScare('scare_painting', -3.5, 0.035, 0.28);
        return true;
      }

      case 'falling_bottle': {
        this.triggeredOneShots.add('falling_bottle');
        this.bottleFallAnim = 0.01;
        _spatialTmp.set(-3.3, 1.4, -12.0);
        soundEngine.playMetallicClang(_spatialTmp);
        this.ghost.notifyNoise(_spatialTmp, 11);
        return true;
      }

      case 'moving_shadow': {
        this.triggeredOneShots.add('moving_shadow');
        const onFirstFloor = playerPos.y > 3.2;
        if (onFirstFloor) {
          this.shadowSilhouette.position.set(-4.5, 5.5, -6.2);
          this.shadowVelocityX = 5.2;
        } else {
          this.shadowSilhouette.position.set(-4.0, playerPos.y + 1.0, playerPos.z - 6.5);
          this.shadowVelocityX = 5.0;
        }
        this.shadowMat.opacity = 0.86;
        this.shadowSilhouette.visible = true;
        this.shadowCrossTimer = 1.65;
        soundEngine.playWhisper(this.shadowSilhouette.position);
        this.suspicionTimer = 4.5;
        return true;
      }

      case 'moving_furniture': {
        this.triggeredOneShots.add('moving_furniture');
        this.chairSlideAnim = 0.01;
        this.mansion.slidingChair.getWorldPosition(_chairWorldPos);
        soundEngine.playCreak(0.45, _chairWorldPos);
        this.suspicionTimer = 4.0;
        return true;
      }

      case 'mirror_apparition': {
        this.triggeredOneShots.add('mirror_apparition');
        this.mirrorTimer = 1.45;
        this.triggerControlledScare('scare_mirror', -7.0, 0.045, 0.45, _mirrorPos);
        this.suspicionTimer = 5.0;
        return true;
      }

      case 'whispering': {
        const side = Math.random() < 0.5 ? -1 : 1;
        const angle = playerYaw + side * (Math.PI * 0.55) + Math.PI * 0.2;
        _spatialTmp.set(
          playerPos.x - Math.sin(angle) * 3.8,
          playerPos.y + 1.5,
          playerPos.z - Math.cos(angle) * 3.8
        );
        soundEngine.playWhisper(_spatialTmp);
        this.suspicionTimer = 3.0;
        return true;
      }

      case 'behind_footsteps': {
        if (this.behindStepQueue.length > 0) return false;
        const stepCount = 4 + (Math.random() > 0.5 ? 1 : 0);
        for (let i = 0; i < stepCount; i++) {
          const dist = 7.6 - i * 1.25;
          const pos = new THREE.Vector3(
            playerPos.x + Math.sin(playerYaw) * dist + (i % 2 === 0 ? -0.18 : 0.18),
            playerPos.y + 0.1,
            playerPos.z + Math.cos(playerYaw) * dist
          );
          this.behindStepQueue.push({
            delay: i * 0.42,
            worldPos: pos,
          });
        }
        this.suspicionTimer = 4.5;
        return true;
      }

      case 'flashlight_disturbance': {
        if (!ctx.flashlightOn) return false;
        this.callbacks.onFlashlightStrobe(1.55);
        soundEngine.playFlashlightClick();
        return true;
      }

      case 'supernatural_appearance': {
        this.triggeredOneShots.add('supernatural_appearance');
        const dist = 10.5;
        const appX = THREE.MathUtils.clamp(playerPos.x - Math.sin(playerYaw) * dist, -12, 12);
        const appZ = THREE.MathUtils.clamp(playerPos.z - Math.cos(playerYaw) * dist, -12, 10);
        this.distantApparition.position.set(appX, playerPos.y, appZ);
        this.distantApparition.rotation.y = Math.atan2(playerPos.x - appX, playerPos.z - appZ);
        this.distantApparition.visible = true;
        this.appBodyMat.opacity = 0.85;
        this.appEyeMat.opacity = 0.9;
        this.apparitionTimer = 1.75;

        soundEngine.playGhostBreathing(this.distantApparition.position);
        this.triggerControlledScare('scare_apparition', -5.5, 0.032, 0.4, this.distantApparition.position);
        this.suspicionTimer = 6.0;
        return true;
      }
    }
  }

  private triggerDynamicEvent(ctx: HorrorUpdateContext) {
    const roll = Math.random();
    if (roll < 0.2) {
      this.triggerEvent('whispering', ctx);
    } else if (roll < 0.38) {
      this.triggerEvent('behind_footsteps', ctx);
    } else if (roll < 0.56) {
      this.triggerEvent('flickering_lights', ctx);
    } else if (roll < 0.74) {
      if (!this.triggerEvent('flashlight_disturbance', ctx)) {
        this.triggerEvent('whispering', ctx);
      }
    } else if (roll < 0.9) {
      if (!this.triggerEvent('sudden_door_closure', ctx)) {
        this.triggerEvent('behind_footsteps', ctx);
      }
    } else {
      // Secondary moving shadow across distant corridor if not already active
      if (this.shadowCrossTimer <= 0) {
        this.shadowSilhouette.position.set(-4.0, ctx.playerPos.y + 1.0, ctx.playerPos.z - 8.0);
        this.shadowVelocityX = 5.4;
        this.shadowMat.opacity = 0.75;
        this.shadowSilhouette.visible = true;
        this.shadowCrossTimer = 1.35;
        soundEngine.playWhisper(this.shadowSilhouette.position);
        this.suspicionTimer = 3.5;
      }
    }
  }

  private triggerDoorSlam(door: DoorObject) {
    door.isOpen = false;
    door.targetAngle = 0;
    door.collider.enabled = true;
    door.interactMesh.userData.lastSlammedAt = performance.now();
    soundEngine.playDoor('slam', door.pivot.position);
    this.callbacks.onCameraImpulse(-2.5, 0.03, 0.25);
  }

  private triggerControlledScare(
    scareId: string,
    fovDelta: number,
    shakeMag: number,
    dur: number,
    soundPos?: THREE.Vector3
  ) {
    if (this.triggeredOneShots.has(scareId) || this.jumpscareCooldown > 0) return;
    this.triggeredOneShots.add(scareId);
    this.jumpscareCooldown = 26; // Prevent exhausting or repetitive scares
    this.callbacks.onDistortionPulse();
    this.callbacks.onCameraImpulse(fovDelta, shakeMag, dur);
    if (soundPos) {
      soundEngine.playGhostScream(soundPos);
    } else {
      soundEngine.playScareSting();
    }
  }

  private findNearbyOpenInteriorDoor(playerPos: THREE.Vector3, maxDist: number): DoorObject | null {
    for (const door of this.mansion.doors.values()) {
      if (door.locked || !door.isOpen || door.id === 'main_entrance') continue;
      const p = door.pivot.position;
      if (Math.abs(p.y - playerPos.y) < 1.8 && p.distanceTo(playerPos) < maxDist) {
        return door;
      }
    }
    return null;
  }

  private playLocationAmbientSound(playerPos: THREE.Vector3, playerYaw: number) {
    const sideAngle = playerYaw + (Math.random() < 0.5 ? -1 : 1) * 1.1;
    _spatialTmp.set(
      playerPos.x - Math.sin(sideAngle) * 5.2,
      playerPos.y + 1.1,
      playerPos.z - Math.cos(sideAngle) * 5.2
    );
    if (playerPos.y < -1.5) {
      if (Math.random() < 0.55) {
        soundEngine.playPipeNoise(_spatialTmp);
      } else {
        soundEngine.playMetallicClang(_spatialTmp);
      }
    } else {
      soundEngine.playCreak(0.28 + Math.random() * 0.16, _spatialTmp);
    }
  }

  private updateActiveAnimations(ctx: HorrorUpdateContext) {
    const { dt, elapsed, playerPos } = ctx;

    // Mirror apparition: vanishes immediately if player turns away!
    if (this.mirrorTimer > 0) {
      this.mirrorTimer -= dt;
      _toTarget.copy(_mirrorPos).sub(playerPos).normalize();
      const lookDot = _camForward.dot(_toTarget);
      if (lookDot < 0.35) {
        this.mirrorTimer = 0;
      }
      const mat = this.mansion.mirrorGhostMesh.material as THREE.MeshBasicMaterial;
      mat.opacity = this.mirrorTimer > 0 ? Math.min(0.84, this.mirrorTimer * 1.2) : 0;
    }

    // Moving shadow glide & fade
    if (this.shadowCrossTimer > 0) {
      this.shadowCrossTimer -= dt;
      this.shadowSilhouette.position.x += dt * this.shadowVelocityX;
      this.shadowMat.opacity = Math.min(0.86, Math.max(0, this.shadowCrossTimer * 1.1));
      if (this.shadowCrossTimer <= 0) {
        this.shadowSilhouette.visible = false;
      }
    }

    // Distant apparition float & fade
    if (this.apparitionTimer > 0) {
      this.apparitionTimer -= dt;
      this.distantApparition.position.y += Math.sin(elapsed * 4.5) * dt * 0.12;
      const alpha = Math.min(1, Math.max(0, this.apparitionTimer * 0.9));
      this.appBodyMat.opacity = 0.85 * alpha;
      this.appEyeMat.opacity = 0.9 * alpha;
      if (this.apparitionTimer <= 0) {
        this.distantApparition.visible = false;
      }
    }

    // Falling painting animation
    if (this.paintingFallAnim > 0 && this.paintingFallAnim < 1) {
      this.paintingFallAnim = Math.min(1, this.paintingFallAnim + dt * 2.4);
      this.mansion.fallingPainting.position.y = THREE.MathUtils.lerp(6.3, 4.9, this.paintingFallAnim);
      this.mansion.fallingPainting.rotation.x = THREE.MathUtils.lerp(0, -1.25, this.paintingFallAnim);
    }

    // Falling bottle animation
    if (this.bottleFallAnim > 0 && this.bottleFallAnim < 1) {
      this.bottleFallAnim = Math.min(1, this.bottleFallAnim + dt * 3.0);
      this.mansion.fallingBottle.position.y = THREE.MathUtils.lerp(
        2.1,
        0.52,
        this.bottleFallAnim * this.bottleFallAnim
      );
      this.mansion.fallingBottle.position.x = THREE.MathUtils.lerp(-3.3, -2.7, this.bottleFallAnim);
      this.mansion.fallingBottle.rotation.z = THREE.MathUtils.lerp(0, Math.PI * 0.5, this.bottleFallAnim);
    }

    // Dining room sliding chair animation
    if (this.chairSlideAnim > 0 && this.chairSlideAnim < 1) {
      this.chairSlideAnim = Math.min(1, this.chairSlideAnim + dt * 1.6);
      this.mansion.slidingChair.position.z = THREE.MathUtils.lerp(-3.1, -4.3, this.chairSlideAnim);
      this.mansion.slidingChair.rotation.y = this.chairSlideAnim * 0.55;
    }

    // Queued footsteps approaching from behind
    for (let i = this.behindStepQueue.length - 1; i >= 0; i--) {
      this.behindStepQueue[i].delay -= dt;
      if (this.behindStepQueue[i].delay <= 0) {
        soundEngine.playGhostFootstep(this.behindStepQueue[i].worldPos);
        this.behindStepQueue.splice(i, 1);
      }
    }
  }

  public dispose() {
    this.scene.remove(this.shadowSilhouette);
    this.scene.remove(this.distantApparition);
    this.shadowGeo.dispose();
    this.shadowMat.dispose();
    this.appGeos.forEach((g) => g.dispose());
    this.appBodyMat.dispose();
    this.appEyeMat.dispose();
  }
}
