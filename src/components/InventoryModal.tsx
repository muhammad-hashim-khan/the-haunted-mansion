import React, { useState } from 'react';
import { X, Key, BatteryCharging, FileText, Camera, FolderLock, Eye, Volume2 } from 'lucide-react';
import { InventoryItem } from '../types/game';
import { soundEngine } from '../audio/SoundEngine';

interface InventoryModalProps {
  items: InventoryItem[];
  spareBatteries: number;
  batteryPercent: number;
  discoveredCluesCount: number;
  inputMode?: 'keyboard_mouse' | 'touch' | 'gamepad';
  onUseBattery: () => void;
  onInspectDocument: (item: InventoryItem) => void;
  onClose: () => void;
}

const BATTERY_ITEM_ID = '__spare_battery__';

export const InventoryModal: React.FC<InventoryModalProps> = ({
  items,
  spareBatteries,
  batteryPercent,
  discoveredCluesCount,
  inputMode = 'keyboard_mouse',
  onUseBattery,
  onInspectDocument,
  onClose,
}) => {
  const isTouch = inputMode === 'touch';
  const displayItems: (InventoryItem & { count?: number })[] = [
    ...items,
    ...(spareBatteries > 0
      ? [
          {
            id: BATTERY_ITEM_ID,
            name: 'Replacement Battery',
            category: 'battery' as const,
            iconType: 'battery' as const,
            description:
              'Heavy-duty dry cell battery compatible with your field flashlight. Restores charge to 100%.',
            count: spareBatteries,
          },
        ]
      : []),
  ];

  const [selectedId, setSelectedId] = useState<string>(displayItems[0]?.id ?? '');
  const selected = displayItems.find((i) => i.id === selectedId) ?? displayItems[0] ?? null;

  const totalSlots = Math.max(15, Math.ceil(displayItems.length / 3) * 3);
  const emptySlotCount = Math.max(0, totalSlots - displayItems.length);

  const renderIcon = (type: InventoryItem['iconType'], size = 'h-6 w-6') => {
    switch (type) {
      case 'key':
        return <Key className={`${size} text-[#d4ad63]`} />;
      case 'battery':
        return <BatteryCharging className={`${size} text-[#66c28e]`} />;
      case 'photo':
        return <Camera className={`${size} text-[#9eb5cc]`} />;
      case 'dossier':
        return <FolderLock className={`${size} text-[#d97777]`} />;
      case 'audio':
        return <Volume2 className={`${size} text-[#7cc4d9]`} />;
      default:
        return <FileText className={`${size} text-[#cbbca1]`} />;
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-2 sm:p-4"
      style={{ backgroundColor: 'rgba(5, 7, 10, 0.88)' }}
    >
      <div className="flex h-[92vh] max-h-[580px] w-full max-w-4xl flex-col border border-[#3a332a] bg-[#110f0d] text-[#e6dfd3] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2b2620] px-4 py-3 sm:px-6 sm:py-4">
          <div>
            <h2 className="font-['Cinzel'] text-lg font-semibold tracking-wide text-[#f0e6d2] sm:text-xl">
              Investigator’s Satchel
            </h2>
            <p className="mt-0.5 text-xs text-[#9c9180]">
              {items.filter((i) => i.isEvidence).length}/7 Core Evidence · {discoveredCluesCount} Clues & Documents{!isTouch ? ' · Press [I] or [Esc] to Close' : ''}
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden items-center gap-2 text-xs text-[#b7ada0] sm:flex">
              <BatteryCharging className="h-4 w-4 text-[#66c28e]" />
              <span className="font-['JetBrains_Mono'] tabular-nums">
                Charge: {Math.round(batteryPercent)}%
              </span>
            </div>
            <button
              onClick={onClose}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center border border-[#383129] bg-[#1b1815] text-[#c7bdb0] hover:bg-[#2a241f] hover:text-white"
              aria-label="Close inventory"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Content Split: Grid + Inspector */}
        <div className="grid flex-1 grid-cols-1 overflow-hidden md:grid-cols-12">
          {/* Grid-Based Inventory Slots */}
          <div className="touch-scroll overflow-y-auto border-b border-[#2b2620] p-4 md:col-span-6 md:border-b-0 md:border-r md:p-5">
            <div className="grid grid-cols-3 gap-2.5">
              {displayItems.map((item) => {
                const active = selected?.id === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className={`relative flex h-24 flex-col items-center justify-center border p-2 text-center transition-colors ${
                      active
                        ? 'border-[#b38f54] bg-[#241d15]'
                        : 'border-[#29231d] bg-[#161310] hover:border-[#4d4234]'
                    }`}
                  >
                    {item.isEvidence && (
                      <span
                        className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#c94747]"
                        title="Core Evidence"
                      />
                    )}
                    {typeof item.count === 'number' && (
                      <span className="absolute right-1.5 top-1 font-['JetBrains_Mono'] text-[11px] font-bold text-[#7ad19f]">
                        x{item.count}
                      </span>
                    )}
                    <div className="mb-1.5 flex h-10 w-10 items-center justify-center border border-[#332c24] bg-[#100d0a]">
                      {renderIcon(item.iconType, 'h-5 w-5')}
                    </div>
                    <span className="line-clamp-2 text-[11px] font-medium leading-tight text-[#e8decb]">
                      {item.name}
                    </span>
                  </button>
                );
              })}

              {Array.from({ length: emptySlotCount }).map((_, idx) => (
                <div
                  key={`empty_${idx}`}
                  className="flex h-24 items-center justify-center border border-[#1f1b16] bg-[#0d0b09]"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#241f1a]" />
                </div>
              ))}
            </div>
          </div>

          {/* Item Inspector */}
          <div className="touch-scroll flex flex-col justify-between overflow-y-auto p-4 md:col-span-6 md:p-6">
            {selected ? (
              <div>
                <div className="flex items-center gap-3.5 border-b border-[#29231d] pb-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center border border-[#42382c] bg-[#1a1612]">
                    {renderIcon(selected.iconType, 'h-6 w-6')}
                  </div>
                  <div>
                    <h3 className="font-['Cinzel'] text-lg font-semibold text-[#f2e8d5]">
                      {selected.name}
                    </h3>
                    <div className="mt-0.5 text-xs text-[#948979]">
                      {selected.isEvidence
                        ? 'Evidence Record · Required for True Ending'
                        : `Category: ${selected.category}`}
                    </div>
                  </div>
                </div>
                <p className="mt-4 text-sm leading-relaxed text-[#cfc6b8]">
                  {selected.description}
                </p>
                {selected.detailText && (
                  <div className="mt-4 whitespace-pre-line border border-[#302921] bg-[#171410] p-4 font-serif text-sm leading-relaxed text-[#dfd5c3]">
                    {selected.detailText}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-sm text-[#8a8072]">No items collected yet.</div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-[#29231d] pt-4">
              {selected?.id === BATTERY_ITEM_ID && batteryPercent < 95 && (
                <button
                  onClick={onUseBattery}
                  className="inline-flex min-h-[42px] items-center gap-2 border border-[#385e46] bg-[#162b1d] px-4 py-2 text-xs font-medium text-[#a3e6bc] hover:bg-[#1e3d28]"
                >
                  <BatteryCharging className="h-3.5 w-3.5" /> {isTouch ? 'Reload Flashlight' : 'Reload Flashlight [R]'}
                </button>
              )}
              {selected?.detailText && (
                <button
                  onClick={() => {
                    soundEngine.playPageTurn();
                    onInspectDocument(selected);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-2 border border-[#6e593b] bg-[#362919] px-4 py-2 text-xs font-medium text-[#f2e7d5] hover:bg-[#4a3822]"
                >
                  <Eye className="h-3.5 w-3.5" /> Inspect Full Document
                </button>
              )}
              <button
                onClick={onClose}
                className="min-h-[42px] border border-[#383129] bg-[#1b1815] px-5 py-2 text-xs font-medium text-[#dfd6c7] hover:bg-[#2a241f]"
              >
                {isTouch ? 'Resume' : 'Resume [Esc]'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
