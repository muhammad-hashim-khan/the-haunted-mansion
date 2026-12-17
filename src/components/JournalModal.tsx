import React, { useState } from 'react';
import {
  X,
  BookOpen,
  FileText,
  FolderLock,
  Compass,
  Sparkles,
  CheckCircle2,
  Circle,
  Lock,
  Eye,
} from 'lucide-react';
import { GameProgressState, InventoryItem } from '../types/game';
import {
  ITEM_CATALOG,
  JOURNAL_CLUE_ORDER,
  JOURNAL_DOCUMENT_ORDER,
  JOURNAL_EVIDENCE_ORDER,
  TOTAL_EVIDENCE_COUNT,
} from '../data/gameData';
import { soundEngine } from '../audio/SoundEngine';

type JournalTab = 'evidence' | 'documents' | 'clues' | 'story' | 'missions';

interface JournalModalProps {
  progress: GameProgressState;
  inputMode?: 'keyboard_mouse' | 'touch' | 'gamepad';
  onInspectDocument: (item: InventoryItem) => void;
  onClose: () => void;
}

export const JournalModal: React.FC<JournalModalProps> = ({
  progress,
  inputMode = 'keyboard_mouse',
  onInspectDocument,
  onClose,
}) => {
  const [tab, setTab] = useState<JournalTab>('evidence');
  const [selectedId, setSelectedId] = useState<string>(JOURNAL_EVIDENCE_ORDER[0]);
  const isTouch = inputMode === 'touch';

  const unlockedSet = new Set<string>([
    ...progress.discoveredClues,
    ...progress.inventory.map((i) => i.id),
  ]);

  const renderEntryList = (ids: string[]) => {
    const selectedItem = ids.includes(selectedId) ? ITEM_CATALOG[selectedId] : ITEM_CATALOG[ids[0]];
    const isSelectedUnlocked = selectedItem ? unlockedSet.has(selectedItem.id) : false;

    return (
      <div className="grid flex-1 grid-cols-1 overflow-hidden md:grid-cols-12">
        <div className="touch-scroll space-y-2 overflow-y-auto border-b border-[#2b2620] p-4 md:col-span-5 md:border-b-0 md:border-r">
          {ids.map((id, idx) => {
            const item = ITEM_CATALOG[id];
            if (!item) return null;
            const unlocked = unlockedSet.has(id);
            const active = (selectedItem?.id ?? '') === id;
            return (
              <button
                key={id}
                onClick={() => setSelectedId(id)}
                className={`flex w-full items-center justify-between gap-3 border px-3.5 py-3 text-left transition-colors ${
                  active
                    ? 'border-[#b38f54] bg-[#241d15]'
                    : 'border-[#29231d] bg-[#161310] hover:border-[#4d4234]'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-['JetBrains_Mono'] text-[10px] text-[#8e8476]">
                    Entry {String(idx + 1).padStart(2, '0')}
                  </div>
                  <div className="truncate text-xs font-semibold text-[#efe6d6]">
                    {unlocked ? item.name : 'Undiscovered Entry'}
                  </div>
                </div>
                {unlocked ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#66c28e]" />
                ) : (
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#6e655a]" />
                )}
              </button>
            );
          })}
        </div>

        <div className="touch-scroll flex flex-col justify-between overflow-y-auto p-4 md:col-span-7 md:p-6">
          {selectedItem && isSelectedUnlocked ? (
            <div>
              <div className="border-b border-[#29231d] pb-3">
                <div className="text-xs text-[#9c9180]">
                  {selectedItem.isEvidence ? 'Core Case Evidence' : `Archive · ${selectedItem.category}`}
                </div>
                <h3 className="mt-1 font-['Cinzel'] text-xl font-semibold text-[#f3ead8]">
                  {selectedItem.name}
                </h3>
              </div>
              <p className="mt-3 text-xs italic text-[#b6ab9a]">{selectedItem.description}</p>
              <div className="mt-4 whitespace-pre-line border border-[#302921] bg-[#171410] p-4 font-serif text-sm leading-relaxed text-[#e5dcc9]">
                {selectedItem.detailText}
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center border border-[#241f1a] bg-[#0e0c0a] p-8 text-center">
              <Lock className="h-8 w-8 text-[#5c5348]" />
              <h3 className="mt-3 font-['Cinzel'] text-base font-semibold text-[#c7bdb0]">
                Entry Locked
              </h3>
              <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#8d8376]">
                This record has not been uncovered yet. Explore the rooms of Blackwood Manor, solve mechanisms, and examine desks and trunks to unlock it.
              </p>
            </div>
          )}

          {selectedItem && isSelectedUnlocked && selectedItem.detailText && (
            <div className="mt-5 flex justify-end border-t border-[#29231d] pt-4">
              <button
                onClick={() => {
                  soundEngine.playPageTurn();
                  onInspectDocument(selectedItem);
                }}
                className="inline-flex items-center gap-2 border border-[#6e593b] bg-[#362919] px-4 py-2 text-xs font-medium text-[#f2e7d5] hover:bg-[#4a3822]"
              >
                <Eye className="h-3.5 w-3.5" /> Open Full Page View
              </button>
            </div>
          )}
        </div>
      </div>
    );
  };

  const storyOrder = [...JOURNAL_DOCUMENT_ORDER, ...JOURNAL_EVIDENCE_ORDER];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4"
      style={{ backgroundColor: 'rgba(5, 7, 10, 0.9)' }}
    >
      <div className="flex h-[92vh] max-h-[600px] w-full max-w-5xl flex-col border border-[#3a332a] bg-[#110f0d] text-[#e6dfd3] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2b2620] px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center gap-3">
            <BookOpen className="h-5 w-5 text-[#c9a259]" />
            <div>
              <h2 className="font-['Cinzel'] text-lg font-semibold tracking-wide text-[#f0e6d2] sm:text-xl">
                Case Investigation Journal
              </h2>
              <p className="mt-0.5 text-xs text-[#9c9180]">
                Evidence: {progress.evidenceCount}/{TOTAL_EVIDENCE_COUNT} · Missions: {progress.missions.filter((m) => m.completed).length}/{progress.missions.length}{!isTouch ? ' · Press [J] or [Esc] to Close' : ''}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center border border-[#383129] bg-[#1b1815] text-[#c7bdb0] hover:bg-[#2a241f] hover:text-white"
            aria-label="Close journal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-[#2b2620] bg-[#0e0c0a] px-4 py-2 sm:px-6 sm:py-2.5">
          {[
            { id: 'evidence' as const, label: `Evidence (${progress.evidenceCount}/${TOTAL_EVIDENCE_COUNT})`, Icon: FolderLock },
            { id: 'documents' as const, label: 'Documents', Icon: FileText },
            { id: 'clues' as const, label: 'Puzzle Clues', Icon: Compass },
            { id: 'story' as const, label: 'Story Discoveries', Icon: Sparkles },
            { id: 'missions' as const, label: 'Mission History', Icon: CheckCircle2 },
          ].map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 border px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#b38f54] bg-[#261e15] text-[#f5ebd8]'
                    : 'border-transparent text-[#9c9180] hover:border-[#332c24] hover:text-[#e6dfd3]'
                }`}
              >
                <t.Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        {tab === 'evidence' && renderEntryList(JOURNAL_EVIDENCE_ORDER)}
        {tab === 'documents' && renderEntryList(JOURNAL_DOCUMENT_ORDER)}
        {tab === 'clues' && renderEntryList(JOURNAL_CLUE_ORDER)}

        {tab === 'story' && (
          <div className="flex-1 space-y-3 overflow-y-auto p-6">
            <p className="text-xs text-[#9c9180]">
              Gradual timeline reconstructing what occurred at Blackwood Manor twenty years ago. Undiscovered chapters remain sealed until you recover the corresponding records.
            </p>
            <div className="space-y-2.5 pt-2">
              {storyOrder.map((id, idx) => {
                const item = ITEM_CATALOG[id];
                if (!item || !item.storyDiscovery) return null;
                const unlocked = unlockedSet.has(id);
                return (
                  <div
                    key={id}
                    className={`border p-4 ${
                      unlocked
                        ? 'border-[#4a3e2e] bg-[#171410]'
                        : 'border-[#241f19] bg-[#0e0c0a] opacity-65'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-['JetBrains_Mono'] text-[#c49f64]">
                        Chapter {String(idx + 1).padStart(2, '0')} · {unlocked ? item.name : 'Sealed Record'}
                      </span>
                      {unlocked ? (
                        <span className="text-[#66c28e]">Uncovered</span>
                      ) : (
                        <span className="flex items-center gap-1 text-[#787066]">
                          <Lock className="h-3 w-3" /> Locked
                        </span>
                      )}
                    </div>
                    <p className="mt-2 text-sm leading-relaxed text-[#e5dcc9]">
                      {unlocked
                        ? item.storyDiscovery
                        : 'Locked — Search the mansion rooms and laboratory to uncover this part of the Blackwood tragedy.'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'missions' && (
          <div className="flex-1 space-y-2.5 overflow-y-auto p-6">
            {progress.missions.map((m, idx) => {
              const isCurrent = idx === progress.currentMissionIndex && !m.completed;
              const isLockedFuture = idx > progress.currentMissionIndex && !m.completed;
              return (
                <div
                  key={m.id}
                  className={`flex items-start gap-3.5 border p-4 ${
                    m.completed
                      ? 'border-[#2f4f3b] bg-[#111a14]'
                      : isCurrent
                        ? 'border-[#8f7145] bg-[#1f1912]'
                        : 'border-[#241f1a] bg-[#0e0c0a] opacity-60'
                  }`}
                >
                  {m.completed ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#66c28e]" />
                  ) : isCurrent ? (
                    <Circle className="mt-0.5 h-4 w-4 shrink-0 text-[#d4a962]" />
                  ) : (
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#6e655a]" />
                  )}
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-4 text-xs">
                      <span className="font-['JetBrains_Mono'] text-[#9e9484]">
                        Mission {String(m.id).padStart(2, '0')} / {progress.missions.length}
                      </span>
                      <span
                        className={
                          m.completed
                            ? 'text-[#66c28e]'
                            : isCurrent
                              ? 'text-[#d4a962]'
                              : 'text-[#787066]'
                        }
                      >
                        {m.completed ? 'Completed' : isCurrent ? 'Active Objective' : 'Locked'}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-semibold text-[#f2e8d5]">
                      {isLockedFuture ? 'Objective Locked' : m.title}
                    </div>
                    <div className="mt-0.5 text-xs text-[#aba193]">
                      {isLockedFuture
                        ? 'Complete earlier investigation objectives to reveal this mission.'
                        : m.description}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
