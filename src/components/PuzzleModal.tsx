import React, { useState } from 'react';
import { X, RotateCcw, Check, AlertTriangle, ChevronUp, ChevronDown, Zap, Moon, Eye, Key, Skull, Sun, Hourglass } from 'lucide-react';
import { Difficulty, PuzzleId } from '../types/game';
import { soundEngine } from '../audio/SoundEngine';

interface PuzzleModalProps {
  puzzleId: PuzzleId;
  difficulty: Difficulty;
  onSolve: (puzzleId: PuzzleId) => void;
  onClose: () => void;
}

const PORTRAITS = [
  { id: '1972', title: 'The Founding Estate', year: '1972' },
  { id: '1978', title: 'Edward & Eleanor', year: '1978' },
  { id: '1982', title: 'Little Clara', year: '1982' },
  { id: '1986', title: 'The Final Autumn', year: '1986' },
];

const SYMBOLS = [
  { id: 'MOON', label: 'Moon', Icon: Moon },
  { id: 'EYE', label: 'Eye', Icon: Eye },
  { id: 'KEY', label: 'Key', Icon: Key },
  { id: 'SKULL', label: 'Skull', Icon: Skull },
  { id: 'SUN', label: 'Sun', Icon: Sun },
  { id: 'HOURGLASS', label: 'Hourglass', Icon: Hourglass },
];

