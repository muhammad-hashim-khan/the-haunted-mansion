import React from 'react';
import { Flashlight, Heart, Backpack, BookOpen, Pause } from 'lucide-react';
import { GameProgressState, InputMode, InteractableTarget } from '../types/game';
import { MobileControls } from './MobileControls';

interface GameHUDProps {
  progress: GameProgressState;
  interactTarget: InteractableTarget | null;
  pointerLocked: boolean;
  inputMode: InputMode;
  damageFlash: boolean;
  distortionPulse?: boolean;
  notifications: { id: number; text: string; tone: string }[];
  onRequestPointerLock: () => void;
  onOpenInventory: () => void;
  onOpenJournal: () => void;
  onOpenPause: () => void;
}

export const GameHUD: React.FC<GameHUDProps> = ({
  progress,
  interactTarget,
  pointerLocked,
  inputMode,
  damageFlash,
  distortionPulse = false,
  notifications,
  onRequestPointerLock,
  onOpenInventory,
  onOpenJournal,
  onOpenPause,
}) => {
  const activeMission =
    progress.missions[progress.currentMissionIndex] ??
    progress.missions[progress.missions.length - 1];

  const isTouch = inputMode === 'touch';
  const dangerClose = progress.ghostState === 'CHASE' || progress.ghostDistance < 12;
  const dangerIntensity =
    progress.ghostState === 'CHASE'
      ? 0.55
      : progress.ghostDistance < 12
        ? Math.max(0.08, (1 - progress.ghostDistance / 12) * 0.42)
        : 0;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 select-none text-[#ece4d8]">
      {/* Damage Red Vignette */}
      {damageFlash && (
        <div
          className="fixed inset-0 transition-opacity duration-200"
          style={{
            background:
              'radial-gradient(circle, rgba(0,0,0,0) 35%, rgba(175,14,14,0.72) 100%)',
          }}
        />
      )}

      {/* Brief Paranormal Distortion Edge Pulse */}
      {distortionPulse && (
        <div
          className="fixed inset-0"
          style={{
            boxShadow:
              'inset 0 0 90px rgba(130, 185, 225, 0.34), inset 6px 0 28px rgba(210, 60, 75, 0.25), inset -6px 0 28px rgba(90, 170, 235, 0.25)',
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(210,235,255,0.06) 0px, rgba(210,235,255,0.06) 1px, transparent 1px, transparent 5px)',
          }}
        />
      )}

      {/* Hiding / Proximity Distortion & Chase Vignette */}
      {(progress.isHiding || dangerClose) && (
        <div
          className="fixed inset-0 transition-opacity duration-300"
          style={{
            background: progress.isHiding
              ? 'radial-gradient(circle, rgba(0,0,0,0.05) 35%, rgba(0,0,0,0.88) 100%)'
              : `radial-gradient(circle, rgba(0,0,0,0) 52%, rgba(110,10,10,${dangerIntensity.toFixed(2)}) 100%)`,
            boxShadow:
              progress.ghostState === 'CHASE'
                ? 'inset 0 0 70px rgba(155, 22, 22, 0.35)'
                : dangerClose
                  ? 'inset 0 0 45px rgba(80, 14, 18, 0.22)'
                  : undefined,
          }}
        />
      )}

      {/* Subtle Paranormal Scanline Interference when Entity is Very Close */}
      {(progress.ghostState === 'CHASE' || progress.ghostDistance < 8.5) && (
        <div
          className="fixed inset-0 opacity-20"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 4px)',
          }}
        />
      )}

      {/* Mobile Touch Joystick, Look Surface & Action Buttons */}
      {isTouch && (
        <MobileControls progress={progress} interactTarget={interactTarget} />
      )}

      {/* Chase Warning */}
      {progress.ghostState === 'CHASE' && !progress.isHiding && (
        <div
          className={`absolute left-1/2 -translate-x-1/2 border border-[#7a2626] bg-[#1c0909]/90 px-4 py-1.5 text-center text-[11px] font-semibold tracking-widest text-[#f5b0b0] ${
            isTouch ? 'top-16' : 'bottom-28'
          }`}
        >
          ENTITY PURSUING — BREAK LINE OF SIGHT OR HIDE
        </div>
      )}

      {/* Top-Left: Health, Battery (on mobile) & Current Mission */}
      <div
        className={`absolute space-y-2 ${
          isTouch ? 'left-3 top-3 max-w-[235px] sm:max-w-xs' : 'left-6 top-6 max-w-sm space-y-3'
        }`}
      >
        <div
          className={`border border-white/10 ${isTouch ? 'px-3 py-2' : 'px-4 py-3'}`}
          style={{ backgroundColor: 'rgba(10, 10, 12, 0.72)' }}
        >
          <div className="flex items-center justify-between gap-4 text-xs">
            <span className="flex items-center gap-2 font-medium text-[#e0c8c8]">
              <Heart className="h-3.5 w-3.5 text-[#c94747]" />
              Health
            </span>
            <span className="font-['JetBrains_Mono'] tabular-nums text-[#f0e6d2]">
              {Math.round(progress.health)}%
            </span>
          </div>
          <div className={`mt-1.5 h-1.5 bg-[#261a1a] ${isTouch ? 'w-44' : 'w-52'}`}>
            <div
              className="h-full bg-[#b83232] transition-all duration-200"
              style={{ width: `${Math.max(0, progress.health)}%` }}
            />
          </div>

          {isTouch && (
            <div className="mt-2 border-t border-white/10 pt-2">
              <div className="flex items-center justify-between gap-3 text-[11px]">
                <span className="flex items-center gap-1.5 text-[#e8decb]">
                  <Flashlight
                    className={`h-3.5 w-3.5 ${
                      progress.flashlightOn ? 'text-[#f2cc7e]' : 'text-[#6e675d]'
                    }`}
                  />
                  <span>
                    {progress.flashlightOn ? 'ON' : 'OFF'} · {progress.spareBatteries} Spare
                  </span>
                </span>
                <span
                  className={`font-['JetBrains_Mono'] tabular-nums ${
                    progress.battery < 15 ? 'text-[#e06565]' : 'text-[#dfd6c7]'
                  }`}
                >
                  {Math.round(progress.battery)}%
                </span>
              </div>
              <div className="mt-1 h-1.5 w-44 bg-[#1c1a16]">
                <div
                  className={`h-full transition-all duration-200 ${
                    progress.battery < 15 ? 'bg-[#c94747]' : 'bg-[#c9a259]'
                  }`}
                  style={{ width: `${Math.max(0, progress.battery)}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {activeMission && (
          <div
            className={`border border-white/10 ${isTouch ? 'px-3 py-2' : 'px-4 py-3'}`}
            style={{ backgroundColor: 'rgba(10, 10, 12, 0.72)' }}
          >
            <div className="text-[10px] font-semibold tracking-wider text-[#c49f64] sm:text-[11px]">
              MISSION {activeMission.id}/{progress.missions.length} · {progress.currentArea}
            </div>
            <div className="mt-0.5 text-xs font-semibold text-[#f3eadb] sm:mt-1 sm:text-sm">
              {activeMission.title}
            </div>
            {!isTouch && (
              <div className="mt-1 text-xs leading-snug text-[#aba295]">
                {activeMission.description}
              </div>
            )}
            <div className="mt-1.5 font-['JetBrains_Mono'] text-[10px] text-[#8d8579] sm:text-[11px]">
              Evidence: {progress.evidenceCount}/{progress.totalEvidence} · Puzzles: {progress.solvedPuzzles.length}/5
            </div>
          </div>
        )}
      </div>

      {/* Top-Right Quick Actions */}
      <div
        className={`pointer-events-auto absolute z-30 flex items-center gap-2 ${
          isTouch ? 'right-3 top-3' : 'right-6 top-6'
        }`}
      >
        <button
          onClick={onOpenJournal}
          className={`flex items-center gap-2 border border-white/10 text-xs text-[#dfd6c7] hover:bg-[#1f1c18] ${
            isTouch ? 'min-h-[44px] px-3' : 'px-3 py-2'
          }`}
          style={{ backgroundColor: 'rgba(10, 10, 12, 0.78)' }}
        >
          <BookOpen className="h-4 w-4 text-[#c49f64]" />
          <span>{isTouch ? 'Journal' : 'Journal [J]'}</span>
        </button>
        <button
          onClick={onOpenInventory}
          className={`flex items-center gap-2 border border-white/10 text-xs text-[#dfd6c7] hover:bg-[#1f1c18] ${
            isTouch ? 'min-h-[44px] px-3' : 'px-3 py-2'
          }`}
          style={{ backgroundColor: 'rgba(10, 10, 12, 0.78)' }}
        >
          <Backpack className="h-4 w-4 text-[#c49f64]" />
          <span>{isTouch ? 'Satchel' : 'Inventory [I]'}</span>
        </button>
        <button
          onClick={onOpenPause}
          className={`flex items-center gap-2 border border-white/10 text-xs text-[#dfd6c7] hover:bg-[#1f1c18] ${
            isTouch ? 'min-h-[44px] px-3' : 'px-3 py-2'
          }`}
          style={{ backgroundColor: 'rgba(10, 10, 12, 0.78)' }}
        >
          <Pause className="h-4 w-4 text-[#9e9484]" />
          <span>{isTouch ? 'Pause' : 'Menu [Esc]'}</span>
        </button>
      </div>

      {/* Notifications Feed (Top Center) */}
      <div
        className={`absolute left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 ${
          isTouch ? 'top-16 w-[86vw] max-w-md' : 'top-6'
        }`}
      >
        {notifications.map((n) => (
          <div
            key={n.id}
            className={`border px-4 py-2 text-center text-xs font-medium shadow-lg ${
              n.tone === 'horror'
                ? 'border-[#7a2626] bg-[#210b0b] text-[#f5b8b8]'
                : n.tone === 'mission'
                  ? 'border-[#78613b] bg-[#1e1810] text-[#f5e6c8]'
                  : n.tone === 'warning'
                    ? 'border-[#6e4b26] bg-[#1f150c] text-[#f2cfa4]'
                    : 'border-white/15 bg-[#111214] text-[#e4ddd1]'
            }`}
          >
            {n.text}
          </div>
        ))}
      </div>

      {/* Center Reticle & Interact Prompt */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="h-1.5 w-1.5 rounded-full bg-white/75" />
        {interactTarget && (
          <div
            className="mt-5 whitespace-nowrap border border-white/15 px-3.5 py-1.5 text-center text-xs font-medium text-[#f5ebd8]"
            style={{ backgroundColor: 'rgba(10, 10, 12, 0.85)' }}
          >
            {!isTouch && (
              <span className="mr-2 font-['JetBrains_Mono'] font-bold text-[#d4a962]">
                [E]
              </span>
            )}
            {interactTarget.prompt}
          </div>
        )}
      </div>

      {/* Desktop Pointer Lock Prompt Banner */}
      {!isTouch && !pointerLocked && (
        <div className="pointer-events-auto absolute inset-x-0 bottom-24 flex justify-center">
          <button
            onClick={onRequestPointerLock}
            className="border border-[#8c7046] bg-[#1a150f] px-6 py-2.5 text-xs font-semibold tracking-wider text-[#f5ead6] shadow-xl hover:bg-[#292016]"
          >
            CLICK HERE TO LOCK MOUSE & LOOK AROUND (WASD Move · E Interact · F Flashlight)
          </button>
        </div>
      )}

      {/* Desktop Bottom-Left: Flashlight & Battery */}
      {!isTouch && (
        <div
          className="absolute bottom-6 left-6 border border-white/10 px-4 py-3"
          style={{ backgroundColor: 'rgba(10, 10, 12, 0.72)' }}
        >
          <div className="flex items-center gap-4 text-xs">
            <span className="flex items-center gap-2 font-medium text-[#e8decb]">
              <Flashlight
                className={`h-4 w-4 ${
                  progress.flashlightOn ? 'text-[#f2cc7e]' : 'text-[#6e675d]'
                }`}
              />
              <span>Flashlight {progress.flashlightOn ? 'ON' : 'OFF'} [F]</span>
            </span>
            <span
              className={`font-['JetBrains_Mono'] tabular-nums ${
                progress.battery < 15 ? 'text-[#e06565]' : 'text-[#dfd6c7]'
              }`}
            >
              {Math.round(progress.battery)}%
            </span>
          </div>
          <div className="mt-2 h-1.5 w-52 bg-[#1c1a16]">
            <div
              className={`h-full transition-all duration-200 ${
                progress.battery < 15 ? 'bg-[#c94747]' : 'bg-[#c9a259]'
              }`}
              style={{ width: `${Math.max(0, progress.battery)}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-[#9c9284]">
            <span>Spare Batteries: {progress.spareBatteries} [R]</span>
            <span>{progress.isCrouching ? 'Crouching' : progress.isHiding ? 'Hiding' : 'Standing'}</span>
          </div>
        </div>
      )}
    </div>
  );
};
