import React from 'react';
import { X, Maximize, Minimize } from 'lucide-react';
import {
  ControlScheme,
  Difficulty,
  GameSettings,
  GraphicsQuality,
  InputMode,
  PlatformType,
} from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  platform: PlatformType;
  inputMode: InputMode;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onChange: (next: GameSettings) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  platform,
  inputMode,
  isFullscreen,
  onToggleFullscreen,
  onChange,
  onClose,
}) => {
  const update = <K extends keyof GameSettings>(key: K, val: GameSettings[K]) => {
    onChange({ ...settings, [key]: val });
  };

  const showTouchSlider = inputMode === 'touch' || platform === 'android';
  const showDesktopDisplay = platform !== 'android';

  const sliders = [
    { label: 'Master Volume', key: 'masterVolume' as const, min: 0, max: 1, step: 0.05 },
    { label: 'Music & Ambience', key: 'musicVolume' as const, min: 0, max: 1, step: 0.05 },
    { label: 'Sound Effects', key: 'sfxVolume' as const, min: 0, max: 1, step: 0.05 },
    showTouchSlider
      ? { label: 'Touch Look Sensitivity', key: 'touchSensitivity' as const, min: 0.4, max: 2.4, step: 0.1 }
      : { label: 'Mouse Sensitivity', key: 'mouseSensitivity' as const, min: 0.3, max: 2.2, step: 0.1 },
    { label: 'Brightness', key: 'brightness' as const, min: 0.75, max: 1.75, step: 0.05 },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(5, 7, 10, 0.9)' }}
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col border border-[#3a332a] bg-[#110f0d] text-[#e6dfd3] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#2b2620] px-6 py-4">
          <h2 className="font-['Cinzel'] text-xl font-semibold tracking-wide text-[#f0e6d2]">
            Settings
          </h2>
          <button
            onClick={onClose}
            className="flex min-h-[40px] min-w-[40px] items-center justify-center border border-[#383129] bg-[#1b1815] text-[#c7bdb0] hover:bg-[#2a241f]"
            aria-label="Close settings"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="touch-scroll space-y-5 overflow-y-auto p-6 text-sm">
          {/* Audio, Look Sensitivity & Brightness */}
          {sliders.map((item) => (
            <div key={item.key} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#bdb3a3]">
                <span>{item.label}</span>
                <span className="font-['JetBrains_Mono'] tabular-nums text-[#efe5d5]">
                  {item.key === 'mouseSensitivity' ||
                  item.key === 'touchSensitivity' ||
                  item.key === 'brightness'
                    ? `${settings[item.key].toFixed(2)}x`
                    : `${Math.round(settings[item.key] * 100)}%`}
                </span>
              </div>
              <input
                type="range"
                min={item.min}
                max={item.max}
                step={item.step}
                value={settings[item.key]}
                onChange={(e) => update(item.key, parseFloat(e.target.value))}
                className="h-6 w-full accent-[#b89154]"
              />
            </div>
          ))}

          {/* Window / Fullscreen Mode (Desktop & Windows) */}
          {showDesktopDisplay && (
            <div className="space-y-2 pt-1">
              <div className="text-xs text-[#bdb3a3]">Display Mode</div>
              <button
                onClick={() => {
                  onToggleFullscreen();
                  update('fullscreen', !isFullscreen);
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#3a332a] bg-[#171411] px-4 py-2 text-xs font-medium text-[#efe5d5] hover:border-[#b89154]"
              >
                {isFullscreen ? (
                  <>
                    <Minimize className="h-4 w-4 text-[#d4ad63]" />
                    <span>Switch to Windowed Mode [F11]</span>
                  </>
                ) : (
                  <>
                    <Maximize className="h-4 w-4 text-[#d4ad63]" />
                    <span>Switch to Fullscreen Mode [F11]</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Control Interface */}
          <div className="space-y-2 pt-1">
            <div className="text-xs text-[#bdb3a3]">Controls Interface</div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'auto' as ControlScheme, label: 'Auto-Detect' },
                  { id: 'desktop' as ControlScheme, label: 'Keyboard/Mouse' },
                  { id: 'touch' as ControlScheme, label: 'Touchscreen' },
                ]
              ).map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => update('controlScheme', opt.id)}
                  className={`min-h-[42px] border px-2 py-2 text-xs font-medium transition-colors ${
                    settings.controlScheme === opt.id
                      ? 'border-[#b89154] bg-[#2e2316] text-[#f5ebd8]'
                      : 'border-[#332c24] bg-[#171411] text-[#9e9484] hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Graphics Quality */}
          <div className="space-y-2 pt-1">
            <div className="text-xs text-[#bdb3a3]">
              Graphics Quality {platform === 'android' ? '(Android Performance Tier)' : ''}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  onClick={() => update('graphicsQuality', q)}
                  className={`min-h-[42px] border py-2 text-xs font-medium capitalize transition-colors ${
                    settings.graphicsQuality === q
                      ? 'border-[#b89154] bg-[#2e2316] text-[#f5ebd8]'
                      : 'border-[#332c24] bg-[#171411] text-[#9e9484] hover:text-white'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Difficulty */}
          <div className="space-y-2 pt-1">
            <div className="text-xs text-[#bdb3a3]">Difficulty Mode</div>
            <div className="grid grid-cols-3 gap-2">
              {(['easy', 'normal', 'hard'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  onClick={() => update('difficulty', d)}
                  className={`min-h-[42px] border py-2 text-xs font-medium capitalize transition-colors ${
                    settings.difficulty === d
                      ? 'border-[#b89154] bg-[#2e2316] text-[#f5ebd8]'
                      : 'border-[#332c24] bg-[#171411] text-[#9e9484] hover:text-white'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-[#2b2620] px-6 py-4">
          <button
            onClick={onClose}
            className="min-h-[44px] border border-[#755e3c] bg-[#45331d] px-6 py-2 text-xs font-medium text-[#f5ebd8] hover:bg-[#5c4326]"
          >
            Save & Close
          </button>
        </div>
      </div>
    </div>
  );
};
