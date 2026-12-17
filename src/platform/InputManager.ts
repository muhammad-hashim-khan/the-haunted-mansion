import { ControlScheme, InputMode } from '../types/game';
import { platformManager } from './PlatformManager';

export interface InputSnapshot {
  moveX: number; // -1 left .. +1 right
  moveY: number; // -1 backward .. +1 forward
  sprint: boolean;
  lookDeltaX: number;
  lookDeltaY: number;
}

export type InputAction =
  | 'interact'
  | 'flashlight'
  | 'reload'
  | 'crouch'
  | 'inventory'
  | 'journal'
  | 'pause';

type ModeListener = (mode: InputMode) => void;
type ActionListener = (action: InputAction) => void;
type SprintListener = (active: boolean) => void;

class InputManagerImpl {
  private keys: Record<string, boolean> = {};
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchSprint = false;
  private touchLookX = 0;
  private touchLookY = 0;
  private mouseLookX = 0;
  private mouseLookY = 0;

  private controlScheme: ControlScheme = 'auto';
  private detectedMode: InputMode = 'keyboard_mouse';
  private modeListeners = new Set<ModeListener>();
  private actionListeners = new Set<ActionListener>();
  private sprintListeners = new Set<SprintListener>();
  private prevGamepadButtons: boolean[] = [];
  private bound = false;

  constructor() {
    this.detectedMode = this.computeInitialMode();
  }

  private computeInitialMode(): InputMode {
    if (platformManager.isWindowsDesktop()) return 'keyboard_mouse';
    if (platformManager.isTouchCapable()) return 'touch';
    return 'keyboard_mouse';
  }

  public bindGlobalListeners() {
    if (this.bound || typeof window === 'undefined') return;
    this.bound = true;

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('touchstart', this.handleTouchSeen, { passive: true });
    window.addEventListener('gamepadconnected', this.handleGamepadConnected);
  }

