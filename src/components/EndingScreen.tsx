import React, { useEffect, useState } from 'react';
import { RotateCcw, Home } from 'lucide-react';
import { Difficulty, EndingType } from '../types/game';
import { TOTAL_EVIDENCE_COUNT } from '../data/gameData';

interface EndingScreenProps {
  ending: EndingType;
  evidenceCount: number;
  totalEvidence: number;
  solvedCount: number;
  elapsedSeconds: number;
  difficulty: Difficulty;
  onRestart: () => void;
  onMainMenu: () => void;
}

export const EndingScreen: React.FC<EndingScreenProps> = ({
  ending,
  evidenceCount,
  totalEvidence,
  solvedCount,
  elapsedSeconds,
  difficulty,
  onRestart,
  onMainMenu,
}) => {
  const [fadedIn, setFadedIn] = useState(false);

  useEffect(() => {
    const id = window.setTimeout(() => setFadedIn(true), 80);
    return () => window.clearTimeout(id);
  }, []);

  const mins = Math.floor(elapsedSeconds / 60);
  const secs = Math.floor(elapsedSeconds % 60);
  const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const config = {
    escape: {
      kicker: 'Normal Escape Ending',
      title: 'YOU ESCAPED... BUT THE TRUTH REMAINS BURIED.',
      accent: 'text-[#d4b06a]',
      story:
        'You wrench open the heavy front doors and sprint past the rusted iron gates into the pouring rain. You escaped Blackwood Manor alive—yet without all seven investigation records, the fate of Dr. Edward Blackwood and his family remains locked inside the darkness behind you.',
    },
    true_ending: {
      kicker: 'True Ending · Mystery Solved',
      title: 'THE TRUTH HAS FINALLY BEEN REVEALED.',
      accent: 'text-[#7ce0bd]',
      story:
        'With all seven evidence records recovered, you expose the tragic truth of Dr. Edward Blackwood’s consciousness-transfer experiments twenty years ago. When Eleanor fell gravely ill, Edward’s desperate resonance trial fractured her consciousness—and young Clara’s—into the restless entity haunting the estate. With the archives brought into the light of dawn, Blackwood Manor finally falls silent.',
    },
    bad_ending: {
      kicker: 'Bad Ending · Game Over',
      title: 'THE MANSION CLAIMS ANOTHER SOUL.',
      accent: 'text-[#d96262]',
      story:
        'Your flashlight dies as the spectral figure closes the distance in the dark. The entity of Blackwood Manor binds another soul to wander its silent hallways forever—waiting for the next visitor drawn by an anonymous warning letter.',
    },
  }[ending];

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-6 transition-opacity duration-700 ${
        fadedIn ? 'opacity-100' : 'opacity-0'
      }`}
      style={{ backgroundColor: 'rgba(4, 5, 8, 0.92)' }}
    >
      <div className="touch-scroll max-h-[92vh] w-full max-w-2xl overflow-y-auto border border-[#3a332a] bg-[#100e0d] p-6 text-[#e8e1d5] shadow-2xl sm:p-8">
        <div className="text-xs font-medium tracking-wider text-[#9c9181]">
          {config.kicker}
        </div>
        <h1 className={`mt-2 font-['Cinzel'] text-2xl font-bold leading-snug md:text-3xl ${config.accent}`}>
          {config.title}
        </h1>

        <p className="mt-5 text-sm leading-relaxed text-[#cfc6b8]">
          {config.story}
        </p>

        {/* Run Summary */}
        <div className="mt-7 grid grid-cols-2 gap-4 border-y border-[#2b2620] py-4 sm:grid-cols-4">
          <div>
            <div className="text-xs text-[#8f8577]">Time</div>
            <div className="mt-1 font-['JetBrains_Mono'] text-base font-semibold tabular-nums text-[#efe6d6]">
              {timeStr}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#8f8577]">Evidence</div>
            <div className="mt-1 font-['JetBrains_Mono'] text-base font-semibold tabular-nums text-[#efe6d6]">
              {evidenceCount} / {totalEvidence || TOTAL_EVIDENCE_COUNT}
            </div>
          </div>
          <div>
            <div className="text-xs text-[#8f8577]">Puzzles</div>
            <div className="mt-1 font-['JetBrains_Mono'] text-base font-semibold tabular-nums text-[#efe6d6]">
              {solvedCount} / 5
            </div>
          </div>
          <div>
            <div className="text-xs text-[#8f8577]">Difficulty</div>
            <div className="mt-1 text-base font-semibold capitalize text-[#efe6d6]">
              {difficulty}
            </div>
          </div>
        </div>

        <div className="mt-7 flex flex-wrap items-center gap-3">
          <button
            onClick={onRestart}
            className="inline-flex items-center gap-2 border border-[#755e3c] bg-[#45331d] px-5 py-2.5 text-sm font-medium text-[#f5ebd8] hover:bg-[#5c4326]"
          >
            <RotateCcw className="h-4 w-4" /> Restart Investigation
          </button>
          <button
            onClick={onMainMenu}
            className="inline-flex items-center gap-2 border border-[#3a332b] bg-[#1a1714] px-5 py-2.5 text-sm font-medium text-[#dcd3c4] hover:bg-[#28231e]"
          >
            <Home className="h-4 w-4" /> Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
