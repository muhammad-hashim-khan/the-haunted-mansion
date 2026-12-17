import React from 'react';

interface IntroCinematicProps {
  phase: number;
  onSkip: () => void;
}

export const IntroCinematic: React.FC<IntroCinematicProps> = ({ phase, onSkip }) => {
  const lines = [
    'Blackwood Forest · Twenty years after Dr. Edward Blackwood and his family vanished...',
    '“The truth is inside the house. But be careful. You are not alone.”',
    'You step across the threshold—and the heavy oak door slams shut behind you.',
  ];

  return (
    <div className="pointer-events-none fixed inset-0 z-30 flex flex-col justify-between p-4 sm:p-10">
      <div className="pointer-events-auto flex justify-end">
        <button
          onClick={onSkip}
          className="min-h-[44px] border border-white/15 bg-[#111214] px-4 py-2.5 text-xs font-medium tracking-wider text-[#dfd6c7] hover:bg-[#22201d]"
        >
          SKIP INTRO
        </button>
      </div>

      <div className="mx-auto max-w-2xl text-center">
        {phase === 0 && (
          <div className="mb-3 font-['Cinzel'] text-xl font-bold tracking-widest text-[#f0e6d2] sm:text-3xl">
            THE HAUNTED MANSION
          </div>
        )}
        <p
          className="border border-white/10 px-4 py-3 font-serif text-sm text-[#ece3d3] sm:px-6 sm:text-base"
          style={{ backgroundColor: 'rgba(6, 7, 10, 0.82)' }}
        >
          {lines[Math.min(phase, lines.length - 1)]}
        </p>
      </div>
    </div>
  );
};
