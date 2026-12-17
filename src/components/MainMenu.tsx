import React, { useState } from 'react';
import { Play, RotateCcw, Settings, HelpCircle, Award, LogOut, AlertTriangle } from 'lucide-react';
import { SaveGameData } from '../types/game';

interface MainMenuProps {
  savedGame: SaveGameData | null;
  inputMode?: 'keyboard_mouse' | 'touch' | 'gamepad';
  onNewGame: () => void;
  onContinue: () => void;
  onOpenSettings: () => void;
  onOpenHowToPlay: () => void;
  onOpenCredits: () => void;
  onExit: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  savedGame,
  inputMode = 'keyboard_mouse',
  onNewGame,
  onContinue,
  onOpenSettings,
  onOpenHowToPlay,
  onOpenCredits,
  onExit,
}) => {
  const [confirmNewGame, setConfirmNewGame] = useState(false);

  const handleNewGameClick = () => {
    if (savedGame) {
      setConfirmNewGame(true);
    } else {
      onNewGame();
    }
  };

  return (
    <div
      className="touch-scroll fixed inset-0 z-20 flex flex-col justify-between overflow-y-auto p-6 sm:p-10 md:p-16"
      style={{
        background:
          'linear-gradient(90deg, rgba(6,7,10,0.92) 0%, rgba(6,7,10,0.65) 48%, rgba(6,7,10,0.22) 100%)',
      }}
    >
      {/* Top Header */}
      <div className="text-xs font-medium tracking-widest text-[#938a7c]">
        BLACKWOOD ESTATE · 20 YEARS AFTER THE DISAPPEARANCE
      </div>

      {/* Main Title & Navigation */}
      <div className="max-w-lg">
        <h1 className="font-['Cinzel'] text-4xl font-bold leading-tight tracking-wide text-[#f0e7d8] md:text-6xl">
          THE HAUNTED MANSION
        </h1>
        <p className="mt-3 text-sm tracking-widest text-[#b5897d]">
          SOME SECRETS SHOULD NEVER BE DISCOVERED.
        </p>

        <nav className="mt-9 flex flex-col gap-2.5">
          <button
            onClick={handleNewGameClick}
            className="flex w-72 items-center gap-3 border border-[#6e593c] bg-[#2a2015] px-5 py-3 text-left text-sm font-semibold tracking-wider text-[#f5ebd8] transition-colors hover:bg-[#3d2e1e]"
          >
            <Play className="h-4 w-4 text-[#d4a962]" />
            <span>NEW GAME</span>
          </button>

          <button
            onClick={onContinue}
            disabled={!savedGame}
            className="flex w-72 items-center justify-between border border-[#363028] bg-[#141210] px-5 py-3 text-left text-sm font-medium tracking-wider text-[#dcd3c5] transition-colors hover:bg-[#221e1a] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="flex items-center gap-3">
              <RotateCcw className="h-4 w-4 text-[#9e9484]" />
              <span>CONTINUE</span>
            </span>
            {savedGame && (
              <span className="font-['JetBrains_Mono'] text-xs text-[#8f8577]">
                {savedGame.progress.currentArea}
              </span>
            )}
          </button>

          <button
            onClick={onOpenSettings}
            className="flex w-72 items-center gap-3 border border-[#363028] bg-[#141210] px-5 py-3 text-left text-sm font-medium tracking-wider text-[#dcd3c5] transition-colors hover:bg-[#221e1a]"
          >
            <Settings className="h-4 w-4 text-[#9e9484]" />
            <span>SETTINGS</span>
          </button>

          <button
            onClick={onOpenHowToPlay}
            className="flex w-72 items-center gap-3 border border-[#363028] bg-[#141210] px-5 py-3 text-left text-sm font-medium tracking-wider text-[#dcd3c5] transition-colors hover:bg-[#221e1a]"
          >
            <HelpCircle className="h-4 w-4 text-[#9e9484]" />
            <span>HOW TO PLAY</span>
          </button>

          <button
            onClick={onOpenCredits}
            className="flex w-72 items-center gap-3 border border-[#363028] bg-[#141210] px-5 py-3 text-left text-sm font-medium tracking-wider text-[#dcd3c5] transition-colors hover:bg-[#221e1a]"
          >
            <Award className="h-4 w-4 text-[#9e9484]" />
            <span>CREDITS</span>
          </button>

          <button
            onClick={onExit}
            className="flex w-72 items-center gap-3 border border-[#3d2525] bg-[#181010] px-5 py-3 text-left text-sm font-medium tracking-wider text-[#d9b2b2] transition-colors hover:bg-[#261616]"
          >
            <LogOut className="h-4 w-4 text-[#b86565]" />
            <span>EXIT</span>
          </button>
        </nav>
      </div>

      {/* Footer note */}
      <div className="pt-4 text-xs text-[#7d7569]">
        {inputMode === 'touch'
          ? 'Headphones recommended for 3D spatial audio · Virtual Joystick & Touch Camera'
          : 'Headphones recommended for 3D spatial audio · WASD + Mouse Pointer Lock'}
      </div>

      {/* Overwrite Save Confirmation Dialog */}
      {confirmNewGame && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(5, 7, 10, 0.9)' }}
        >
          <div className="w-full max-w-md border border-[#5c4932] bg-[#12100e] p-6 text-[#e6dfd3] shadow-2xl">
            <div className="flex items-center gap-2.5 text-[#e2b368]">
              <AlertTriangle className="h-5 w-5" />
              <h2 className="font-['Cinzel'] text-lg font-semibold text-[#f5ebd8]">
                Start New Investigation?
              </h2>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-[#bfb5a5]">
              Starting a new game will erase your saved checkpoint in{' '}
              <strong className="text-[#efe5d5]">
                {savedGame?.progress.currentArea}
              </strong>
              . Are you sure you want to continue?
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                onClick={() => setConfirmNewGame(false)}
                className="border border-[#3a332a] bg-[#1b1815] px-4 py-2 text-xs font-medium text-[#cfc6b8] hover:bg-[#29231d]"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setConfirmNewGame(false);
                  onNewGame();
                }}
                className="border border-[#755e3c] bg-[#45331d] px-4 py-2 text-xs font-semibold text-[#f5ebd8] hover:bg-[#5c4326]"
              >
                Overwrite & Start
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
