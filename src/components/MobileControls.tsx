import React, { useEffect, useRef, useState } from 'react';
import {
  Hand,
  Flashlight,
  Footprints,
  ArrowDownToLine,
  EyeOff,
  BatteryCharging,
} from 'lucide-react';
import { GameProgressState, InteractableTarget } from '../types/game';
import { inputManager } from '../platform/InputManager';
import { soundEngine } from '../audio/SoundEngine';

interface MobileControlsProps {
  progress: GameProgressState;
  interactTarget: InteractableTarget | null;
}

const JOYSTICK_RADIUS = 50;

export const MobileControls: React.FC<MobileControlsProps> = ({
  progress,
  interactTarget,
}) => {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const [sprintActive, setSprintActive] = useState(false);

  const stickTouchId = useRef<number | null>(null);
  const stickCenter = useRef({ x: 0, y: 0 });
  const lookTouchId = useRef<number | null>(null);
  const lastLookPos = useRef({ x: 0, y: 0 });
  const lastTouchActionAt = useRef<Record<string, number>>({});
  const audioUnlockedRef = useRef(false);

  useEffect(() => {
    return inputManager.subscribeTouchSprint(setSprintActive);
  }, []);

  const ensureAudioUnlocked = () => {
    if (!audioUnlockedRef.current) {
      audioUnlockedRef.current = true;
      soundEngine.init();
      soundEngine.startAmbience();
    }
  };

  const handleTouchButton = (
    key: string,
    isTouch: boolean,
    fn: () => void,
    e?: React.SyntheticEvent
  ) => {
    e?.stopPropagation();
    ensureAudioUnlocked();
    const now = performance.now();
    if (isTouch) {
      e?.preventDefault();
      lastTouchActionAt.current[key] = now;
      fn();
    } else if (now - (lastTouchActionAt.current[key] ?? 0) > 450) {
      fn();
    }
  };

  const handleStickTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    ensureAudioUnlocked();
    if (stickTouchId.current !== null) return;
    const touch = e.changedTouches[0];
    if (!touch) return;
    stickTouchId.current = touch.identifier;
    const rect = e.currentTarget.getBoundingClientRect();
    stickCenter.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    updateStick(touch.clientX, touch.clientY);
  };

  const handleStickTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === stickTouchId.current) {
        updateStick(t.clientX, t.clientY);
        break;
      }
    }
  };

  const handleStickTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (stickTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === stickTouchId.current) {
        stickTouchId.current = null;
        setKnobOffset({ x: 0, y: 0 });
        inputManager.setTouchJoystick(0, 0);
        break;
      }
    }
  };

  const updateStick = (clientX: number, clientY: number) => {
    const dx = clientX - stickCenter.current.x;
    const dy = clientY - stickCenter.current.y;
    const dist = Math.hypot(dx, dy);
    const clampedDist = Math.min(JOYSTICK_RADIUS, dist);
    const angle = Math.atan2(dy, dx);
    const kx = dist > 0 ? Math.cos(angle) * clampedDist : 0;
    const ky = dist > 0 ? Math.sin(angle) * clampedDist : 0;
    setKnobOffset({ x: kx, y: ky });

    const normX = kx / JOYSTICK_RADIUS;
    const normY = -ky / JOYSTICK_RADIUS; // up on screen = +1 forward
    inputManager.setTouchJoystick(normX, normY);
  };

  // Right-side camera touch look surface (multitouch-safe)
  const handleLookTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    ensureAudioUnlocked();
    if (lookTouchId.current !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    lookTouchId.current = t.identifier;
    lastLookPos.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (t.identifier === lookTouchId.current) {
        const dx = t.clientX - lastLookPos.current.x;
        const dy = t.clientY - lastLookPos.current.y;
        lastLookPos.current = { x: t.clientX, y: t.clientY };
        inputManager.addTouchLookDelta(dx, dy);
        break;
      }
    }
  };

  const handleLookTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (lookTouchId.current === null) return;
    for (let i = 0; i < e.changedTouches.length; i++) {
      if (e.changedTouches[i].identifier === lookTouchId.current) {
        lookTouchId.current = null;
        break;
      }
    }
  };

  const canHideContext = progress.isHiding || interactTarget?.type === 'hide';
  const showReloadButton = progress.spareBatteries > 0 && progress.battery < 85;

  return (
    <div className="pointer-events-none fixed inset-0 z-25 select-none">
      {/* Right-Side Camera Drag Zone */}
      <div
        onTouchStart={handleLookTouchStart}
        onTouchMove={handleLookTouchMove}
        onTouchEnd={handleLookTouchEnd}
        onTouchCancel={handleLookTouchEnd}
        className="pointer-events-auto absolute bottom-0 left-[32%] right-0 top-14 touch-none"
        aria-label="Touch camera look surface"
      />

      {/* Bottom-Left Virtual Analog Joystick */}
      <div
        onTouchStart={handleStickTouchStart}
        onTouchMove={handleStickTouchMove}
        onTouchEnd={handleStickTouchEnd}
        onTouchCancel={handleStickTouchEnd}
        className="pointer-events-auto absolute bottom-5 left-4 flex h-32 w-32 touch-none items-center justify-center rounded-full border border-white/20 sm:bottom-6 sm:left-5"
        style={{ backgroundColor: 'rgba(10, 11, 14, 0.55)' }}
      >
        <div className="pointer-events-none absolute inset-4 rounded-full border border-white/10" />
        <div
          className="pointer-events-none flex h-14 w-14 items-center justify-center rounded-full border border-[#c49f64] shadow-lg"
          style={{
            backgroundColor: 'rgba(42, 33, 22, 0.85)',
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        >
          <div className="h-3 w-3 rounded-full bg-[#d4ad63]" />
        </div>
      </div>

      {/* Bottom-Right Ergonomic Action Buttons */}
      <div className="pointer-events-auto absolute bottom-4 right-4 flex flex-col items-end gap-2.5 sm:bottom-5 sm:right-5">
        {/* Contextual Hide / Step Out or Reload Quick Buttons */}
        <div className="flex items-center gap-2.5">
          {showReloadButton && (
            <button
              type="button"
              onTouchStart={(e) =>
                handleTouchButton('reload', true, () => inputManager.triggerAction('reload'), e)
              }
              onClick={(e) =>
                handleTouchButton('reload', false, () => inputManager.triggerAction('reload'), e)
              }
              className="flex min-h-[48px] min-w-[48px] items-center gap-1.5 rounded-full border border-[#3f7553] px-3.5 text-xs font-semibold text-[#a5e8bd] active:scale-95"
              style={{ backgroundColor: 'rgba(18, 38, 25, 0.82)' }}
            >
              <BatteryCharging className="h-4 w-4" />
              <span>Reload</span>
            </button>
          )}

          {canHideContext && (
            <button
              type="button"
              onTouchStart={(e) =>
                handleTouchButton('hide', true, () => inputManager.triggerAction('interact'), e)
              }
              onClick={(e) =>
                handleTouchButton('hide', false, () => inputManager.triggerAction('interact'), e)
              }
              className="flex min-h-[48px] min-w-[48px] items-center gap-1.5 rounded-full border border-[#b38f54] px-4 text-xs font-semibold text-[#f5ebd8] active:scale-95"
              style={{ backgroundColor: 'rgba(48, 36, 22, 0.88)' }}
            >
              <EyeOff className="h-4 w-4 text-[#d4ad63]" />
              <span>{progress.isHiding ? 'Step Out' : 'Hide'}</span>
            </button>
          )}
        </div>

        {/* Secondary Row: Crouch, Sprint, Flashlight, Primary Interact */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          <button
            type="button"
            onTouchStart={(e) =>
              handleTouchButton('crouch', true, () => inputManager.triggerAction('crouch'), e)
            }
            onClick={(e) =>
              handleTouchButton('crouch', false, () => inputManager.triggerAction('crouch'), e)
            }
            className={`flex h-12 w-12 flex-col items-center justify-center rounded-full border text-[10px] font-medium active:scale-95 ${
              progress.isCrouching
                ? 'border-[#b38f54] text-[#f5ebd8]'
                : 'border-white/20 text-[#cfc6b8]'
            }`}
            style={{
              backgroundColor: progress.isCrouching
                ? 'rgba(56, 42, 24, 0.88)'
                : 'rgba(12, 13, 16, 0.72)',
            }}
            aria-label="Toggle Crouch"
          >
            <ArrowDownToLine className="h-4 w-4" />
            <span className="mt-0.5 leading-none">Crouch</span>
          </button>

          <button
            type="button"
            onTouchStart={(e) =>
              handleTouchButton(
                'sprint',
                true,
                () => inputManager.setTouchSprint(!sprintActive),
                e
              )
            }
            onClick={(e) =>
              handleTouchButton(
                'sprint',
                false,
                () => inputManager.setTouchSprint(!sprintActive),
                e
              )
            }
            className={`flex h-12 w-12 flex-col items-center justify-center rounded-full border text-[10px] font-medium active:scale-95 ${
              sprintActive
                ? 'border-[#b38f54] text-[#f5ebd8]'
                : 'border-white/20 text-[#cfc6b8]'
            }`}
            style={{
              backgroundColor: sprintActive
                ? 'rgba(56, 42, 24, 0.88)'
                : 'rgba(12, 13, 16, 0.72)',
            }}
            aria-label="Toggle Sprint"
          >
            <Footprints className="h-4 w-4" />
            <span className="mt-0.5 leading-none">Sprint</span>
          </button>

          <button
            type="button"
            onTouchStart={(e) =>
              handleTouchButton(
                'flashlight',
                true,
                () => inputManager.triggerAction('flashlight'),
                e
              )
            }
            onClick={(e) =>
              handleTouchButton(
                'flashlight',
                false,
                () => inputManager.triggerAction('flashlight'),
                e
              )
            }
            className={`flex h-12 w-12 flex-col items-center justify-center rounded-full border text-[10px] font-medium active:scale-95 ${
              progress.flashlightOn
                ? 'border-[#d4ad63] text-[#f5ebd8]'
                : 'border-white/20 text-[#9c9284]'
            }`}
            style={{
              backgroundColor: progress.flashlightOn
                ? 'rgba(58, 46, 22, 0.88)'
                : 'rgba(12, 13, 16, 0.72)',
            }}
            aria-label="Toggle Flashlight"
          >
            <Flashlight className="h-4 w-4" />
            <span className="mt-0.5 leading-none">Light</span>
          </button>

          {/* Primary Interact CTA */}
          <button
            type="button"
            onTouchStart={(e) =>
              handleTouchButton('interact', true, () => inputManager.triggerAction('interact'), e)
            }
            onClick={(e) =>
              handleTouchButton('interact', false, () => inputManager.triggerAction('interact'), e)
            }
            className={`flex h-16 w-16 flex-col items-center justify-center rounded-full border text-[11px] font-semibold shadow-xl active:scale-95 ${
              interactTarget || progress.isHiding
                ? 'border-[#d4ad63] text-[#fff3dc]'
                : 'border-white/20 text-[#8f867a]'
            }`}
            style={{
              backgroundColor:
                interactTarget || progress.isHiding
                  ? 'rgba(72, 53, 27, 0.92)'
                  : 'rgba(14, 15, 18, 0.65)',
            }}
            aria-label="Interact"
          >
            <Hand className="h-5 w-5" />
            <span className="mt-0.5 leading-none">
              {progress.isHiding
                ? 'Exit'
                : interactTarget?.type === 'hide'
                  ? 'Hide'
                  : 'Use'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
