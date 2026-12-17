import React from 'react';
import { X, FileText } from 'lucide-react';
import { InputMode, InventoryItem } from '../types/game';

interface DocumentModalProps {
  item: InventoryItem;
  inputMode?: InputMode;
  onClose: () => void;
}

export const DocumentModal: React.FC<DocumentModalProps> = ({
  item,
  inputMode = 'keyboard_mouse',
  onClose,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(5, 7, 10, 0.9)' }}
    >
      <div
        className="touch-scroll max-h-[92vh] w-full max-w-xl overflow-y-auto border-2 border-[#6b5a42] text-[#221b14] shadow-2xl"
        style={{
          background:
            'radial-gradient(circle at 50% 35%, #e8dcc4 0%, #d9cbb0 70%, #c6b595 100%)',
        }}
      >
        <div className="flex items-center justify-between border-b border-[#b3a184] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-[#5c4128]" />
            <div>
              <div className="font-['JetBrains_Mono'] text-[10px] font-semibold uppercase tracking-widest text-[#6e553b]">
                {item.isEvidence ? 'Core Investigation Evidence' : `Blackwood Estate · ${item.category}`}
              </div>
              <h2 className="font-['Cinzel'] text-lg font-bold tracking-wide text-[#1f1710]">
                {item.name}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center border border-[#9e8e74] bg-[#d1c2a7] text-[#2c2117] hover:bg-[#c2b194]"
            aria-label="Close document"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-7">
          <p className="border-b border-[#c2b296] pb-3 text-xs italic text-[#5c4f3e]">
            {item.description}
          </p>
          <div className="mt-4 whitespace-pre-line font-serif text-base leading-relaxed text-[#1e1711]">
            {item.detailText || item.description}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#b3a184] px-6 py-3.5">
          <span className="text-[11px] font-medium text-[#615241]">
            {inputMode === 'touch'
              ? 'Saved to Investigator’s Satchel'
              : 'Saved to Investigator’s Satchel · Press [Esc] to close'}
          </span>
          <button
            onClick={onClose}
            className="border border-[#614e36] bg-[#2e2318] px-5 py-2 text-xs font-medium text-[#f2e8d5] hover:bg-[#403021]"
          >
            Keep in Inventory
          </button>
        </div>
      </div>
    </div>
  );
};
