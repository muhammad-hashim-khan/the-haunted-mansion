import React from 'react';
import { Play, Save, BookOpen, Settings, RotateCcw, Home } from 'lucide-react';
import { InputMode } from '../types/game';

interface PauseMenuProps {
  inputMode?: InputMode;
  onResume: () => void;
  onSave: () => void;
  onOpenJournal: () => void;
  onSettings: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  saveConfirmed: boolean;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  inputMode = 'keyboard_mouse',
  onResume,
  onSave,
  onOpenJournal,
  onSettings,
  onRestart,
  onMainMenu,
  saveConfirmed,
}) => {
  const isTouch = inputMode === 'touch';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(5, 7, 10, 0.85)' }}
    >
      <div className="touch-scroll max-h-[92vh] w-full max-w-sm overflow-y-auto border border-[#3a332a] bg-[#110f0d] p-6 text-[#e6dfd3] shadow-2xl sm:p-7">
        <h2 className="text-center font-['Cinzel'] text-2xl font-bold tracking-wide text-[#f0e6d2]">
          PAUSED
        </h2>
        <p className="mt-1 text-center text-xs text-[#918777]">
          The mansion waits in silence.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            onClick={onResume}
            className="flex min-h-[44px] items-center justify-center gap-2 border border-[#755e3c] bg-[#362818] py-2.5 text-sm font-medium text-[#f5ebd8] hover:bg-[#4a3721]"
          >
            <Play className="h-4 w-4" /> Resume Game
          </button>
          <button
            onClick={onOpenJournal}
            className="flex min-h-[44px] items-center justify-center gap-2 border border-[#363028] bg-[#171411] py-2.5 text-sm font-medium text-[#dfd6c7] hover:bg-[#241f1a]"
          >
            <BookOpen className="h-4 w-4 text-[#c49f64]" /> {isTouch ? 'Story Journal' : 'Story Journal [J]'}
          </button>
          <button
            onClick={onSave}
            className="flex min-h-[44px] items-center justify-center gap-2 border border-[#363028] bg-[#171411] py-2.5 text-sm font-medium text-[#dfd6c7] hover:bg-[#241f1a]"
          >
            <Save className="h-4 w-4" /> {saveConfirmed ? 'Progress Saved' : 'Save Progress'}
          </button>
          <button
            onClick={onSettings}
            className="flex min-h-[44px] items-center justify-center gap-2 border border-[#363028] bg-[#171411] py-2.5 text-sm font-medium text-[#dfd6c7] hover:bg-[#241f1a]"
          >
            <Settings className="h-4 w-4" /> Settings
          </button>
          <button
            onClick={onRestart}
            className="flex min-h-[44px] items-center justify-center gap-2 border border-[#363028] bg-[#171411] py-2.5 text-sm font-medium text-[#dfd6c7] hover:bg-[#241f1a]"
          >
            <RotateCcw className="h-4 w-4" /> Restart
          </button>
          <button
            onClick={onMainMenu}
            className="flex min-h-[44px] items-center justify-center gap-2 border border-[#4a2626] bg-[#1f1010] py-2.5 text-sm font-medium text-[#ebbbbb] hover:bg-[#2e1616]"
          >
            <Home className="h-4 w-4" /> Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
