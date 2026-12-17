import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  EndingType,
  GameProgressState,
  GameScreen,
  GameSettings,
  InteractableTarget,
  InventoryItem,
  PuzzleId,
  SaveGameData,
} from '../types/game';
import {
  getDifficultyConfig,
  INITIAL_MISSIONS,
  ITEM_CATALOG,
  TOTAL_EVIDENCE_COUNT,
} from '../data/gameData';
import { createMansionMaterials, MansionMaterials } from './textures';
import {
  BoxCollider,
  BuiltMansion,
  buildMansion,
  InteractableObject,
} from './mansionBuilder';
import { GhostAI } from './ghostEntity';
import { HorrorDirector } from './HorrorDirector';
import { soundEngine } from '../audio/SoundEngine';
import { inputManager } from '../platform/InputManager';

const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();
const _camUp = new THREE.Vector3(0, 1, 0);
const _raycaster = new THREE.Raycaster();
const _centerNDC = new THREE.Vector2(0, 0);
const _lookTarget = new THREE.Vector3();
const _tmpVec = new THREE.Vector3();
const _occBox = new THREE.Box3();
const _occHit = new THREE.Vector3();
const _hlBox = new THREE.Box3();
const _hlSize = new THREE.Vector3();
const _hlCenter = new THREE.Vector3();

export interface EngineCallbacks {
  onProgressUpdate: (state: GameProgressState) => void;
  onInteractTargetChange: (target: InteractableTarget | null) => void;
  onNotification: (msg: string, tone?: 'info' | 'warning' | 'mission' | 'horror') => void;
  onOpenDocument: (item: InventoryItem) => void;
  onOpenPuzzle: (puzzleId: PuzzleId) => void;
  onTriggerEnding: (ending: EndingType) => void;
  onPointerLockChange: (locked: boolean) => void;
  onDamageFlash: () => void;
  onDistortionPulse: () => void;
  onIntroPhaseChange: (phase: number) => void;
  onScreenChange: (screen: GameScreen) => void;
  onWebGLError: (msg: string) => void;
  onCheckpointSave?: (save: SaveGameData) => void;
}