export const PuzzleModal: React.FC<PuzzleModalProps> = ({
  puzzleId,
  difficulty,
  onSolve,
  onClose,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [solvedAnim, setSolvedAnim] = useState(false);

  // Puzzle 1: 4-Digit Code (1984)
  const [digits, setDigits] = useState([0, 0, 0, 0]);

  // Puzzle 2: 3 Family Clocks (3, 7, 11)
  const [clockHours, setClockHours] = useState([12, 12, 12]);

  // Puzzle 3: Painting Order (start shuffled: 1982, 1972, 1986, 1978)
  const [paintingOrder, setPaintingOrder] = useState([2, 0, 3, 1]);
  const [selectedSlot, setSelectedSlot] = useState<number | null>(null);
  const [draggedSlot, setDraggedSlot] = useState<number | null>(null);

  // Puzzle 4: Electrical Switches (2 -> 4 -> 1 -> 3)
  const [switchSeq, setSwitchSeq] = useState<number[]>([]);

  // Puzzle 5: Final Symbols (MOON -> EYE -> KEY -> SKULL)
  const [symbolSeq, setSymbolSeq] = useState<string[]>([]);

  const triggerSuccess = () => {
    setErrorMsg(null);
    setSolvedAnim(true);
    soundEngine.playPuzzleFeedback(true);
    window.setTimeout(() => {
      onSolve(puzzleId);
    }, 650);
  };

  const triggerError = (msg: string) => {
    soundEngine.playPuzzleFeedback(false);
    setErrorMsg(msg);
  };

  const easyHint = difficulty === 'easy';

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(5, 7, 10, 0.88)' }}
    >
      <div className="touch-scroll max-h-[92vh] w-full max-w-2xl overflow-y-auto border border-[#3a332a] bg-[#12100e] text-[#e6dfd3] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2b2620] px-6 py-4">
          <div>
            <h2 className="font-['Cinzel'] text-xl font-semibold tracking-wide text-[#f0e6d2]">
              {puzzleId === 'library_drawer' && 'Library Desk Combination Lock'}
              {puzzleId === 'family_clocks' && 'Living Room Family Clocks'}
              {puzzleId === 'painting_order' && 'Corridor Gallery Sequence'}
              {puzzleId === 'electrical_switches' && 'Basement Power Breaker Panel'}
              {puzzleId === 'final_symbols' && 'Project Lazarus Override Console'}
            </h2>
            <p className="mt-1 text-xs text-[#9e9484]">
              {puzzleId === 'library_drawer' && 'Enter the 4-digit year found in the Library ledger & portrait.'}
              {puzzleId === 'family_clocks' && 'Set each parlor clock to the exact hour written in the Steward’s note.'}
              {puzzleId === 'painting_order' && 'Drag and drop (or click two portraits to swap) into chronological order from earliest to latest.'}
              {puzzleId === 'electrical_switches' && 'Engage all 4 breakers in the exact ascending sequence from the Basement tag.'}
              {puzzleId === 'final_symbols' && 'Combine the Laboratory Recording and Attic Document clues to enter the 4 containment symbols.'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center border border-[#383129] bg-[#1b1815] text-[#c7bdb0] hover:bg-[#2a241f] hover:text-white"
            aria-label="Close puzzle"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          {puzzleId === 'library_drawer' && (
            <div className="space-y-6">
              <div className="flex items-center justify-center gap-4">
                {digits.map((d, idx) => (
                  <div key={idx} className="flex flex-col items-center border border-[#4a3e2e] bg-[#1c1814] px-4 py-3">
                    <button
                      onClick={() =>
                        setDigits((prev) => prev.map((v, i) => (i === idx ? (v + 1) % 10 : v)))
                      }
                      className="p-1 text-[#bfa57a] hover:text-white"
                    >
                      <ChevronUp className="h-5 w-5" />
                    </button>
                    <span className="my-2 font-['JetBrains_Mono'] text-3xl font-semibold tabular-nums text-[#f5ead6]">
                      {d}
                    </span>
                    <button
                      onClick={() =>
                        setDigits((prev) => prev.map((v, i) => (i === idx ? (v + 9) % 10 : v)))
                      }
                      className="p-1 text-[#bfa57a] hover:text-white"
                    >
                      <ChevronDown className="h-5 w-5" />
                    </button>
                  </div>
                ))}
              </div>
              {easyHint && (
                <p className="text-center text-xs text-[#bfa57a]">
                  Hint (Easy Mode): The year Project Lazarus began is 1984.
                </p>
              )}
              <div className="flex justify-center">
                <button
                  onClick={() => {
                    if (digits.join('') === '1984') triggerSuccess();
                    else triggerError('The brass tumblers jam. That combination is incorrect.');
                  }}
                  className="border border-[#755e3c] bg-[#45331d] px-6 py-2.5 text-sm font-medium text-[#f5ebd8] hover:bg-[#5c4326]"
                >
                  Unlock Drawer
                </button>
              </div>
            </div>
          )}

          {puzzleId === 'family_clocks' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {['Morning (Left)', 'Afternoon (Center)', 'Evening (Right)'].map((label, idx) => {
                  const hour = clockHours[idx];
                  const deg = (hour % 12) * 30;
                  return (
                    <div key={label} className="flex flex-col items-center border border-[#362f26] bg-[#191612] p-4">
                      <span className="mb-3 text-xs font-medium text-[#a89c8a]">{label}</span>
                      <div className="relative flex h-28 w-28 items-center justify-center rounded-full border-2 border-[#7d6642] bg-[#d6cab2]">
                        <div
                          className="absolute bottom-1/2 left-1/2 h-9 w-1 -translate-x-1/2 origin-bottom bg-[#1c150f] transition-transform"
                          style={{ transform: `translateX(-50%) rotate(${deg}deg)` }}
                        />
                        <div className="h-2.5 w-2.5 rounded-full bg-[#5a1a1a]" />
                      </div>
                      <div className="mt-3 flex items-center gap-3">
                        <button
                          onClick={() =>
                            setClockHours((prev) =>
                              prev.map((h, i) => (i === idx ? (h === 1 ? 12 : h - 1) : h))
                            )
                          }
                          className="border border-[#3d352c] bg-[#241f1a] px-2.5 py-1 text-xs hover:bg-[#332b23]"
                        >
                          -1h
                        </button>
                        <span className="w-12 text-center font-['JetBrains_Mono'] text-sm tabular-nums text-[#f0e5d1]">
                          {String(hour).padStart(2, '0')}:00
                        </span>
                        <button
                          onClick={() =>
                            setClockHours((prev) =>
                              prev.map((h, i) => (i === idx ? (h % 12) + 1 : h))
                            )
                          }
                          className="border border-[#3d352c] bg-[#241f1a] px-2.5 py-1 text-xs hover:bg-[#332b23]"
                        >
                          +1h
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              {easyHint && (
                <p className="text-center text-xs text-[#bfa57a]">
                  Hint (Easy Mode): Set the clocks to 03:00, 07:00, and 11:00.
                </p>
              )}
              <div className="flex justify-center">
                <button
                  onClick={() => {
                    if (clockHours[0] === 3 && clockHours[1] === 7 && clockHours[2] === 11) {
                      triggerSuccess();
                    } else {
                      triggerError('The gears click, but the fireplace latch remains shut.');
                    }
                  }}
                  className="border border-[#755e3c] bg-[#45331d] px-6 py-2.5 text-sm font-medium text-[#f5ebd8] hover:bg-[#5c4326]"
                >
                  Test Clock Alignment
                </button>
              </div>
            </div>
          )}

          {puzzleId === 'painting_order' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {paintingOrder.map((pIdx, slotIdx) => {
                  const p = PORTRAITS[pIdx];
                  const isSel = selectedSlot === slotIdx;
                  return (
                    <button
                      key={slotIdx}
                      draggable
                      onDragStart={() => setDraggedSlot(slotIdx)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (draggedSlot === null || draggedSlot === slotIdx) {
                          setDraggedSlot(null);
                          return;
                        }
                        setPaintingOrder((prev) => {
                          const next = [...prev];
                          const tmp = next[draggedSlot];
                          next[draggedSlot] = next[slotIdx];
                          next[slotIdx] = tmp;
                          return next;
                        });
                        setDraggedSlot(null);
                        setSelectedSlot(null);
                      }}
                      onDragEnd={() => setDraggedSlot(null)}
                      onClick={() => {
                        if (selectedSlot === null) {
                          setSelectedSlot(slotIdx);
                        } else if (selectedSlot === slotIdx) {
                          setSelectedSlot(null);
                        } else {
                          setPaintingOrder((prev) => {
                            const next = [...prev];
                            const tmp = next[selectedSlot];
                            next[selectedSlot] = next[slotIdx];
                            next[slotIdx] = tmp;
                            return next;
                          });
                          setSelectedSlot(null);
                        }
                      }}
                      className={`flex cursor-grab flex-col items-center border p-3 text-left transition-colors active:cursor-grabbing ${
                        isSel || draggedSlot === slotIdx
                          ? 'border-[#d6a85c] bg-[#2c2317]'
                          : 'border-[#4a3e2e] bg-[#1a1612] hover:border-[#8a714d]'
                      }`}
                    >
                      <div className="mb-2 flex h-24 w-full items-center justify-center border border-[#5a472e] bg-[#251f1a]">
                        <span className="font-['Cinzel'] text-sm font-bold text-[#c7b38f]">
                          Slot {slotIdx + 1}
                        </span>
                      </div>
                      <span className="text-xs font-semibold text-[#efe4d0]">{p.title}</span>
                      <span className="mt-1 font-['JetBrains_Mono'] text-xs text-[#9c8f7b]">
                        {easyHint ? p.year : 'Date in Master Bedroom'}
                      </span>
                    </button>
                  );
                })}
              </div>
              {easyHint && (
                <p className="text-center text-xs text-[#bfa57a]">
                  Hint (Easy Mode): Order from 1972 → 1978 → 1982 → 1986.
                </p>
              )}
              <div className="flex justify-center">
                <button
                  onClick={() => {
                    if (paintingOrder.every((v, i) => v === i)) {
                      triggerSuccess();
                    } else {
                      triggerError('The wall frame shudders, but the hidden latch stays locked.');
                    }
                  }}
                  className="border border-[#755e3c] bg-[#45331d] px-6 py-2.5 text-sm font-medium text-[#f5ebd8] hover:bg-[#5c4326]"
                >
                  Confirm Arrangement
                </button>
              </div>
            </div>
          )}

          {puzzleId === 'electrical_switches' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[1, 2, 3, 4].map((swId) => {
                  const activeIdx = switchSeq.indexOf(swId);
                  const isOn = activeIdx !== -1;
                  return (
                    <button
                      key={swId}
                      onClick={() => {
                        if (isOn) return;
                        const next = [...switchSeq, swId];
                        setSwitchSeq(next);
                        const expected = [2, 4, 1, 3];
                        if (next[next.length - 1] !== expected[next.length - 1]) {
                          triggerError('Short circuit! Incorrect breaker order—all switches tripped back OFF.');
                          window.setTimeout(() => setSwitchSeq([]), 550);
                        } else if (next.length === 4) {
                          triggerSuccess();
                        }
                      }}
                      className={`flex flex-col items-center border p-4 transition-colors ${
                        isOn
                          ? 'border-[#3e7d55] bg-[#16291d]'
                          : 'border-[#3f3830] bg-[#1b1917] hover:border-[#786a58]'
                      }`}
                    >
                      <Zap className={`h-6 w-6 ${isOn ? 'text-[#5cd68d]' : 'text-[#73695e]'}`} />
                      <span className="mt-2 font-['JetBrains_Mono'] text-sm font-semibold text-[#e8dfd1]">
                        Breaker {swId}
                      </span>
                      <span className="mt-1 text-xs text-[#9c9286]">
                        {isOn ? `ON (#${activeIdx + 1})` : 'OFF'}
                      </span>
                    </button>
                  );
                })}
              </div>
              {easyHint && (
                <p className="text-center text-xs text-[#bfa57a]">
                  Hint (Easy Mode): Flip switches in order 2 → 4 → 1 → 3.
                </p>
              )}
              <div className="flex justify-center">
                <button
                  onClick={() => {
                    setSwitchSeq([]);
                    setErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-2 border border-[#3d362d] bg-[#1c1916] px-4 py-2 text-xs text-[#c7bdb0] hover:bg-[#2a241f]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Reset Breakers
                </button>
              </div>
            </div>
          )}

          {puzzleId === 'final_symbols' && (
            <div className="space-y-6">
              {/* Input Slots */}
              <div className="grid grid-cols-4 gap-3">
                {[0, 1, 2, 3].map((idx) => {
                  const symId = symbolSeq[idx];
                  const sym = SYMBOLS.find((s) => s.id === symId);
                  return (
                    <div
                      key={idx}
                      className="flex h-20 flex-col items-center justify-center border border-[#3b524d] bg-[#111918]"
                    >
                      {sym ? (
                        <>
                          <sym.Icon className="h-6 w-6 text-[#7ee0c6]" />
                          <span className="mt-1 font-['JetBrains_Mono'] text-xs text-[#cbe8df]">
                            {sym.label}
                          </span>
                        </>
                      ) : (
                        <span className="font-['JetBrains_Mono'] text-xs text-[#546964]">
                          Slot {idx + 1}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Symbol Keypad */}
              <div className="grid grid-cols-3 gap-3">
                {SYMBOLS.map((sym) => (
                  <button
                    key={sym.id}
                    disabled={symbolSeq.length >= 4}
                    onClick={() => {
                      if (symbolSeq.length < 4) setSymbolSeq((p) => [...p, sym.id]);
                    }}
                    className="flex items-center justify-center gap-2.5 border border-[#36403e] bg-[#161b1a] py-3 text-sm text-[#dce5e2] hover:border-[#6da899] hover:bg-[#1e2927] disabled:opacity-40"
                  >
                    <sym.Icon className="h-4 w-4 text-[#8fd4c1]" />
                    <span>{sym.label}</span>
                  </button>
                ))}
              </div>

              {easyHint && (
                <p className="text-center text-xs text-[#bfa57a]">
                  Hint (Easy Mode): Sequence is Moon → Eye → Key → Skull.
                </p>
              )}

              <div className="flex items-center justify-center gap-3">
                <button
                  onClick={() => {
                    setSymbolSeq([]);
                    setErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-2 border border-[#3d362d] bg-[#1c1916] px-4 py-2 text-xs text-[#c7bdb0] hover:bg-[#2a241f]"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Clear
                </button>
                <button
                  disabled={symbolSeq.length !== 4}
                  onClick={() => {
                    const target = ['MOON', 'EYE', 'KEY', 'SKULL'];
                    if (symbolSeq.every((s, i) => s === target[i])) {
                      triggerSuccess();
                    } else {
                      triggerError('Override rejected! Alarm chirp echoed through the halls.');
                      setSymbolSeq([]);
                    }
                  }}
                  className="border border-[#49786c] bg-[#1d4239] px-6 py-2 text-sm font-medium text-[#e4f7f1] hover:bg-[#26574b] disabled:opacity-40"
                >
                  Execute Lockdown Override
                </button>
              </div>
            </div>
          )}

          {/* Feedback Banner */}
          {errorMsg && (
            <div className="mt-5 flex items-center gap-2.5 border border-[#702828] bg-[#291010] px-4 py-2.5 text-xs text-[#f2b3b3]">
              <AlertTriangle className="h-4 w-4 shrink-0 text-[#e05252]" />
              <span>{errorMsg}</span>
            </div>
          )}
          {solvedAnim && (
            <div className="mt-5 flex items-center gap-2.5 border border-[#2d6944] bg-[#112619] px-4 py-2.5 text-xs text-[#b7f0cc]">
              <Check className="h-4 w-4 shrink-0 text-[#4cd480]" />
              <span>Mechanism unlocked! Updating mansion state...</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
