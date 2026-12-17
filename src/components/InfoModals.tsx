import React, { useState } from 'react';
import { X, Keyboard, Smartphone, ShieldAlert, Puzzle, Save } from 'lucide-react';
import { loadStudentCredits, saveStudentCredits, StudentCredits } from '../data/gameData';
import { InputMode } from '../types/game';

interface HowToPlayProps {
  inputMode: InputMode;
  onClose: () => void;
}

interface ModalProps {
  onClose: () => void;
}

export const HowToPlayModal: React.FC<HowToPlayProps> = ({ inputMode, onClose }) => {
  const [tab, setTab] = useState<'controls' | 'survival' | 'puzzles'>('controls');
  const isTouch = inputMode === 'touch';

  const desktopControls = [
    ['W / A / S / D', 'Move around the mansion'],
    ['Mouse', 'Look around (click viewport to lock cursor)'],
    ['Shift', 'Sprint (faster escape, louder footsteps)'],
    ['Ctrl or C', 'Toggle Crouch (quieter footsteps, harder to spot)'],
    ['E', 'Interact, open doors, collect items, hide in wardrobes'],
    ['F', 'Toggle Flashlight ON / OFF'],
    ['R', 'Reload replacement battery into flashlight'],
    ['I / J', 'Open Investigator Satchel [I] or Story Journal [J]'],
    ['F11 / Esc', 'Toggle Fullscreen [F11] · Pause [Esc]'],
  ];

  const touchControls = [
    ['Left Joystick', 'Analog movement in any direction'],
    ['Right Screen Drag', 'Rotate camera smoothly (multitouch supported)'],
    ['Use / Hide', 'Open doors, pick up clues, or hide inside wardrobes'],
    ['Light Button', 'Toggle Flashlight ON / OFF'],
    ['Sprint Button', 'Toggle faster escape pace (louder footsteps)'],
    ['Crouch Button', 'Toggle stealth stance to avoid ghost vision'],
    ['Reload Button', 'Appears when spare batteries are ready'],
    ['Satchel / Journal', 'Top-right buttons open items & story discoveries'],
  ];

  const activeControls = isTouch ? touchControls : desktopControls;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(5, 7, 10, 0.9)' }}
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col border border-[#3a332a] bg-[#110f0d] text-[#e6dfd3] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#2b2620] px-6 py-4">
          <h2 className="font-['Cinzel'] text-xl font-semibold text-[#f0e6d2]">
            How to Play & Interactive Guide
          </h2>
          <button
            onClick={onClose}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center border border-[#383129] bg-[#1b1815] text-[#c7bdb0] hover:bg-[#2a241f]"
            aria-label="Close how to play"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tutorial Category Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-[#2b2620] bg-[#0e0c0a] px-6 py-2.5">
          {[
            {
              id: 'controls' as const,
              label: isTouch ? 'Touch Controls' : 'Controls & Camera',
              Icon: isTouch ? Smartphone : Keyboard,
            },
            { id: 'survival' as const, label: 'Stealth & Hiding', Icon: ShieldAlert },
            { id: 'puzzles' as const, label: 'Flashlight & Puzzles', Icon: Puzzle },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`flex min-h-[40px] items-center gap-2 border px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'border-[#b38f54] bg-[#261e15] text-[#f5ebd8]'
                  : 'border-transparent text-[#9c9180] hover:border-[#332c24] hover:text-[#e6dfd3]'
              }`}
            >
              <item.Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <div className="touch-scroll min-h-[260px] overflow-y-auto p-6 text-sm">
          {tab === 'controls' && (
            <div className="space-y-4">
              {!isTouch ? (
                <div className="flex flex-wrap items-center justify-between gap-4 border border-[#2b2620] bg-[#161310] p-4">
                  <div className="flex items-center gap-4">
                    <div className="grid grid-cols-3 gap-1 text-center font-['JetBrains_Mono'] text-xs">
                      <span />
                      <span className="border border-[#5c4a35] bg-[#261e15] px-2.5 py-1 text-[#f0e5d1]">W</span>
                      <span />
                      <span className="border border-[#5c4a35] bg-[#261e15] px-2.5 py-1 text-[#f0e5d1]">A</span>
                      <span className="border border-[#5c4a35] bg-[#261e15] px-2.5 py-1 text-[#f0e5d1]">S</span>
                      <span className="border border-[#5c4a35] bg-[#261e15] px-2.5 py-1 text-[#f0e5d1]">D</span>
                    </div>
                    <div className="text-xs text-[#bdb3a3]">
                      <div className="font-semibold text-[#efe5d5]">First-Person Exploration</div>
                      <div className="mt-0.5 text-[#9c9180]">Click inside the game screen to lock mouse look.</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 font-['JetBrains_Mono'] text-xs">
                    <span className="border border-[#5c4a35] bg-[#261e15] px-2.5 py-1 text-[#d4ad63]">E</span>
                    <span className="border border-[#3a332a] bg-[#1c1815] px-2.5 py-1 text-[#dfd6c7]">F</span>
                    <span className="border border-[#3a332a] bg-[#1c1815] px-2.5 py-1 text-[#dfd6c7]">R</span>
                    <span className="border border-[#3a332a] bg-[#1c1815] px-2.5 py-1 text-[#dfd6c7]">I</span>
                    <span className="border border-[#3a332a] bg-[#1c1815] px-2.5 py-1 text-[#dfd6c7]">J</span>
                  </div>
                </div>
              ) : (
                <div className="border border-[#2b2620] bg-[#161310] p-4 text-xs text-[#bdb3a3]">
                  <div className="font-semibold text-[#efe5d5]">Mobile Touchscreen Controls</div>
                  <div className="mt-1 text-[#9c9180]">
                    Use your left thumb on the bottom-left virtual joystick to move, and drag anywhere on the right side of the screen to aim your flashlight and look around simultaneously.
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 sm:grid-cols-2">
                {activeControls.map(([key, desc]) => (
                  <div key={key} className="flex items-center justify-between gap-3 border-b border-[#1f1b17] pb-1.5 text-xs">
                    <span className="font-['JetBrains_Mono'] font-semibold text-[#d4ad63]">
                      {key}
                    </span>
                    <span className="text-right text-[#c2b8a8]">{desc}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'survival' && (
            <div className="space-y-4 text-xs leading-relaxed text-[#cfc6b8]">
              <div className="border border-[#2b2620] bg-[#161310] p-4">
                <div className="font-semibold text-[#efe5d5]">1. Listen & Watch for the Entity</div>
                <p className="mt-1 text-[#b8ae9f]">
                  The ghost patrols corridors, staircases, and rooms. Wearing headphones lets you pinpoint spatial footsteps, whispers, and breathing. Sprinting near the ghost alerts it to investigate your sound.
                </p>
              </div>
              <div className="border border-[#2b2620] bg-[#161310] p-4">
                <div className="font-semibold text-[#efe5d5]">2. Break Line of Sight & Hide in Wardrobes</div>
                <p className="mt-1 text-[#b8ae9f]">
                  {isTouch
                    ? 'Tap Hide facing an open wooden wardrobe to slip inside. Make sure the entity does not see you enter—break line of sight around a corner first.'
                    : 'Press [E] facing an open wooden wardrobe to slip inside. Make sure the entity does not see you enter—if it loses sight around a corner first, you can wait safely until it leaves.'}
                </p>
              </div>
              <div className="border border-[#2b2620] bg-[#161310] p-4">
                <div className="font-semibold text-[#efe5d5]">3. Crouch Stealth</div>
                <p className="mt-1 text-[#b8ae9f]">
                  {isTouch
                    ? 'Tap the Crouch button to quiet your footsteps and shrink detection range in dark hallways.'
                    : 'Toggle crouch (Ctrl / C) to quiet your footsteps and shrink detection range in dark hallways.'}
                </p>
              </div>
            </div>
          )}

          {tab === 'puzzles' && (
            <div className="space-y-4 text-xs leading-relaxed text-[#cfc6b8]">
              <div className="border border-[#2b2620] bg-[#161310] p-4">
                <div className="font-semibold text-[#efe5d5]">Flashlight Battery Discipline</div>
                <p className="mt-1 text-[#b8ae9f]">
                  Turn off your flashlight in lit rooms or use wall light switches to conserve charge. Below 15%, the beam flickers. Collect spare batteries inside cabinets and tables, and reload before your charge hits zero.
                </p>
              </div>
              <div className="border border-[#2b2620] bg-[#161310] p-4">
                <div className="font-semibold text-[#efe5d5]">Solving Clues & Unlocking the True Ending</div>
                <p className="mt-1 text-[#b8ae9f]">
                  Every lock and puzzle has a real clue inside the mansion—review them anytime in your Story Journal. Recover all 7 core evidence records before overriding the front exit to unlock the True Ending.
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end border-t border-[#2b2620] px-6 py-4">
          <button
            onClick={onClose}
            className="min-h-[44px] border border-[#755e3c] bg-[#45331d] px-6 py-2 text-xs font-medium text-[#f5ebd8] hover:bg-[#5c4326]"
          >
            Understood
          </button>
        </div>
      </div>
    </div>
  );
};

export const CreditsModal: React.FC<ModalProps> = ({ onClose }) => {
  const [credits, setCredits] = useState<StudentCredits>(() => loadStudentCredits());
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = () => {
    saveStudentCredits(credits);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(5, 7, 10, 0.9)' }}
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col border border-[#3a332a] bg-[#110f0d] text-[#e6dfd3] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#2b2620] px-6 py-4">
          <h2 className="font-['Cinzel'] text-xl font-semibold text-[#f0e6d2]">
            Credits
          </h2>
          <button
            onClick={onClose}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center border border-[#383129] bg-[#1b1815] text-[#c7bdb0] hover:bg-[#2a241f]"
            aria-label="Close credits"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="touch-scroll space-y-4 overflow-y-auto p-6 text-sm leading-relaxed text-[#cfc6b8]">
          <div>
            <div className="font-['Cinzel'] text-base font-semibold text-[#f0e6d2]">
              THE HAUNTED MANSION
            </div>
            <div className="text-xs text-[#9c9180]">
              Developed as an academic 3D game development project.
            </div>
          </div>

          <div className="space-y-1.5 border-y border-[#2b2620] py-3.5 text-xs text-[#bdb3a3]">
            <div>3D Engine & PBR Materials: Three.js WebGL + Procedural Canvas Textures</div>
            <div>Audio & Spatial Soundscape: Real-time Web Audio API Synthesizer</div>
            <div>Enemy AI & Paranormal Events: 6-State FSM + Centralized Horror Director</div>
            <div>UI & Persistence: React, TypeScript, Tailwind CSS & LocalStorage</div>
          </div>

          {/* Editable Student / Developer Credit Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-[#e6d7be]">
                Developer / Student Credit (Editable)
              </div>
              {savedNotice && (
                <span className="text-[11px] text-[#66c28e]">Saved locally</span>
              )}
            </div>

            <div className="space-y-2.5 text-xs">
              <div>
                <label className="mb-1 block text-[#9e9484]">Developer / Student Name</label>
                <input
                  type="text"
                  value={credits.developerName}
                  placeholder="Enter your name"
                  onChange={(e) => setCredits({ ...credits, developerName: e.target.value })}
                  className="w-full border border-[#332c24] bg-[#181512] px-3 py-2 text-[#efe5d5] placeholder-[#686055] focus:border-[#b38f54] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[#9e9484]">Course / Academic Program</label>
                <input
                  type="text"
                  value={credits.courseTitle}
                  onChange={(e) => setCredits({ ...credits, courseTitle: e.target.value })}
                  className="w-full border border-[#332c24] bg-[#181512] px-3 py-2 text-[#efe5d5] focus:border-[#b38f54] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[#9e9484]">University / Department</label>
                <input
                  type="text"
                  value={credits.institution}
                  placeholder="Enter institution name"
                  onChange={(e) => setCredits({ ...credits, institution: e.target.value })}
                  className="w-full border border-[#332c24] bg-[#181512] px-3 py-2 text-[#efe5d5] placeholder-[#686055] focus:border-[#b38f54] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[#9e9484]">Additional Notes / Acknowledgements</label>
                <input
                  type="text"
                  value={credits.customNotes}
                  placeholder="Optional project notes"
                  onChange={(e) => setCredits({ ...credits, customNotes: e.target.value })}
                  className="w-full border border-[#332c24] bg-[#181512] px-3 py-2 text-[#efe5d5] placeholder-[#686055] focus:border-[#b38f54] focus:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-[#2b2620] px-6 py-4">
          <button
            onClick={handleSave}
            className="inline-flex items-center gap-2 border border-[#3d5c48] bg-[#16261b] px-4 py-2 text-xs font-medium text-[#a3e6bc] hover:bg-[#1e3625]"
          >
            <Save className="h-3.5 w-3.5" /> Save Credits
          </button>
          <button
            onClick={onClose}
            className="border border-[#755e3c] bg-[#45331d] px-6 py-2 text-xs font-medium text-[#f5ebd8] hover:bg-[#5c4326]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