export class GameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private settings: GameSettings;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private envRT: THREE.WebGLRenderTarget | null = null;

  private mats!: MansionMaterials;
  private mansion!: BuiltMansion;
  private ghost!: GhostAI;
  private horrorDirector!: HorrorDirector;

  private flashlight!: THREE.SpotLight;
  private flashlightTarget!: THREE.Object3D;
  private flashlightCone!: THREE.Mesh;
  private moonLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;

  private isSoftwareGl = false;
  private frameId = 0;
  private disposed = false;
  private appPaused = false;
  private lastTime = performance.now();

  private screen: GameScreen = 'menu';
  private modalPaused = false;
  private pointerLocked = false;
  private keys: Record<string, boolean> = {};
  private unsubscribeInputActions: (() => void) | null = null;
  private isMovingNow = false;
  private lowBatteryWarned = false;

  // Player Physics & Camera
  private playerPos = new THREE.Vector3(0, 0, 29.0);
  private yaw = 0; // looking toward -Z (mansion)
  private pitch = 0.05;
  private eyeHeight = 1.68;
  private footstepTimer = 0;
  private headbobTime = 0;

  // Hiding state
  private hidingSpot: InteractableObject | null = null;
  private preHidePos = new THREE.Vector3();

  // Progression flags
  private mainDoorLocked = false;
  private powerRestored = false;
  private atticUnlocked = false;
  private labUnlocked = false;
  private escapeUnlocked = false;

  private progress: GameProgressState;
  private currentHover: InteractableObject | null = null;
  private lastInteractableId: string | null = null;
  private hudSyncTimer = 0;

  // Intro & Ending cinematics
  private introTime = 0;
  private introDoorSlammed = false;
  private endingTime = 0;
  private activeEnding: EndingType | null = null;

  // Horror Camera & Visual FX
  private highlightLines!: THREE.LineSegments;
  private flashlightStrobeTimer = 0;
  private camShakeTimer = 0;
  private camShakeMaxDur = 0.38;
  private camShakeMag = 0.08;
  private fovOffset = 0;
  private fovPulseTimer = 0;
  private currentFov = 68;

  constructor(
    container: HTMLElement,
    settings: GameSettings,
    callbacks: EngineCallbacks
  ) {
    this.container = container;
    this.settings = settings;
    this.callbacks = callbacks;

    this.progress = this.createFreshProgress(settings.difficulty);
    this.initRendererAndScene();
  }

  private createFreshProgress(difficulty: GameSettings['difficulty']): GameProgressState {
    return {
      currentMissionIndex: 0,
      missions: INITIAL_MISSIONS.map((m) => ({ ...m })),
      health: 100,
      maxHealth: 100,
      battery: 100,
      spareBatteries: difficulty === 'easy' ? 2 : 1,
      flashlightOn: true,
      isCrouching: false,
      isHiding: false,
      currentArea: 'Mansion Grounds',
      inventory: [{ ...ITEM_CATALOG.letter_intro }],
      solvedPuzzles: [],
      unlockedDoors: [],
      collectedWorldIds: [],
      discoveredClues: ['letter_intro'],
      completedInteractions: [],
      ghostState: 'IDLE',
      ghostDistance: 99,
      evidenceCount: 0,
      totalEvidence: TOTAL_EVIDENCE_COUNT,
      elapsedSeconds: 0,
      difficulty,
    };
  }

  private initRendererAndScene() {
    try {
      const glProbe = document.createElement('canvas').getContext('webgl2');
      if (!glProbe) {
        this.isSoftwareGl = true;
      } else {
        const ext = glProbe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : glProbe.RENDERER;
        const gpu = String(glProbe.getParameter(param));
        glProbe.getExtension('WEBGL_lose_context')?.loseContext();
        this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      }

      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'low',
        powerPreference: 'high-performance',
      });
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = this.settings.brightness;
      this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

      const canvas = this.renderer.domElement;
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      canvas.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        this.callbacks.onWebGLError('WebGL rendering context was lost. Please reload to continue.');
      });
      this.container.appendChild(canvas);

      this.scene = new THREE.Scene();
      const fogColor = new THREE.Color(0x06080d);
      this.scene.background = fogColor;
      this.scene.fog = new THREE.FogExp2(0x06080d, 0.042);

      // Environment reflection map (RoomEnvironment)
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      this.scene.environment = this.envRT.texture;
      this.scene.environmentIntensity = 0.28;
      pmrem.dispose();

      this.camera = new THREE.PerspectiveCamera(
        68,
        (this.container.clientWidth || window.innerWidth) / (this.container.clientHeight || window.innerHeight),
        0.1,
        140
      );

      // Lighting Rig (Cold Blue Moonlight + Subtle Dark Fill)
      this.hemiLight = new THREE.HemisphereLight(0x3a5273, 0x100e0c, 0.45);
      this.scene.add(this.hemiLight);

      this.moonLight = new THREE.DirectionalLight(0x6d92c4, 0.85);
      this.moonLight.position.set(-22, 32, 26);
      this.moonLight.castShadow = this.renderer.shadowMap.enabled;
      this.moonLight.shadow.mapSize.set(1024, 1024);
      this.moonLight.shadow.camera.left = -28;
      this.moonLight.shadow.camera.right = 28;
      this.moonLight.shadow.camera.top = 28;
      this.moonLight.shadow.camera.bottom = -28;
      this.moonLight.shadow.bias = -0.0005;
      this.scene.add(this.moonLight);

      // Flashlight attached to camera
      this.flashlight = new THREE.SpotLight(0xfff1d6, 4.2, 26, Math.PI * 0.21, 0.55, 1.4);
      this.flashlightTarget = new THREE.Object3D();
      this.scene.add(this.flashlight);
      this.scene.add(this.flashlightTarget);
      this.flashlight.target = this.flashlightTarget;

      // Subtle volumetric beam cone
      const coneGeo = new THREE.ConeGeometry(1.5, 6.5, 16, 1, true);
      coneGeo.translate(0, -3.25, 0);
      coneGeo.rotateX(Math.PI / 2);
      this.flashlightCone = new THREE.Mesh(
        coneGeo,
        new THREE.MeshBasicMaterial({
          color: 0xffe9c4,
          transparent: true,
          opacity: 0.035,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
        })
      );
      this.scene.add(this.flashlightCone);

      // Build procedural materials & Mansion
      const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
      this.mats = createMansionMaterials(maxAniso, this.isSoftwareGl, this.settings.graphicsQuality);
      this.mansion = buildMansion(this.mats, this.settings.difficulty);
      this.scene.add(this.mansion.root);

      // Build Ghost AI
      this.ghost = new GhostAI(
        this.mansion.waypoints,
        this.mansion.doors,
        this.mansion.colliders,
        this.mansion.hidingSpots,
        this.settings.difficulty
      );
      this.scene.add(this.ghost.group);
      this.applyQualityTier(this.settings.graphicsQuality);

      // Centralized Horror Director (Paranormal Events, Jumpscares, Spatial Audio Cues)
      this.horrorDirector = new HorrorDirector(this.scene, this.mansion, this.ghost, {
        onDistortionPulse: () => this.callbacks.onDistortionPulse(),
        onCameraImpulse: (fovDelta, shakeMag, dur) => {
          this.fovOffset = fovDelta;
          this.fovPulseTimer = Math.max(this.fovPulseTimer, dur + 0.35);
          this.camShakeMag = Math.max(this.camShakeMag, shakeMag);
          this.camShakeMaxDur = Math.max(0.15, dur);
          this.camShakeTimer = Math.max(this.camShakeTimer, dur);
        },
        onFlashlightStrobe: (dur) => {
          this.flashlightStrobeTimer = Math.max(this.flashlightStrobeTimer, dur);
        },
        onNotification: (msg, tone) => this.callbacks.onNotification(msg, tone),
      });

      // Interactive object highlight wireframe
      const hlEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
      this.highlightLines = new THREE.LineSegments(
        hlEdges,
        new THREE.LineBasicMaterial({ color: 0xf2c97d, transparent: true, opacity: 0.72 })
      );
      this.highlightLines.visible = false;
      this.scene.add(this.highlightLines);

      // Pre-warm shaders on GPU
      if (!this.isSoftwareGl) {
        this.renderer.compile(this.scene, this.camera);
      }

      this.bindEvents();
      this.startLoop();
    } catch (err) {
      this.callbacks.onWebGLError(
        err instanceof Error ? err.message : 'Unable to initialize 3D WebGL context.'
      );
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    document.addEventListener('mousemove', this.handleMouseMove);
    document.addEventListener('pointerlockchange', this.handlePointerLockChange);
    inputManager.bindGlobalListeners();
    this.unsubscribeInputActions = inputManager.subscribeActions((action) => {
      if (this.screen !== 'playing' || this.modalPaused || this.appPaused) return;
      if (action === 'interact') {
        this.interact();
      } else if (action === 'flashlight') {
        this.toggleFlashlight();
      } else if (action === 'reload') {
        this.reloadBattery();
      } else if (action === 'crouch') {
        this.progress.isCrouching = !this.progress.isCrouching;
        this.syncHud(true);
      }
    });
  }

  private handleResize = () => {
    if (!this.renderer || !this.camera) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handlePointerLockChange = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer?.domElement;
    this.callbacks.onPointerLockChange(this.pointerLocked);
  };

  private handleMouseMove = (e: MouseEvent) => {
    if (!this.pointerLocked || this.screen !== 'playing' || this.modalPaused || this.appPaused || this.hidingSpot) return;
    inputManager.addMouseLookDelta(e.movementX, e.movementY);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;
    if (this.screen !== 'playing' || this.modalPaused || this.appPaused) return;

    if (e.code === 'KeyF') {
      this.toggleFlashlight();
    } else if (e.code === 'KeyR') {
      this.reloadBattery();
    } else if (e.code === 'KeyE') {
      this.interact();
    } else if (e.code === 'ControlLeft' || e.code === 'ControlRight' || e.code === 'KeyC') {
      this.progress.isCrouching = !this.progress.isCrouching;
      this.syncHud(true);
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  public requestPointerLock() {
    if (inputManager.getActiveInputMode() === 'touch') return;
    if (this.renderer?.domElement && document.pointerLockElement !== this.renderer.domElement) {
      this.renderer.domElement.requestPointerLock?.();
    }
  }

  public exitPointerLock() {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
  }

  public setAppPaused(paused: boolean) {
    if (this.appPaused === paused || this.disposed) return;
    this.appPaused = paused;
    soundEngine.setAppPaused(paused);
    if (paused) {
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.frameId = 0;
      this.keys = {};
      inputManager.clearMovementState();
    } else {
      this.lastTime = performance.now();
      this.startLoop();
    }
  }

  public setModalPaused(paused: boolean) {
    this.modalPaused = paused;
    if (paused) {
      this.keys = {};
      inputManager.clearMovementState();
      if (this.highlightLines) this.highlightLines.visible = false;
    }
  }

  public setScreen(screen: GameScreen) {
    this.screen = screen;
    if (screen !== 'playing') {
      this.keys = {};
      inputManager.clearMovementState();
      if (this.highlightLines) this.highlightLines.visible = false;
    }
    if (screen === 'intro') {
      this.introTime = 0;
      this.flashlight.intensity = 0;
      this.flashlightCone.visible = false;
    }
  }

  private applyQualityTier(quality: GameSettings['graphicsQuality']) {
    if (this.renderer) {
      if (this.isSoftwareGl) {
        this.renderer.setPixelRatio(1);
        this.renderer.shadowMap.enabled = false;
        if (this.moonLight) this.moonLight.castShadow = false;
      } else if (quality === 'low') {
        this.renderer.setPixelRatio(1);
        this.renderer.shadowMap.enabled = false;
        if (this.moonLight) this.moonLight.castShadow = false;
      } else if (quality === 'medium') {
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
        this.renderer.shadowMap.enabled = true;
        if (this.moonLight) {
          this.moonLight.castShadow = true;
          this.moonLight.shadow.mapSize.set(512, 512);
          this.moonLight.shadow.map?.dispose();
          this.moonLight.shadow.map = null;
        }
      } else {
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.shadowMap.enabled = true;
        if (this.moonLight) {
          this.moonLight.castShadow = true;
          this.moonLight.shadow.mapSize.set(1024, 1024);
          this.moonLight.shadow.map?.dispose();
          this.moonLight.shadow.map = null;
        }
      }
      this.renderer.shadowMap.needsUpdate = true;
    }

    if (this.scene) {
      this.scene.environmentIntensity =
        quality === 'low' ? 0.16 : quality === 'medium' ? 0.24 : 0.28;
    }

    if (this.mats) {
      const disableTrans = this.isSoftwareGl || quality === 'low';
      this.mats.glassWindow.transmission = disableTrans ? 0 : 0.75;
      this.mats.glassWindow.opacity = disableTrans ? 0.32 : 0.88;
      this.mats.glassWindow.needsUpdate = true;
    }

    if (this.mansion) {
      for (let i = 0; i < this.mansion.ambientMoonLights.length; i++) {
        this.mansion.ambientMoonLights[i].visible =
          quality === 'high' ? true : quality === 'medium' ? i % 2 === 0 : false;
      }

      const showAmbientParticles = quality !== 'low';
      this.mansion.dustParticles.visible = showAmbientParticles;
      this.mansion.smokeParticles.visible = showAmbientParticles;

      const rainCount = quality === 'low' ? 220 : quality === 'medium' ? 450 : 700;
      const dustCount = quality === 'low' ? 0 : quality === 'medium' ? 220 : 420;
      const smokeCount = quality === 'low' ? 0 : quality === 'medium' ? 28 : 56;
      const sparkCount = quality === 'low' ? 16 : quality === 'medium' ? 28 : 36;
      const spiritCount = quality === 'low' ? 20 : quality === 'medium' ? 34 : 45;

      this.mansion.rainParticles.geometry.setDrawRange(0, rainCount);
      this.mansion.dustParticles.geometry.setDrawRange(0, dustCount);
      this.mansion.smokeParticles.geometry.setDrawRange(0, smokeCount);
      this.mansion.sparkParticles.geometry.setDrawRange(0, sparkCount);
      this.mansion.spiritParticles.geometry.setDrawRange(0, spiritCount);
    }

    if (this.ghost) {
      this.ghost.graphicsQuality = quality;
    }
  }

  public applySettings(settings: GameSettings) {
    this.settings = settings;
    soundEngine.applySettings(settings);
    inputManager.setControlScheme(settings.controlScheme);
    if (this.renderer) {
      this.renderer.toneMappingExposure = settings.brightness;
    }
    this.applyQualityTier(settings.graphicsQuality);
    if (this.ghost) {
      this.ghost.difficulty = settings.difficulty;
      this.ghost.graphicsQuality = settings.graphicsQuality;
    }
    this.progress.difficulty = settings.difficulty;
  }

  public startNewGame(skipIntro = false) {
    // Rebuild fresh mansion state for clean reset
    this.scene.remove(this.mansion.root);
    this.mansion.dispose();
    this.mansion = buildMansion(this.mats, this.settings.difficulty);
    this.scene.add(this.mansion.root);

    this.scene.remove(this.ghost.group);
    this.ghost.dispose();
    this.ghost = new GhostAI(
      this.mansion.waypoints,
      this.mansion.doors,
      this.mansion.colliders,
      this.mansion.hidingSpots,
      this.settings.difficulty
    );
    this.scene.add(this.ghost.group);
    this.applyQualityTier(this.settings.graphicsQuality);

    this.playerPos.set(0, 0, 29.0);
    this.yaw = 0;
    this.pitch = 0.04;
    this.eyeHeight = 1.68;
    this.hidingSpot = null;
    this.mainDoorLocked = false;
    this.powerRestored = false;
    this.atticUnlocked = false;
    this.labUnlocked = false;
    this.escapeUnlocked = false;
    this.introDoorSlammed = false;
    this.camShakeTimer = 0;
    this.fovPulseTimer = 0;
    this.fovOffset = 0;
    this.currentFov = 68;
    if (this.camera.fov !== 68) {
      this.camera.fov = 68;
      this.camera.updateProjectionMatrix();
    }
    this.flashlightStrobeTimer = 0;
    this.lowBatteryWarned = false;
    this.modalPaused = false;
    if (this.highlightLines) this.highlightLines.visible = false;
    this.horrorDirector.bindMansionAndGhost(this.mansion, this.ghost);
    this.activeEnding = null;
    this.progress = this.createFreshProgress(this.settings.difficulty);

    // Hide puzzle-locked items until their puzzles are solved
    this.setWorldItemVisible('item_library_key', false);
    this.setWorldItemVisible('item_basement_key', false);

    soundEngine.startAmbience();
    this.syncHud(true);

    if (skipIntro) {
      this.setScreen('playing');
    } else {
      this.setScreen('intro');
    }
  }

  public loadFromSave(save: SaveGameData) {
    this.startNewGame(true);
    this.playerPos.set(save.playerPos.x, save.playerPos.y, save.playerPos.z);
    this.yaw = save.playerYaw;
    this.pitch = save.playerPitch;
    this.mainDoorLocked = save.mainDoorLocked;
    this.powerRestored = save.powerRestored;
    this.atticUnlocked = save.atticUnlocked;
    this.labUnlocked = save.labUnlocked;
    this.escapeUnlocked = save.escapeUnlocked;
    this.progress = {
      ...save.progress,
      discoveredClues: save.progress.discoveredClues ?? ['letter_intro'],
      completedInteractions: save.progress.completedInteractions ?? [],
      isHiding: false,
    };
    this.lowBatteryWarned = this.progress.battery < 15;

    // Restore doors & world items
    if (this.mainDoorLocked) {
      const mainDoor = this.mansion.doors.get('main_entrance');
      if (mainDoor) {
        mainDoor.locked = !this.escapeUnlocked;
        this.updateDoorTargetPrompt(mainDoor, this.escapeUnlocked ? 'Escape Mansion (Exit Door)' : 'Locked From Outside');
      }
      this.ghost.activate();
    }
    for (const doorId of save.progress.unlockedDoors) {
      const d = this.mansion.doors.get(doorId);
      if (d) {
        d.locked = false;
        this.updateDoorTargetPrompt(d, 'Open Door');
      }
    }
    for (const wid of save.progress.collectedWorldIds) {
      this.removeWorldItem(wid);
    }
    if (save.progress.solvedPuzzles.includes('family_clocks')) {
      this.mansion.secretCompartmentDoor.rotation.y = Math.PI * 0.48;
      this.removeWorldItem('item_library_key');
    }
    if (save.progress.solvedPuzzles.includes('library_drawer')) {
      this.mansion.libraryDrawerMesh.position.z += 0.35;
      this.removeWorldItem('item_basement_key');
    }
    if (this.atticUnlocked || save.progress.solvedPuzzles.includes('painting_order')) {
      const atticDoor = this.mansion.doors.get('attic_secret_door');
      if (atticDoor) {
        atticDoor.locked = false;
        this.updateDoorTargetPrompt(atticDoor, 'Attic Passage');
      }
    }
    if (this.labUnlocked || save.progress.solvedPuzzles.includes('electrical_switches')) {
      const labDoor = this.mansion.doors.get('lab_door');
      if (labDoor) {
        labDoor.locked = false;
        this.updateDoorTargetPrompt(labDoor, 'Enter Secret Laboratory');
      }
    }
    if (save.progress.completedInteractions.includes('attic_locked_chest')) {
      this.removeWorldItem('attic_locked_chest');
    }
    if (this.powerRestored) {
      this.enableLabLights();
    }
    if (this.escapeUnlocked) {
      this.mansion.exitBeaconLight.intensity = 2.6;
    }
    this.syncHud(true);
  }

  private triggerAutoSave() {
    if (this.screen !== 'playing' || this.progress.isHiding || this.activeEnding) return;
    this.callbacks.onCheckpointSave?.(this.exportSaveData());
  }

  public exportSaveData(): SaveGameData {
    return {
      version: 1,
      savedAt: Date.now(),
      playerPos: { x: this.playerPos.x, y: this.playerPos.y, z: this.playerPos.z },
      playerYaw: this.yaw,
      playerPitch: this.pitch,
      progress: { ...this.progress },
      mainDoorLocked: this.mainDoorLocked,
      powerRestored: this.powerRestored,
      atticUnlocked: this.atticUnlocked,
      labUnlocked: this.labUnlocked,
      escapeUnlocked: this.escapeUnlocked,
    };
  }

  private setWorldItemVisible(worldId: string, visible: boolean) {
    for (const item of this.mansion.interactables) {
      if (item.target.id === worldId && item.collectGroup) {
        item.collectGroup.visible = visible;
        item.mesh.visible = visible;
      }
    }
  }

  private removeWorldItem(worldId: string) {
    for (const item of this.mansion.interactables) {
      if (item.target.id === worldId) {
        if (item.collectGroup) {
          item.collectGroup.visible = false;
        }
        const idx = this.mansion.raycastMeshes.indexOf(item.mesh);
        if (idx !== -1) this.mansion.raycastMeshes.splice(idx, 1);
      }
    }
  }

  private updateDoorTargetPrompt(door: { interactMesh: THREE.Mesh }, prompt: string) {
    const idx = door.interactMesh.userData.interactableIndex;
    if (typeof idx === 'number' && this.mansion.interactables[idx]) {
      this.mansion.interactables[idx].target.prompt = prompt;
      this.mansion.interactables[idx].target.locked = false;
    }
  }

  private isTouchMode(): boolean {
    return inputManager.getActiveInputMode() === 'touch';
  }

  public toggleFlashlight() {
    if (this.progress.battery <= 0 && !this.progress.flashlightOn) {
      const reloadHint = this.isTouchMode() ? 'Tap [Reload]' : 'Press [R]';
      this.callbacks.onNotification(`Flashlight battery depleted. ${reloadHint} if you have a spare.`, 'warning');
      soundEngine.playFlashlightClick();
      return;
    }
    this.progress.flashlightOn = !this.progress.flashlightOn;
    soundEngine.playFlashlightClick();
    this.syncHud(true);
  }

  public reloadBattery() {
    if (this.progress.spareBatteries <= 0) {
      this.callbacks.onNotification('No spare batteries left in inventory.', 'warning');
      return;
    }
    if (this.progress.battery >= 95) {
      this.callbacks.onNotification('Flashlight battery is already full.', 'info');
      return;
    }
    this.progress.spareBatteries -= 1;
    this.progress.battery = 100;
    this.progress.flashlightOn = true;
    this.lowBatteryWarned = false;
    this.recordInteraction('reload_battery');
    soundEngine.playPickup();
    this.callbacks.onNotification('Replaced flashlight battery (100%).', 'info');
    this.syncHud(true);
  }

  public interact() {
    // Exit hiding spot first
    if (this.hidingSpot) {
      if (this.hidingSpot.exitPos) {
        this.playerPos.copy(this.hidingSpot.exitPos);
      } else {
        this.playerPos.copy(this.preHidePos);
      }
      this.hidingSpot = null;
      this.progress.isHiding = false;
      soundEngine.playDoor('close');
      this.syncHud(true);
      return;
    }

    const obj = this.currentHover;
    if (!obj) return;
    const t = obj.target;

    if (t.type === 'door' && obj.doorRef) {
      const door = obj.doorRef;
      if (door.id === 'main_entrance' && this.escapeUnlocked) {
        this.finishEscape();
        return;
      }

      if (door.locked) {
        if (door.requiredKeyId && this.hasItem(door.requiredKeyId)) {
          door.locked = false;
          this.progress.unlockedDoors.push(door.id);
          this.recordInteraction(`unlock_${door.id}`);
          this.toggleDoor(door);
          this.updateDoorTargetPrompt(door, door.isOpen ? 'Close Door' : 'Open Door');
          soundEngine.playPickup();
          this.callbacks.onNotification(`Unlocked ${t.prompt.replace('Unlock ', '').replace('Locked (', '').replace(')', '')}.`, 'mission');

          if (door.id === 'library_door') {
            this.completeMission(1); // Mission 2 complete
          }
          this.triggerAutoSave();
        } else {
          soundEngine.playDoor('locked');
          const hint =
            door.id === 'main_entrance'
              ? 'This door is locked by an electronic lockdown from the basement.'
              : door.id === 'attic_secret_door'
                ? 'This door is locked. Check the corridor paintings.'
                : door.id === 'lab_door'
                  ? 'This door is locked. Restore the basement electrical breakers first.'
                  : 'This door is locked.';
          this.callbacks.onNotification(hint, 'warning');
        }
        return;
      }

      this.toggleDoor(door);
      this.updateDoorTargetPrompt(door, door.isOpen ? 'Close Door' : 'Open Door');
      this.recordInteraction(`door_${door.id}`);
      this.lastInteractableId = null;
      this.ghost.notifyNoise(this.playerPos, 10);
      return;
    }

    if (t.type === 'hide') {
      this.preHidePos.copy(this.playerPos);
      this.hidingSpot = obj;
      this.progress.isHiding = true;
      this.recordInteraction(t.id);
      soundEngine.playDoor('open');
      this.callbacks.onNotification(
        this.isTouchMode() ? 'Hiding. Tap [Step Out] to leave.' : 'Hiding. Press [E] to step out.',
        'info'
      );
      this.syncHud(true);
      return;
    }

    if (t.type === 'puzzle' && t.puzzleId) {
      if (this.progress.solvedPuzzles.includes(t.puzzleId)) {
        this.callbacks.onNotification('This mechanism has already been solved.', 'info');
        return;
      }
      this.exitPointerLock();
      this.callbacks.onOpenPuzzle(t.puzzleId);
      return;
    }

    if (t.type === 'light_switch' && obj.lightSwitchRef) {
      const sw = obj.lightSwitchRef;
      sw.isOn = !sw.isOn;
      sw.lever.rotation.x = sw.isOn ? -0.35 : 0.35;
      for (const idx of sw.linkedLightIndices) {
        const fl = this.mansion.flickerLights[idx];
        if (fl) {
          fl.userEnabled = sw.isOn;
        }
      }
      t.prompt = sw.isOn
        ? t.prompt.replace('Turn ON', 'Turn OFF')
        : t.prompt.replace('Turn OFF', 'Turn ON');
      this.recordInteraction(t.id);
      this.lastInteractableId = null;
      soundEngine.playFlashlightClick();
      return;
    }

    if (t.type === 'cabinet' && obj.cabinetRef) {
      const cab = obj.cabinetRef;
      cab.isOpen = !cab.isOpen;
      soundEngine.playDoor(cab.isOpen ? 'open' : 'close');
      if (!cab.searched) {
        cab.searched = true;
        this.recordInteraction(t.id);
        if (cab.rewardItem === 'battery') {
          this.progress.spareBatteries += 1;
          soundEngine.playPickup();
          this.callbacks.onNotification('Found a Spare Battery inside the cabinet! (+1)', 'info');
          this.syncHud(true);
        } else {
          this.callbacks.onNotification('The cabinet is coated in dust and cobwebs—nothing useful inside.', 'info');
        }
      }
      t.prompt = cab.isOpen ? 'Close Cabinet' : 'Open Cabinet';
      this.lastInteractableId = null;
      return;
    }

    if (t.type === 'chest') {
      if (this.hasItem('key_attic_chest')) {
        if (!this.hasItem('clue_attic_override')) {
          this.collectInventoryItem(ITEM_CATALOG.clue_attic_override);
          this.progress.spareBatteries += 1;
          this.recordInteraction(t.id);
          this.exitPointerLock();
          soundEngine.playPageTurn();
          this.callbacks.onOpenDocument(ITEM_CATALOG.clue_attic_override);
          this.callbacks.onNotification('Unlocked Heirloom Chest! Found Blackwood Seal Blueprint & Spare Battery.', 'mission');
          this.removeWorldItem(t.id);
          this.triggerAutoSave();
        }
      } else {
        soundEngine.playDoor('locked');
        this.callbacks.onNotification('Locked. Requires the Silver Chest Key (check the Guest Bedroom).', 'warning');
      }
      return;
    }

    if ((t.type === 'item' || t.type === 'document') && t.itemId) {
      if (this.progress.collectedWorldIds.includes(t.id)) return;
      if (t.itemId === 'battery') {
        this.progress.spareBatteries += 1;
        soundEngine.playPickup();
        const reloadHint = this.isTouchMode() ? 'Tap [Reload] when low' : 'Press [R] to reload';
        this.callbacks.onNotification(`Collected Spare Battery (+1). ${reloadHint}.`, 'info');
        this.progress.collectedWorldIds.push(t.id);
        this.recordInteraction(t.id);
        this.removeWorldItem(t.id);
        this.syncHud(true);
        return;
      }

      const item = ITEM_CATALOG[t.itemId];
      if (item) {
        this.collectInventoryItem(item);
        this.progress.collectedWorldIds.push(t.id);
        this.recordInteraction(t.id);
        this.removeWorldItem(t.id);
        if (t.type === 'document') {
          this.exitPointerLock();
          soundEngine.playPageTurn();
          this.callbacks.onOpenDocument(item);
        }

        // Mission progression hooks across the 10-mission arc
        if (item.id === 'key_library') {
          this.completeMission(1); // Mission 2: Find the library key
        } else if (
          item.id === 'evidence_scientist_diary' ||
          item.id === 'evidence_medical_records' ||
          item.id === 'clue_child_lullaby' ||
          item.id === 'key_attic_chest' ||
          item.id === 'clue_painting_dates'
        ) {
          this.completeMission(4); // Mission 5: Investigate the first-floor bedrooms
        } else if (item.id === 'evidence_lab_recording' || item.id === 'evidence_final_notes') {
          this.completeMission(7); // Mission 8: Find the scientist's research records
        }

        if (item.isEvidence || item.category === 'key') {
          this.triggerAutoSave();
        }
      }
    }
  }

  private recordInteraction(id: string) {
    if (!this.progress.completedInteractions.includes(id)) {
      this.progress.completedInteractions.push(id);
    }
  }

  private toggleDoor(door: {
    pivot: THREE.Group;
    isOpen: boolean;
    targetAngle: number;
    openAngle: number;
    collider: BoxCollider;
    isSliding?: boolean;
  }) {
    door.isOpen = !door.isOpen;
    door.targetAngle = door.isOpen ? door.openAngle : 0;
    door.collider.enabled = !door.isOpen;
    soundEngine.playDoor(door.isOpen ? 'open' : 'close', door.pivot.position);
  }

  private hasItem(id: string): boolean {
    return this.progress.inventory.some((i) => i.id === id);
  }

  private collectInventoryItem(item: InventoryItem) {
    if (this.hasItem(item.id)) return;
    const copy = { ...item, collectedAt: Date.now() };
    this.progress.inventory.push(copy);
    if (copy.isEvidence) {
      this.progress.evidenceCount = this.progress.inventory.filter((i) => i.isEvidence).length;
    }
    if ((copy.category === 'clue' || copy.category === 'letter' || copy.category === 'photograph' || copy.isEvidence) && !this.progress.discoveredClues.includes(copy.id)) {
      this.progress.discoveredClues.push(copy.id);
    }
    soundEngine.playPickup();
    this.callbacks.onNotification(`Acquired: ${copy.name}`, copy.isEvidence ? 'mission' : 'info');
    this.syncHud(true);
  }

  public solvePuzzle(puzzleId: PuzzleId) {
    if (this.progress.solvedPuzzles.includes(puzzleId)) return;
    this.progress.solvedPuzzles.push(puzzleId);
    soundEngine.playPuzzleFeedback(true);

    switch (puzzleId) {
      case 'family_clocks': {
        this.mansion.secretCompartmentDoor.rotation.y = Math.PI * 0.48;
        this.collectInventoryItem(ITEM_CATALOG.key_library);
        this.removeWorldItem('item_library_key');
        this.progress.spareBatteries += 1;
        this.completeMission(1); // Mission 2: Find the library key
        this.callbacks.onNotification(
          'Clocks aligned! Hearth compartment opened: Ornate Library Key & Spare Battery acquired.',
          'mission'
        );
        break;
      }
      case 'library_drawer': {
        this.mansion.libraryDrawerMesh.position.z += 0.35;
        this.collectInventoryItem(ITEM_CATALOG.key_basement);
        this.removeWorldItem('item_basement_key');
        this.completeMission(2); // Mission 3: Unlock the mysterious drawer
        this.callbacks.onNotification(
          'Drawer unlocked! Rusty Key acquired. Head behind the Ground Floor staircase to reach the Basement.',
          'mission'
        );
        break;
      }
      case 'painting_order': {
        const atticDoor = this.mansion.doors.get('attic_secret_door');
        if (atticDoor) {
          atticDoor.locked = false;
          this.atticUnlocked = true;
          this.progress.unlockedDoors.push('attic_secret_door');
          this.updateDoorTargetPrompt(atticDoor, 'Attic Passage');
          this.toggleDoor(atticDoor);
        }
        this.completeMission(3); // Mission 4: Discover the family secret
        this.callbacks.onNotification(
          'Secret panel slid open! A hidden staircase leads up to the Attic.',
          'mission'
        );
        break;
      }
      case 'electrical_switches': {
        this.powerRestored = true;
        this.labUnlocked = true;
        this.enableLabLights();
        const labDoor = this.mansion.doors.get('lab_door');
        if (labDoor) {
          labDoor.locked = false;
          this.progress.unlockedDoors.push('lab_door');
          this.updateDoorTargetPrompt(labDoor, 'Enter Secret Laboratory');
          this.toggleDoor(labDoor);
        }
        this.completeMission(5); // Mission 6: Restore basement electricity
        this.callbacks.onNotification(
          'Power restored! The Secret Laboratory blast door is now open.',
          'mission'
        );
        break;
      }
      case 'final_symbols': {
        this.escapeUnlocked = true;
        this.mansion.exitBeaconLight.intensity = 2.6;
        const mainDoor = this.mansion.doors.get('main_entrance');
        if (mainDoor) {
          mainDoor.locked = false;
          this.updateDoorTargetPrompt(mainDoor, 'Escape Mansion (Exit Door)');
        }
        this.completeMission(8); // Mission 9: Discover the final symbol sequence
        // Enrage ghost for tense final escape!
        this.ghost.notifyNoise(this.playerPos, 35);
        this.callbacks.onNotification(
          'Lockdown Overridden! Run back upstairs to the Front Entrance Door and escape!',
          'horror'
        );
        break;
      }
    }
    this.syncHud(true);
    this.triggerAutoSave();
  }

  private enableLabLights() {
    for (const fl of this.mansion.flickerLights) {
      if (fl.labOnly) {
        fl.light.intensity = fl.baseIntensity;
        if (fl.bulbMat) fl.bulbMat.emissiveIntensity = 1.6;
      }
    }
  }

  private completeMission(idx: number) {
    if (this.progress.missions[idx] && !this.progress.missions[idx].completed) {
      this.progress.missions[idx].completed = true;
    }
    const nextIncomplete = this.progress.missions.findIndex((m) => !m.completed);
    this.progress.currentMissionIndex =
      nextIncomplete !== -1 ? nextIncomplete : this.progress.missions.length - 1;
  }

  private finishEscape() {
    this.completeMission(9); // Mission 10: Escape the mansion
    const ending: EndingType =
      this.progress.evidenceCount >= TOTAL_EVIDENCE_COUNT
        ? 'true_ending'
        : 'escape';
    this.startEndingCinematic(ending);
  }

  private startEndingCinematic(ending: EndingType) {
    this.activeEnding = ending;
    this.endingTime = 0;
    this.screen = 'ending';
    this.exitPointerLock();
    if (ending === 'bad_ending') {
      soundEngine.setMusicState('GAME_OVER');
    }
    soundEngine.playEndingTheme(ending);
    this.callbacks.onTriggerEnding(ending);
  }

  // =========================================================================
  // COLLISION & FLOOR HEIGHT RESOLUTION
  // =========================================================================
  private getFloorHeightAt(x: number, z: number, currentY: number): number | null {
    let bestY: number | null = null;
    let bestDiff = Infinity;

    for (let i = 0; i < this.mansion.walkableZones.length; i++) {
      const zone = this.mansion.walkableZones[i];
      if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) {
        let zy = zone.yStart;
        if (zone.slopeAxis === 'z') {
          const t = THREE.MathUtils.clamp((z - zone.minZ) / (zone.maxZ - zone.minZ), 0, 1);
          zy = THREE.MathUtils.lerp(zone.yStart, zone.yEnd, t);
        } else if (zone.slopeAxis === 'x') {
          const t = THREE.MathUtils.clamp((x - zone.minX) / (zone.maxX - zone.minX), 0, 1);
          zy = THREE.MathUtils.lerp(zone.yStart, zone.yEnd, t);
        }
        const diff = Math.abs(zy - currentY);
        if (diff < 1.35 && diff < bestDiff) {
          bestDiff = diff;
          bestY = zy;
          this.progress.currentArea = zone.areaName;
        }
      }
    }
    return bestY;
  }

  private collidesAt(x: number, y: number, z: number): boolean {
    const r = 0.36;
    const playerMinY = y + 0.35;
    const playerMaxY = y + (this.progress.isCrouching ? 1.1 : 1.72);

    for (let i = 0; i < this.mansion.colliders.length; i++) {
      const b = this.mansion.colliders[i];
      if (!b.enabled) continue;
      if (
        x + r > b.minX &&
        x - r < b.maxX &&
        z + r > b.minZ &&
        z - r < b.maxZ &&
        playerMaxY > b.minY &&
        playerMinY < b.maxY
      ) {
        return true;
      }
    }
    return false;
  }

  // =========================================================================
  // HORROR PARANORMAL EVENTS
  // =========================================================================
  private updateHorrorEvents(dt: number, elapsed: number) {
    if (this.flashlightStrobeTimer > 0) {
      this.flashlightStrobeTimer = Math.max(0, this.flashlightStrobeTimer - dt);
    }
    if (this.fovPulseTimer > 0) {
      this.fovPulseTimer = Math.max(0, this.fovPulseTimer - dt);
    }

    this.horrorDirector.update({
      dt,
      elapsed,
      playerPos: this.playerPos,
      playerYaw: this.yaw,
      playerPitch: this.pitch,
      currentArea: this.progress.currentArea,
      isIndoor: this.playerPos.z < 12.2,
      isHiding: this.progress.isHiding,
      flashlightOn: this.progress.flashlightOn,
      mainDoorLocked: this.mainDoorLocked,
      solvedCount: this.progress.solvedPuzzles.length,
      evidenceCount: this.progress.evidenceCount,
      ghostDistance: this.progress.ghostDistance,
    });
  }

  // =========================================================================
  // MAIN GAME LOOP
  // =========================================================================
  private startLoop() {
    if (this.frameId) {
      cancelAnimationFrame(this.frameId);
      clearTimeout(this.frameId);
      this.frameId = 0;
    }

    const tick = () => {
      if (this.disposed || this.appPaused) return;

      const now = performance.now();
      const dt = Math.min((now - this.lastTime) / 1000, 0.1);
      this.lastTime = now;
      const elapsed = now * 0.001;

      this.updateScene(dt, elapsed);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateScene(dt: number, elapsed: number) {
    // Animate dust & rain (respecting active quality drawRange to save mobile CPU)
    const rainPos = this.mansion.rainParticles.geometry.attributes.position as THREE.BufferAttribute;
    const activeRain = Math.min(
      rainPos.count,
      this.mansion.rainParticles.geometry.drawRange.count
    );
    for (let i = 0; i < activeRain; i++) {
      let y = rainPos.getY(i) - dt * 15;
      if (y < 0) y = 20;
      rainPos.setY(i, y);
    }
    rainPos.needsUpdate = true;

    if (this.mansion.dustParticles.visible) {
      const dustPos = this.mansion.dustParticles.geometry.attributes.position as THREE.BufferAttribute;
      const activeDust = Math.min(
        dustPos.count,
        this.mansion.dustParticles.geometry.drawRange.count
      );
      for (let i = 0; i < activeDust; i++) {
        const y = dustPos.getY(i) + Math.sin(elapsed + i) * dt * 0.08;
        dustPos.setY(i, y);
      }
      dustPos.needsUpdate = true;
    }

    // Electrical sparks near Basement Breaker Panel
    const sparkPos = this.mansion.sparkParticles.geometry.attributes.position as THREE.BufferAttribute;
    const activeSparks = Math.min(
      sparkPos.count,
      this.mansion.sparkParticles.geometry.drawRange.count
    );
    for (let i = 0; i < activeSparks; i++) {
      let sy = sparkPos.getY(i) - dt * (2.4 + (i % 4) * 0.45);
      if (sy < -3.65) {
        sy = -1.9 - (i % 3) * 0.14;
        sparkPos.setX(i, -13.4 + Math.sin(elapsed * 7 + i) * 0.42);
        sparkPos.setZ(i, -8.0 + Math.cos(elapsed * 9 + i) * 0.42);
      }
      sparkPos.setY(i, sy);
    }
    sparkPos.needsUpdate = true;
    this.mansion.sparkParticles.visible = !this.powerRestored || Math.sin(elapsed * 18) > 0.4;

    // Supernatural cyan vortex particles around Lab Containment Pod
    const spiritPos = this.mansion.spiritParticles.geometry.attributes.position as THREE.BufferAttribute;
    const activeSpirit = Math.min(
      spiritPos.count,
      this.mansion.spiritParticles.geometry.drawRange.count
    );
    for (let i = 0; i < activeSpirit; i++) {
      const angle = elapsed * 0.85 + i * 0.42;
      const rad = 0.72 + ((i % 7) * 0.11);
      spiritPos.setX(i, Math.cos(angle) * rad);
      spiritPos.setZ(i, 9.2 + Math.sin(angle) * rad);
      let py = spiritPos.getY(i) + dt * 0.45;
      if (py > -1.0) py = -3.5;
      spiritPos.setY(i, py);
    }
    spiritPos.needsUpdate = true;

    // Low-lying mist / smoke drift in Basement & Attic
    if (this.mansion.smokeParticles.visible) {
      const smokePos = this.mansion.smokeParticles.geometry.attributes.position as THREE.BufferAttribute;
      const activeSmoke = Math.min(
        smokePos.count,
        this.mansion.smokeParticles.geometry.drawRange.count
      );
      for (let i = 0; i < activeSmoke; i++) {
        let sx = smokePos.getX(i) + Math.sin(elapsed * 0.35 + i) * dt * 0.22;
        if (sx > 10) sx = -10;
        if (sx < -10) sx = 10;
        smokePos.setX(i, sx);
      }
      smokePos.needsUpdate = true;
    }

    // Subtle pendulum sway on hanging lamp sconces
    for (let i = 0; i < this.mansion.hangingFixtures.length; i++) {
      const f = this.mansion.hangingFixtures[i];
      f.group.rotation.z = Math.sin(elapsed * 1.15 + f.seed) * 0.042;
    }

    // Flicker lamps (respecting room light switches + paranormal surgeTimer)
    for (let i = 0; i < this.mansion.flickerLights.length; i++) {
      const fl = this.mansion.flickerLights[i];
      if (!fl.userEnabled || (fl.labOnly && !this.powerRestored)) {
        fl.light.intensity = 0;
        if (fl.bulbMat) fl.bulbMat.emissiveIntensity = 0;
        continue;
      }
      let surging = false;
      if (fl.surgeTimer && fl.surgeTimer > 0) {
        fl.surgeTimer = Math.max(0, fl.surgeTimer - dt);
        surging = true;
      }
      const wave = surging
        ? Math.sin(elapsed * 42 + fl.seed) * Math.sin(elapsed * 29 + fl.seed)
        : Math.sin(elapsed * 7.5 + fl.seed) * Math.sin(elapsed * 19.3 + fl.seed);
      const dip = surging ? (wave > 0.15 ? 0.1 : 1.15) : wave > 0.78 ? 0.22 : 1.0;
      fl.light.intensity = fl.baseIntensity * dip;
      if (fl.bulbMat) fl.bulbMat.emissiveIntensity = 1.5 * dip;
    }

    // Animate doors smoothly
    for (const door of this.mansion.doors.values()) {
      if (door.isSliding && door.slideAxis === 'x' && door.closedPos !== undefined && door.openOffset !== undefined) {
        const targetPos = door.isOpen ? door.closedPos + door.openOffset : door.closedPos;
        door.pivot.position.x = THREE.MathUtils.damp(door.pivot.position.x, targetPos, 6, dt);
      } else {
        door.currentAngle = THREE.MathUtils.damp(door.currentAngle, door.targetAngle, 7, dt);
        door.pivot.rotation.y = door.currentAngle;
      }
    }

    // Animate searchable cabinet doors smoothly
    for (let i = 0; i < this.mansion.cabinets.length; i++) {
      const cab = this.mansion.cabinets[i];
      const targetAngle = cab.isOpen ? -Math.PI * 0.48 : 0;
      cab.doorPivot.rotation.y = THREE.MathUtils.damp(cab.doorPivot.rotation.y, targetAngle, 7, dt);
    }

    // Animate swaying curtains from draft / broken windows
    for (let i = 0; i < this.mansion.swayingCurtains.length; i++) {
      const c = this.mansion.swayingCurtains[i];
      const amp = c.brokenWindow ? 0.08 : 0.025;
      const freq = c.brokenWindow ? 2.4 : 1.0;
      c.mesh.rotation.z = c.baseRotZ + Math.sin(elapsed * freq + c.seed) * amp;
    }

    // Screen-specific camera & logic
    if (this.screen === 'menu') {
      const sway = Math.sin(elapsed * 0.22) * 3.5;
      this.camera.position.set(sway, 3.4 + Math.sin(elapsed * 0.35) * 0.25, 29.5);
      _lookTarget.set(0, 4.2, 10);
      this.camera.lookAt(_lookTarget);
      this.flashlight.intensity = 0;
      this.flashlightCone.visible = false;
      return;
    }

    if (this.screen === 'intro') {
      this.introTime += dt;
      // 11-second cinematic: Forest -> Gate -> Porch -> Enter Mansion -> Door Slams
      const t = this.introTime;
      if (t < 3.5) {
        this.callbacks.onIntroPhaseChange(0);
        this.camera.position.set(Math.sin(t * 0.3) * 2.5, 2.8, 38 - t * 2.4);
        this.camera.lookAt(0, 4.0, 12);
      } else if (t < 7.5) {
        this.callbacks.onIntroPhaseChange(1);
        const p = (t - 3.5) / 4.0;
        this.camera.position.set(0, THREE.MathUtils.lerp(2.4, 1.75, p), THREE.MathUtils.lerp(29.6, 15.0, p));
        this.camera.lookAt(0, 2.2, 12);
      } else if (t < 10.5) {
        this.callbacks.onIntroPhaseChange(2);
        const p = (t - 7.5) / 3.0;
        this.camera.position.set(0, 2.0, THREE.MathUtils.lerp(15.0, 9.5, p));
        this.camera.lookAt(0, 1.9, 0);
        if (p > 0.7 && !this.introDoorSlammed) {
          this.introDoorSlammed = true;
          soundEngine.playDoor('slam');
        }
      } else {
        this.playerPos.set(0, 0, 28.5); // Spawn player outside gate ready to play!
        this.yaw = 0;
        this.pitch = 0.04;
        this.setScreen('playing');
        this.callbacks.onScreenChange('playing');
      }
      return;
    }

    if (this.screen === 'ending') {
      this.endingTime += dt;
      if (this.activeEnding === 'bad_ending') {
        // Camera looks into the Ghost's face as it looms
        this.ghost.group.visible = true;
        this.ghost.position.set(this.playerPos.x, this.playerPos.y, this.playerPos.z - 1.4);
        this.ghost.group.position.copy(this.ghost.position);
        this.ghost.group.rotation.y = 0;
        this.camera.position.set(this.playerPos.x, this.playerPos.y + 1.55, this.playerPos.z);
        this.camera.lookAt(this.ghost.position.x, this.ghost.position.y + 2.1, this.ghost.position.z);
      } else {
        // Walk backwards looking at the Mansion fading into mist
        const dist = Math.min(18, this.endingTime * 2.1);
        this.camera.position.set(Math.sin(this.endingTime * 0.4) * 0.8, 2.1, 15 + dist);
        this.camera.lookAt(0, 4.5, 10);
      }
      return;
    }

    if (this.screen !== 'playing' || this.modalPaused) return;

    this.progress.elapsedSeconds += dt;
    if (this.camShakeTimer > 0) this.camShakeTimer = Math.max(0, this.camShakeTimer - dt);
    this.updatePlayerMovement(dt, elapsed);
    this.updateFlashlight(dt, elapsed);
    this.updateRaycastInteractable(elapsed);
    this.updateHorrorEvents(dt, elapsed);

    // Smooth camera FOV pulse / zoom during chase & scare events
    const chaseFovBoost = this.ghost.state === 'CHASE' && !this.progress.isHiding ? 4.5 : 0;
    const targetFov = 68 + chaseFovBoost + (this.fovPulseTimer > 0 ? this.fovOffset : 0);
    this.currentFov = THREE.MathUtils.damp(this.currentFov, targetFov, 7, dt);
    if (Math.abs(this.camera.fov - this.currentFov) > 0.02) {
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    // Update 3D Web Audio listener position & forward orientation
    _forward.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    soundEngine.updateListener(this.camera.position, _forward, _camUp);

    // Check Mission 1 completion: Entering the Foyer (z < 10.9)
    if (!this.mainDoorLocked && this.playerPos.z < 10.8 && this.playerPos.y < 1.5 && Math.abs(this.playerPos.x) < 4) {
      this.mainDoorLocked = true;
      const mainDoor = this.mansion.doors.get('main_entrance');
      if (mainDoor) {
        mainDoor.isOpen = false;
        mainDoor.targetAngle = 0;
        mainDoor.locked = true;
        mainDoor.collider.enabled = true;
        this.updateDoorTargetPrompt(mainDoor, 'Locked From Outside');
      }
      soundEngine.playDoor('slam', mainDoor?.pivot.position);
      this.completeMission(0); // Mission 1: Enter the abandoned mansion
      this.ghost.activate();
      this.callbacks.onNotification('The front door slammed shut behind you! Search the rooms to unlock the Library.', 'horror');
      this.syncHud(true);
      this.triggerAutoSave();
    }

    // Check Mission 7 completion: Entering the Underground Laboratory
    if (
      this.progress.currentArea === 'Underground Laboratory' &&
      this.progress.missions[6] &&
      !this.progress.missions[6].completed
    ) {
      this.completeMission(6); // Mission 7: Explore the underground laboratory
      this.callbacks.onNotification('Entered the Underground Laboratory. Search for Dr. Blackwood’s research records.', 'mission');
      this.syncHud(true);
      this.triggerAutoSave();
    }

    // Update Ghost AI
    const ghostDist = this.ghost.position.distanceTo(this.playerPos);
    this.progress.ghostDistance = ghostDist;
    this.progress.ghostState = this.ghost.state;

    this.ghost.update(
      dt,
      this.playerPos,
      this.progress.isHiding,
      this.progress.isCrouching,
      this.progress.flashlightOn,
      (damage) => {
        this.progress.health = Math.max(0, this.progress.health - damage);
        this.camShakeMag = 0.095;
        this.camShakeMaxDur = 0.4;
        this.camShakeTimer = 0.4;
        this.fovOffset = -6.0;
        this.fovPulseTimer = 0.45;
        soundEngine.playScareSting();
        this.callbacks.onDamageFlash();
        this.callbacks.onDistortionPulse();
        this.syncHud(true);
        if (this.progress.health <= 0) {
          this.startEndingCinematic('bad_ending');
        }
      },
      () => {
        // Ghost saw player hide and pulls them out of the wardrobe
        if (this.hidingSpot) {
          if (this.hidingSpot.exitPos) {
            this.playerPos.copy(this.hidingSpot.exitPos);
          } else {
            this.playerPos.copy(this.preHidePos);
          }
          this.hidingSpot = null;
          this.progress.isHiding = false;
          soundEngine.playDoor('slam', this.playerPos);
          this.callbacks.onNotification('She saw where you hid!', 'horror');
          this.syncHud(true);
        }
      }
    );

    const isIndoor = this.playerPos.z < 12.2;
    soundEngine.setEnvironmentState(
      isIndoor,
      ghostDist,
      this.ghost.state === 'CHASE',
      this.progress.isHiding,
      this.progress.currentArea,
      this.horrorDirector.isSuspicionActive
    );

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.25) {
      this.hudSyncTimer = 0;
      this.syncHud(false);
    }
  }

  private updatePlayerMovement(dt: number, elapsed: number) {
    const input = inputManager.consumeFrameInput(
      dt,
      this.settings.mouseSensitivity,
      this.settings.touchSensitivity
    );

    if (this.hidingSpot && this.hidingSpot.hideViewPos && this.hidingSpot.hideLookDir) {
      this.camera.position.lerp(this.hidingSpot.hideViewPos, Math.min(1, dt * 8));
      // Subtle tense breathing sway while hiding inside wardrobe
      this.camera.position.y += Math.sin(elapsed * 2.1) * 0.0022;
      _lookTarget.copy(this.camera.position).add(this.hidingSpot.hideLookDir);
      this.camera.lookAt(_lookTarget);
      return;
    }

    if (input.lookDeltaX !== 0 || input.lookDeltaY !== 0) {
      this.yaw -= input.lookDeltaX;
      this.pitch = THREE.MathUtils.clamp(
        this.pitch - input.lookDeltaY,
        -Math.PI * 0.44,
        Math.PI * 0.44
      );
    }

    const forwardInput = input.moveY;
    const strafeInput = input.moveX;
    const sprinting = input.sprint && !this.progress.isCrouching && forwardInput > 0.2;
    const speed = this.progress.isCrouching ? 2.1 : sprinting ? 5.1 : 3.3;

    _forward.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    _right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    _move.set(0, 0, 0);
    _move.addScaledVector(_forward, forwardInput);
    _move.addScaledVector(_right, strafeInput);

    const isMoving = _move.lengthSq() > 0.001;
    this.isMovingNow = isMoving;
    if (isMoving) {
      _move.normalize().multiplyScalar(speed * dt);

      // Axis-separated sliding collision
      const nextX = this.playerPos.x + _move.x;
      const floorX = this.getFloorHeightAt(nextX, this.playerPos.z, this.playerPos.y);
      if (floorX !== null && !this.collidesAt(nextX, floorX, this.playerPos.z)) {
        this.playerPos.x = nextX;
        this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, floorX, 18, dt);
      }

      const nextZ = this.playerPos.z + _move.z;
      const floorZ = this.getFloorHeightAt(this.playerPos.x, nextZ, this.playerPos.y);
      if (floorZ !== null && !this.collidesAt(this.playerPos.x, floorZ, nextZ)) {
        this.playerPos.z = nextZ;
        this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, floorZ, 18, dt);
      }

      this.headbobTime += dt * (sprinting ? 11.5 : 7.8);
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = sprinting ? 0.32 : this.progress.isCrouching ? 0.62 : 0.48;
        soundEngine.playFootstep(sprinting, this.playerPos.z > 12.1);
        if (sprinting && this.mainDoorLocked) {
          this.ghost.notifyNoise(this.playerPos, 15);
        }
      }
    }

    const targetEye = this.progress.isCrouching ? 1.02 : 1.68;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 10, dt);
    const bobOffset = isMoving ? Math.sin(this.headbobTime) * (sprinting ? 0.05 : 0.03) : Math.sin(this.headbobTime * 0.3) * 0.005;

    const shakeMag = this.camShakeTimer > 0 ? (this.camShakeTimer / this.camShakeMaxDur) * this.camShakeMag : 0;
    const shakeX = shakeMag > 0 ? Math.sin(elapsed * 62) * shakeMag : 0;
    const shakeY = shakeMag > 0 ? Math.cos(elapsed * 54) * shakeMag : 0;

    this.camera.position.set(
      this.playerPos.x + shakeX,
      this.playerPos.y + this.eyeHeight + bobOffset + shakeY,
      this.playerPos.z
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw + shakeX * 0.4;
    this.camera.rotation.x = this.pitch + shakeY * 0.4;
  }

  private updateFlashlight(dt: number, elapsed: number) {
    const cfg = getDifficultyConfig(this.progress.difficulty);
    if (this.progress.flashlightOn && this.progress.battery > 0) {
      this.progress.battery = Math.max(0, this.progress.battery - dt * 1.15 * cfg.batteryDrainRate);
      if (this.progress.battery < 15 && !this.lowBatteryWarned) {
        this.lowBatteryWarned = true;
        const reloadHint = this.isTouchMode() ? 'Tap [Reload]' : 'Press [R]';
        this.callbacks.onNotification(`Flashlight battery critical (<15%)! ${reloadHint} if you have a spare.`, 'warning');
      }
      if (this.progress.battery <= 0) {
        this.progress.flashlightOn = false;
        soundEngine.playFlashlightClick();
        const reloadHint = this.isTouchMode() ? 'Tap [Reload]' : 'Press [R]';
        this.callbacks.onNotification(`Flashlight battery died! ${reloadHint} to reload.`, 'warning');
      }
    }

    // Position flashlight slightly lower-right of camera with subtle walking hand sway
    const swayX = this.isMovingNow ? Math.sin(this.headbobTime * 0.5) * 0.022 : Math.sin(elapsed * 1.2) * 0.004;
    const swayY = this.isMovingNow ? Math.abs(Math.cos(this.headbobTime * 0.5)) * 0.016 : 0;
    _tmpVec.set(0.18 + swayX, -0.14 - swayY, -0.25).applyEuler(this.camera.rotation).add(this.camera.position);
    this.flashlight.position.copy(_tmpVec);

    _forward.set(swayX * 0.4, -swayY * 0.3, -1).applyEuler(this.camera.rotation);
    this.flashlightTarget.position.copy(this.camera.position).addScaledVector(_forward, 6);
    this.flashlightTarget.updateMatrixWorld();

    this.flashlightCone.position.copy(this.flashlight.position);
    this.flashlightCone.quaternion.copy(this.camera.quaternion);

    if (!this.progress.flashlightOn || this.progress.battery <= 0) {
      this.flashlight.intensity = 0;
      this.flashlightCone.visible = false;
      return;
    }

    let flicker = 1.0;
    if (this.flashlightStrobeTimer > 0) {
      flicker = Math.sin(elapsed * 58) > 0 ? 0.15 : 1.0;
    } else if (this.progress.battery < 15) {
      flicker = Math.sin(elapsed * 34) * Math.sin(elapsed * 17) > 0.45 ? 0.2 : 0.88;
    }

    this.flashlight.intensity = 4.4 * flicker;
    this.flashlightCone.visible = flicker > 0.4;
  }

  private isRayOccluded(hitDistance: number, ignoreObj: InteractableObject): boolean {
    const ray = _raycaster.ray;
    const ignoreDoorId = ignoreObj.doorRef ? `door_${ignoreObj.doorRef.id}` : '';
    const ignoreWardrobeId = ignoreObj.target.type === 'hide' ? `wardrobe_${ignoreObj.target.id}` : '';

    for (let i = 0; i < this.mansion.colliders.length; i++) {
      const c = this.mansion.colliders[i];
      if (!c.enabled) continue;
      if (c.id === ignoreDoorId || c.id === ignoreWardrobeId) continue;
      const isOccluder =
        c.id === 'wall' ||
        c.id.startsWith('base_wall') ||
        c.id.startsWith('attic_wall') ||
        c.id.startsWith('base_stair_wall') ||
        c.id.startsWith('door_') ||
        c.id.startsWith('wardrobe_');
      if (!isOccluder) continue;

      _occBox.min.set(c.minX, c.minY, c.minZ);
      _occBox.max.set(c.maxX, c.maxY, c.maxZ);
      if (ray.intersectBox(_occBox, _occHit)) {
        const d = ray.origin.distanceTo(_occHit);
        if (d < hitDistance - 0.14) return true;
      }
    }

    for (let i = 0; i < this.mansion.slabOccluders.length; i++) {
      const s = this.mansion.slabOccluders[i];
      _occBox.min.set(s.minX, s.minY, s.minZ);
      _occBox.max.set(s.maxX, s.maxY, s.maxZ);
      if (ray.intersectBox(_occBox, _occHit)) {
        const d = ray.origin.distanceTo(_occHit);
        if (d < hitDistance - 0.14) return true;
      }
    }

    return false;
  }

  private updateRaycastInteractable(elapsed: number) {
    if (this.hidingSpot) {
      this.highlightLines.visible = false;
      if (this.lastInteractableId !== 'exit_hide') {
        this.lastInteractableId = 'exit_hide';
        this.callbacks.onInteractTargetChange({
          id: 'exit_hide',
          type: 'hide',
          prompt: 'Step Out of Hiding',
        });
      }
      return;
    }

    _raycaster.setFromCamera(_centerNDC, this.camera);
    _raycaster.far = 2.85;
    const hits = _raycaster.intersectObjects(this.mansion.raycastMeshes, false);

    if (hits.length > 0) {
      const hit = hits[0];
      const idx = hit.object.userData.interactableIndex;
      if (typeof idx === 'number') {
        const obj = this.mansion.interactables[idx];
        if (!this.isRayOccluded(hit.distance, obj)) {
          this.currentHover = obj;

          // Update dynamic door prompt if player now holds the required key
          if (obj.target.type === 'door' && obj.doorRef) {
            const door = obj.doorRef;
            if (door.locked && door.requiredKeyId && this.hasItem(door.requiredKeyId)) {
              obj.target.prompt = 'Unlock Door (Use Key)';
            }
          }

          // Update 3D highlight wireframe around hovered object
          _hlBox.setFromObject(obj.collectGroup ?? obj.mesh);
          _hlBox.getSize(_hlSize);
          _hlBox.getCenter(_hlCenter);
          this.highlightLines.position.copy(_hlCenter);
          this.highlightLines.scale.set(_hlSize.x + 0.04, _hlSize.y + 0.04, _hlSize.z + 0.04);
          (this.highlightLines.material as THREE.LineBasicMaterial).opacity =
            0.48 + Math.sin(elapsed * 5.0) * 0.24;
          this.highlightLines.visible = true;

          if (this.lastInteractableId !== obj.target.id + obj.target.prompt) {
            this.lastInteractableId = obj.target.id + obj.target.prompt;
            this.callbacks.onInteractTargetChange({ ...obj.target });
          }
          return;
        }
      }
    }

    this.currentHover = null;
    this.highlightLines.visible = false;
    if (this.lastInteractableId !== null) {
      this.lastInteractableId = null;
      this.callbacks.onInteractTargetChange(null);
    }
  }

  private syncHud(immediate: boolean) {
    void immediate;
    this.callbacks.onProgressUpdate({
      ...this.progress,
      inventory: [...this.progress.inventory],
      missions: this.progress.missions.map((m) => ({ ...m })),
      solvedPuzzles: [...this.progress.solvedPuzzles],
      unlockedDoors: [...this.progress.unlockedDoors],
      collectedWorldIds: [...this.progress.collectedWorldIds],
      discoveredClues: [...this.progress.discoveredClues],
      completedInteractions: [...this.progress.completedInteractions],
    });
  }

  public getProgress(): GameProgressState {
    return this.progress;
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.unsubscribeInputActions?.();
    this.unsubscribeInputActions = null;
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    document.removeEventListener('mousemove', this.handleMouseMove);
    document.removeEventListener('pointerlockchange', this.handlePointerLockChange);
    this.exitPointerLock();
    this.horrorDirector?.dispose();
    this.ghost?.dispose();
    this.mansion?.dispose();
    this.mats?.dispose();
    this.envRT?.dispose();
    if (this.highlightLines) {
      this.highlightLines.geometry.dispose();
      (this.highlightLines.material as THREE.Material).dispose();
    }
    if (this.flashlightCone) {
      this.flashlightCone.geometry.dispose();
      (this.flashlightCone.material as THREE.Material).dispose();
    }
    this.moonLight?.shadow.map?.dispose();
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.domElement.remove();
    }
  }
}