  public unbindGlobalListeners() {
    if (!this.bound || typeof window === 'undefined') return;
    this.bound = false;

    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('touchstart', this.handleTouchSeen);
    window.removeEventListener('gamepadconnected', this.handleGamepadConnected);
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    this.keys[e.code] = true;
    if (this.controlScheme === 'auto' && this.detectedMode !== 'keyboard_mouse') {
      // Switch to desktop mode only on genuine hardware keyboard/mouse devices (not Android soft keyboard)
      if (!platformManager.isAndroidNative()) {
        this.setDetectedMode('keyboard_mouse');
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys[e.code] = false;
  };

  private handleTouchSeen = () => {
    if (this.controlScheme === 'auto' && this.detectedMode !== 'touch') {
      this.setDetectedMode('touch');
    }
  };

  private handleGamepadConnected = () => {
    if (this.controlScheme === 'auto') {
      this.setDetectedMode('gamepad');
    }
  };

  private setDetectedMode(mode: InputMode) {
    if (this.detectedMode === mode) return;
    this.detectedMode = mode;
    this.notifyModeChange();
  }

  private notifyModeChange() {
    const active = this.getActiveInputMode();
    this.modeListeners.forEach((cb) => cb(active));
  }

  private notifySprintChange() {
    this.sprintListeners.forEach((cb) => cb(this.touchSprint));
  }

  public setControlScheme(scheme: ControlScheme) {
    if (this.controlScheme === scheme) return;
    this.controlScheme = scheme;
    this.notifyModeChange();
  }

  public getActiveInputMode(): InputMode {
    if (this.controlScheme === 'touch') return 'touch';
    if (this.controlScheme === 'desktop') return 'keyboard_mouse';
    return this.detectedMode;
  }

  public subscribeMode(cb: ModeListener): () => void {
    this.modeListeners.add(cb);
    cb(this.getActiveInputMode());
    return () => {
      this.modeListeners.delete(cb);
    };
  }

  public subscribeActions(cb: ActionListener): () => void {
    this.actionListeners.add(cb);
    return () => {
      this.actionListeners.delete(cb);
    };
  }

  public subscribeTouchSprint(cb: SprintListener): () => void {
    this.sprintListeners.add(cb);
    cb(this.touchSprint);
    return () => {
      this.sprintListeners.delete(cb);
    };
  }

  public triggerAction(action: InputAction) {
    this.actionListeners.forEach((cb) => cb(action));
  }

  public setTouchJoystick(x: number, y: number, autoSprint = false) {
    this.touchMoveX = Math.max(-1, Math.min(1, x));
    this.touchMoveY = Math.max(-1, Math.min(1, y));
    if (autoSprint && !this.touchSprint) {
      this.touchSprint = true;
      this.notifySprintChange();
    }
  }

  public setTouchSprint(active: boolean) {
    if (this.touchSprint === active) return;
    this.touchSprint = active;
    this.notifySprintChange();
  }

  public addTouchLookDelta(dx: number, dy: number) {
    this.touchLookX += dx;
    this.touchLookY += dy;
  }

  public addMouseLookDelta(dx: number, dy: number) {
    this.mouseLookX += dx;
    this.mouseLookY += dy;
  }

  public clearMovementState() {
    this.keys = {};
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    if (this.touchSprint) {
      this.touchSprint = false;
      this.notifySprintChange();
    }
    this.touchLookX = 0;
    this.touchLookY = 0;
    this.mouseLookX = 0;
    this.mouseLookY = 0;
  }

  public pollGamepad(dt: number, sensitivity: number): {
    moveX: number;
    moveY: number;
    sprint: boolean;
    lookX: number;
    lookY: number;
  } {
    let moveX = 0;
    let moveY = 0;
    let sprint = false;
    let lookX = 0;
    let lookY = 0;

    if (typeof navigator === 'undefined' || !navigator.getGamepads) {
      return { moveX, moveY, sprint, lookX, lookY };
    }

    const pads = navigator.getGamepads();
    const pad = pads?.[0];
    if (!pad || !pad.connected) {
      return { moveX, moveY, sprint, lookX, lookY };
    }

    const deadzone = 0.18;
    const lx = Math.abs(pad.axes[0] ?? 0) > deadzone ? pad.axes[0] : 0;
    const ly = Math.abs(pad.axes[1] ?? 0) > deadzone ? -(pad.axes[1] ?? 0) : 0;
    const rx = Math.abs(pad.axes[2] ?? 0) > deadzone ? pad.axes[2] : 0;
    const ry = Math.abs(pad.axes[3] ?? 0) > deadzone ? pad.axes[3] : 0;

    moveX = lx;
    moveY = ly;
    lookX = rx * 2.4 * sensitivity * dt;
    lookY = ry * 1.9 * sensitivity * dt;
    sprint = Boolean(pad.buttons[4]?.pressed || pad.buttons[10]?.pressed); // LB / L3

    const checkEdge = (idx: number, action: InputAction) => {
      const pressed = Boolean(pad.buttons[idx]?.pressed);
      const wasPressed = Boolean(this.prevGamepadButtons[idx]);
      this.prevGamepadButtons[idx] = pressed;
      if (pressed && !wasPressed) {
        this.triggerAction(action);
      }
    };

    checkEdge(0, 'interact'); // A / Cross
    checkEdge(2, 'flashlight'); // X / Square
    checkEdge(1, 'crouch'); // B / Circle
    checkEdge(3, 'reload'); // Y / Triangle
    checkEdge(9, 'pause'); // Start / Options

    return { moveX, moveY, sprint, lookX, lookY };
  }

  public consumeFrameInput(
    dt: number,
    mouseSens: number,
    touchSens: number
  ): InputSnapshot {
    const kbX =
      (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) -
      (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0);
    const kbY =
      (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
      (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0);
    const kbSprint = Boolean(this.keys['ShiftLeft'] || this.keys['ShiftRight']) && kbY > 0;

    const gp = this.pollGamepad(dt, mouseSens);

    let moveX = kbX + this.touchMoveX + gp.moveX;
    let moveY = kbY + this.touchMoveY + gp.moveY;
    const mag = Math.hypot(moveX, moveY);
    if (mag > 1) {
      moveX /= mag;
      moveY /= mag;
    }

    const lookDeltaX =
      this.mouseLookX * 0.0021 * mouseSens +
      this.touchLookX * 0.0042 * touchSens +
      gp.lookX;
    const lookDeltaY =
      this.mouseLookY * 0.0021 * mouseSens +
      this.touchLookY * 0.0036 * touchSens +
      gp.lookY;

    this.mouseLookX = 0;
    this.mouseLookY = 0;
    this.touchLookX = 0;
    this.touchLookY = 0;

    return {
      moveX,
      moveY,
      sprint: kbSprint || (this.touchSprint && moveY > 0.25) || gp.sprint,
      lookDeltaX,
      lookDeltaY,
    };
  }
}

export const inputManager = new InputManagerImpl();
