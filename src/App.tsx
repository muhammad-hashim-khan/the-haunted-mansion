import { useCallback, useEffect, useRef, useState } from 'react';
import { GameEngine } from './engine/GameEngine';
import {
  clearSavedGame,
  DEFAULT_SETTINGS,
  INITIAL_MISSIONS,
  loadSavedGame,
  loadSettings,
  saveGameData,
  saveSettings,
  TOTAL_EVIDENCE_COUNT,
} from './data/gameData';
import {
  EndingType,
  GameProgressState,
  GameScreen,
  GameSettings,
  InputMode,
  InteractableTarget,
  InventoryItem,
  PuzzleId,
  SaveGameData,
} from './types/game';
import { soundEngine } from './audio/SoundEngine';
import { platformManager } from './platform/PlatformManager';
import { inputManager } from './platform/InputManager';
import { hydratePlatformStorage } from './platform/SaveStorage';
import { MainMenu } from './components/MainMenu';
import { SettingsModal } from './components/SettingsModal';
import { CreditsModal, HowToPlayModal } from './components/InfoModals';
import { IntroCinematic } from './components/IntroCinematic';
import { GameHUD } from './components/GameHUD';
import { PauseMenu } from './components/PauseMenu';
import { InventoryModal } from './components/InventoryModal';
import { JournalModal } from './components/JournalModal';
import { DocumentModal } from './components/DocumentModal';
import { PuzzleModal } from './components/PuzzleModal';
import { EndingScreen } from './components/EndingScreen';

const INITIAL_PROGRESS: GameProgressState = {
  currentMissionIndex: 0,
  missions: INITIAL_MISSIONS,
  health: 100,
  maxHealth: 100,
  battery: 100,
  spareBatteries: 1,
  flashlightOn: true,
  isCrouching: false,
  isHiding: false,
  currentArea: 'Mansion Grounds',
  inventory: [],
  solvedPuzzles: [],
  unlockedDoors: [],
  collectedWorldIds: [],
  discoveredClues: ['letter_intro'],
  completedInteractions: [],
  ghostState: 'IDLE',
  ghostDistance: 99,
  evidenceCount: 0,
  totalEvidence: TOTAL_EVIDENCE_COUNT,
  elapsedSeconds: 0,
  difficulty: 'normal',
};

export default function App() {
  const canvasContainerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const platform = platformManager.getPlatform();
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [savedGame, setSavedGame] = useState<SaveGameData | null>(() => loadSavedGame());
  const [inputMode, setInputMode] = useState<InputMode>(() => inputManager.getActiveInputMode());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [screen, setScreen] = useState<GameScreen>('menu');
  const [progress, setProgress] = useState<GameProgressState>(INITIAL_PROGRESS);
  const [interactTarget, setInteractTarget] = useState<InteractableTarget | null>(null);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [damageFlash, setDamageFlash] = useState(false);
  const [distortionPulse, setDistortionPulse] = useState(false);
  const [introPhase, setIntroPhase] = useState(0);
  const [endingType, setEndingType] = useState<EndingType | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Sub-modals
  const [showSettings, setShowSettings] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const [showCredits, setShowCredits] = useState(false);
  const [showInventory, setShowInventory] = useState(false);
  const [showJournal, setShowJournal] = useState(false);
  const [activeDocument, setActiveDocument] = useState<InventoryItem | null>(null);
  const [activePuzzle, setActivePuzzle] = useState<PuzzleId | null>(null);
  const [saveConfirmed, setSaveConfirmed] = useState(false);
  const [showTutorialHint, setShowTutorialHint] = useState(false);
  const [exitedSession, setExitedSession] = useState(false);

  const [notifications, setNotifications] = useState<
    { id: number; text: string; tone: string }[]
  >([]);
  const notifCounter = useRef(0);

  const pushNotification = useCallback((text: string, tone = 'info') => {
    const id = ++notifCounter.current;
    setNotifications((prev) => [...prev.slice(-3), { id, text, tone }]);
    window.setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, 4500);
  }, []);

  // Initialize Three.js Engine once
  useEffect(() => {
    const container = canvasContainerRef.current;
    if (!container) return;

    const engine = new GameEngine(container, loadSettings(), {
      onProgressUpdate: (next) => setProgress(next),
      onInteractTargetChange: (t) => setInteractTarget(t),
      onNotification: pushNotification,
      onOpenDocument: (item) => setActiveDocument(item),
      onOpenPuzzle: (pid) => setActivePuzzle(pid),
      onTriggerEnding: (end) => {
        setEndingType(end);
        setScreen('ending');
      },
      onPointerLockChange: (locked) => setPointerLocked(locked),
      onDamageFlash: () => {
        setDamageFlash(true);
        window.setTimeout(() => setDamageFlash(false), 320);
      },
      onDistortionPulse: () => {
        setDistortionPulse(true);
        window.setTimeout(() => setDistortionPulse(false), 440);
      },
      onIntroPhaseChange: (phase) => setIntroPhase(phase),
      onScreenChange: (nextScreen) => {
        setScreen(nextScreen);
        if (nextScreen === 'playing') {
          setShowTutorialHint(true);
        }
      },
      onWebGLError: (msg) => setWebglError(msg),
      onCheckpointSave: (save) => {
        saveGameData(save);
        setSavedGame(save);
      },
    });

    engineRef.current = engine;
    setIsLoading(false);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [pushNotification]);

  const handleToggleFullscreen = useCallback(async () => {
    const nextFs = await platformManager.toggleFullscreen();
    setIsFullscreen(nextFs);
    setSettings((prev) => {
      const updated = { ...prev, fullscreen: nextFs };
      saveSettings(updated);
      return updated;
    });
  }, []);

  // Hydrate persistent platform storage (Android Preferences) & track InputManager / Fullscreen state
  useEffect(() => {
    let active = true;
    inputManager.bindGlobalListeners();
    inputManager.setControlScheme(loadSettings().controlScheme);

    const unsubMode = inputManager.subscribeMode((mode) => {
      if (active) setInputMode(mode);
    });

    void hydratePlatformStorage().then((updated) => {
      if (!active || !updated) return;
      const nextSettings = loadSettings();
      const nextSave = loadSavedGame();
      setSettings(nextSettings);
      setSavedGame(nextSave);
      inputManager.setControlScheme(nextSettings.controlScheme);
      engineRef.current?.applySettings(nextSettings);
    });

    void platformManager.isFullscreen().then((fs) => {
      if (active) setIsFullscreen(fs);
    });

    if (platform === 'windows' && loadSettings().fullscreen) {
      void platformManager.setFullscreen(true).then((fs) => {
        if (active) setIsFullscreen(fs);
      });
    }

    const syncFs = () => {
      void platformManager.isFullscreen().then((fs) => {
        if (active) setIsFullscreen(fs);
      });
    };
    document.addEventListener('fullscreenchange', syncFs);
    window.addEventListener('resize', syncFs);

    return () => {
      active = false;
      unsubMode();
      document.removeEventListener('fullscreenchange', syncFs);
      window.removeEventListener('resize', syncFs);
    };
  }, [platform]);

  const hasOpenModal =
    showSettings ||
    showHowToPlay ||
    showCredits ||
    showInventory ||
    showJournal ||
    !!activeDocument ||
    !!activePuzzle ||
    showTutorialHint;

  const nativeHandlersRef = useRef<{
    onAppPause: () => void;
    onAppResume: () => void;
    onHardwareBack: () => boolean;
  }>({
    onAppPause: () => {},
    onAppResume: () => {},
    onHardwareBack: () => false,
  });

  nativeHandlersRef.current = {
    onAppPause: () => {
      engineRef.current?.setAppPaused(true);
      if (screen === 'playing' && !hasOpenModal && engineRef.current) {
        const data = engineRef.current.exportSaveData();
        saveGameData(data);
        setSavedGame(data);
        engineRef.current.exitPointerLock();
        engineRef.current.setScreen('paused');
        setScreen('paused');
      }
    },
    onAppResume: () => {
      engineRef.current?.setAppPaused(false);
    },
    onHardwareBack: () => {
      if (activeDocument) {
        setActiveDocument(null);
        return true;
      }
      if (activePuzzle) {
        setActivePuzzle(null);
        return true;
      }
      if (showJournal) {
        setShowJournal(false);
        return true;
      }
      if (showInventory) {
        setShowInventory(false);
        return true;
      }
      if (showSettings) {
        setShowSettings(false);
        return true;
      }
      if (showHowToPlay) {
        setShowHowToPlay(false);
        return true;
      }
      if (showCredits) {
        setShowCredits(false);
        return true;
      }
      if (showTutorialHint) {
        setShowTutorialHint(false);
        return true;
      }
      if (screen === 'playing') {
        engineRef.current?.exitPointerLock();
        engineRef.current?.setScreen('paused');
        setScreen('paused');
        return true;
      }
      if (screen === 'paused') {
        engineRef.current?.setScreen('playing');
        setScreen('playing');
        return true;
      }
      return false;
    },
  };

  useEffect(() => {
    void platformManager.initNativeUI({
      onAppPause: () => nativeHandlersRef.current.onAppPause(),
      onAppResume: () => nativeHandlersRef.current.onAppResume(),
      onHardwareBack: () => nativeHandlersRef.current.onHardwareBack(),
    });
    return () => {
      platformManager.dispose();
    };
  }, []);

  // Gamepad / Touch action listeners for Inventory, Journal, Pause
  useEffect(() => {
    return inputManager.subscribeActions((action) => {
      if (action === 'inventory' && screen === 'playing' && !activePuzzle && !activeDocument && !showTutorialHint && !showJournal) {
        setShowInventory((prev) => {
          const next = !prev;
          if (next) {
            engineRef.current?.exitPointerLock();
            soundEngine.playInventoryOpen();
          } else {
            engineRef.current?.requestPointerLock();
          }
          return next;
        });
      } else if (action === 'journal' && screen === 'playing' && !activePuzzle && !activeDocument && !showTutorialHint && !showInventory) {
        setShowJournal((prev) => {
          const next = !prev;
          if (next) {
            engineRef.current?.exitPointerLock();
            soundEngine.playPageTurn();
          } else {
            engineRef.current?.requestPointerLock();
          }
          return next;
        });
      } else if (action === 'pause') {
        if (!nativeHandlersRef.current.onHardwareBack()) {
          // ignore on main menu
        }
      }
    });
  }, [screen, activePuzzle, activeDocument, showTutorialHint, showInventory, showJournal]);

  // Global keyboard shortcuts for Inventory [I], Journal [J], Fullscreen [F11], and Pause [Esc]
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'F11') {
        e.preventDefault();
        void handleToggleFullscreen();
        return;
      }
      if (e.code === 'KeyI' && screen === 'playing' && !activePuzzle && !activeDocument && !showTutorialHint && !showJournal) {
        setShowInventory((prev) => {
          const next = !prev;
          if (next) {
            engineRef.current?.exitPointerLock();
            soundEngine.playInventoryOpen();
          } else {
            engineRef.current?.requestPointerLock();
          }
          return next;
        });
      } else if (e.code === 'KeyJ' && screen === 'playing' && !activePuzzle && !activeDocument && !showTutorialHint && !showInventory) {
        setShowJournal((prev) => {
          const next = !prev;
          if (next) {
            engineRef.current?.exitPointerLock();
            soundEngine.playPageTurn();
          } else {
            engineRef.current?.requestPointerLock();
          }
          return next;
        });
      } else if (e.code === 'Escape') {
        if (activeDocument) {
          setActiveDocument(null);
          return;
        }
        if (activePuzzle) {
          setActivePuzzle(null);
          return;
        }
        if (showJournal) {
          setShowJournal(false);
          return;
        }
        if (showInventory) {
          setShowInventory(false);
          return;
        }
        if (showSettings) {
          setShowSettings(false);
          return;
        }
        if (showHowToPlay) {
          setShowHowToPlay(false);
          return;
        }
        if (showCredits) {
          setShowCredits(false);
          return;
        }
        if (screen === 'playing') {
          engineRef.current?.exitPointerLock();
          engineRef.current?.setScreen('paused');
          setScreen('paused');
        } else if (screen === 'paused') {
          engineRef.current?.setScreen('playing');
          setScreen('playing');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    screen,
    activeDocument,
    activePuzzle,
    showInventory,
    showJournal,
    showSettings,
    showHowToPlay,
    showCredits,
    showTutorialHint,
    handleToggleFullscreen,
  ]);

  const handleSettingsChange = (next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    engineRef.current?.applySettings(next);
  };

  const handleNewGame = () => {
    clearSavedGame();
    setSavedGame(null);
    setSaveConfirmed(false);
    setInteractTarget(null);
    soundEngine.init();
    soundEngine.applySettings(settings);
    soundEngine.startAmbience();
    setEndingType(null);
    setShowInventory(false);
    setShowJournal(false);
    setActiveDocument(null);
    setActivePuzzle(null);
    setExitedSession(false);
    engineRef.current?.startNewGame(false);
    setScreen('intro');
  };

  const handleContinue = () => {
    if (!savedGame) return;
    setSaveConfirmed(false);
    soundEngine.init();
    soundEngine.applySettings(settings);
    soundEngine.startAmbience();
    setEndingType(null);
    engineRef.current?.loadFromSave(savedGame);
    engineRef.current?.setScreen('playing');
    setScreen('playing');
    pushNotification('Loaded saved investigation.', 'info');
  };

  const handleSkipIntro = () => {
    soundEngine.init();
    soundEngine.applySettings(settings);
    soundEngine.startAmbience();
    engineRef.current?.startNewGame(true);
    setScreen('playing');
    setShowTutorialHint(true);
  };

  const handleResume = () => {
    setSaveConfirmed(false);
    engineRef.current?.setScreen('playing');
    setScreen('playing');
    engineRef.current?.requestPointerLock();
  };

  const handleSave = () => {
    if (!engineRef.current) return;
    const data = engineRef.current.exportSaveData();
    saveGameData(data);
    setSavedGame(data);
    setSaveConfirmed(true);
    pushNotification('Game progress saved locally.', 'info');
  };

  const handleMainMenu = () => {
    engineRef.current?.exitPointerLock();
    engineRef.current?.setScreen('menu');
    setSaveConfirmed(false);
    setInteractTarget(null);
    setEndingType(null);
    setShowInventory(false);
    setShowJournal(false);
    setActiveDocument(null);
    setActivePuzzle(null);
    setExitedSession(false);
    setScreen('menu');
  };

  useEffect(() => {
    engineRef.current?.setModalPaused(hasOpenModal);
  }, [hasOpenModal]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#05070a]">
      {/* Dedicated WebGL Canvas Container */}
      <div
        ref={canvasContainerRef}
        onClick={() => {
          if (screen === 'playing' && !hasOpenModal) {
            soundEngine.init();
            engineRef.current?.requestPointerLock();
          }
        }}
        className="fixed inset-0"
      />

      {/* Loading Backdrop */}
      {isLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06070a] text-sm tracking-widest text-[#cfc6b8]">
          LOADING BLACKWOOD ESTATE...
        </div>
      )}

      {/* WebGL Error State */}
      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#08090c] p-6">
          <div className="max-w-md border border-[#5c2626] bg-[#140c0c] p-6 text-center text-sm text-[#e6d5d5]">
            <h2 className="font-['Cinzel'] text-lg font-bold text-[#f0bcbc]">
              Graphics Initialization Error
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#cbb6b6]">{webglError}</p>
          </div>
        </div>
      )}

      {/* Main Menu */}
      {screen === 'menu' && !exitedSession && (
        <MainMenu
          savedGame={savedGame}
          inputMode={inputMode}
          onNewGame={handleNewGame}
          onContinue={handleContinue}
          onOpenSettings={() => setShowSettings(true)}
          onOpenHowToPlay={() => setShowHowToPlay(true)}
          onOpenCredits={() => setShowCredits(true)}
          onExit={() => {
            if (!platformManager.exitApplication()) {
              setExitedSession(true);
            }
          }}
        />
      )}

      {/* Session Ended Screen (Browser-safe Exit target) */}
      {exitedSession && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-6"
          style={{ backgroundColor: 'rgba(5, 7, 10, 0.94)' }}
        >
          <div className="max-w-md border border-[#3a332a] bg-[#110f0d] p-8 text-center text-[#e6dfd3] shadow-2xl">
            <h2 className="font-['Cinzel'] text-2xl font-bold tracking-wide text-[#f0e6d2]">
              SESSION CLOSED
            </h2>
            <p className="mt-3 text-xs leading-relaxed text-[#a89e8f]">
              Thank you for investigating Blackwood Estate. Your settings and saved checkpoints remain stored safely in your browser.
            </p>
            <button
              onClick={() => setExitedSession(false)}
              className="mt-6 border border-[#755e3c] bg-[#362818] px-6 py-2.5 text-xs font-semibold tracking-wider text-[#f5ebd8] hover:bg-[#4a3721]"
            >
              Return to Main Menu
            </button>
          </div>
        </div>
      )}

      {/* Intro Cinematic */}
      {screen === 'intro' && (
        <IntroCinematic phase={introPhase} onSkip={handleSkipIntro} />
      )}

      {/* Playing HUD */}
      {screen === 'playing' && (
        <GameHUD
          progress={progress}
          interactTarget={interactTarget}
          pointerLocked={pointerLocked}
          inputMode={inputMode}
          damageFlash={damageFlash}
          distortionPulse={distortionPulse}
          notifications={notifications}
          onRequestPointerLock={() => {
            soundEngine.init();
            engineRef.current?.requestPointerLock();
          }}
          onOpenInventory={() => {
            engineRef.current?.exitPointerLock();
            soundEngine.playInventoryOpen();
            setShowInventory(true);
          }}
          onOpenJournal={() => {
            engineRef.current?.exitPointerLock();
            soundEngine.playPageTurn();
            setShowJournal(true);
          }}
          onOpenPause={() => {
            engineRef.current?.exitPointerLock();
            engineRef.current?.setScreen('paused');
            setScreen('paused');
          }}
        />
      )}

      {/* Opening Control Tutorial Modal */}
      {screen === 'playing' && showTutorialHint && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4"
          style={{ backgroundColor: 'rgba(5, 7, 10, 0.85)' }}
        >
          <div className="touch-scroll max-h-[92vh] w-full max-w-lg overflow-y-auto border border-[#4a3e2e] bg-[#12100e] p-6 text-[#e8e1d5] shadow-2xl sm:p-7">
            <div className="text-xs font-medium tracking-widest text-[#c49f64]">
              FIELD BRIEFING
            </div>
            <h2 className="mt-1 font-['Cinzel'] text-2xl font-bold text-[#f2e8d5]">
              Welcome to Blackwood Manor
            </h2>
            <p className="mt-3 text-xs leading-relaxed text-[#c2b8a8]">
              {inputMode === 'touch'
                ? 'Approach the front steps and tap Interact on the entrance door to begin your investigation. Conserve your flashlight battery, inspect every document in your Journal, and hide inside wardrobes if you hear footsteps approaching.'
                : 'Approach the front steps and press [E] on the entrance door to begin your investigation. Conserve your flashlight battery, inspect every document in your [J] Journal, and hide inside wardrobes if you hear footsteps approaching.'}
            </p>
            {inputMode === 'touch' ? (
              <div className="mt-4 grid grid-cols-1 gap-2 border-y border-[#2b2620] py-3 text-xs text-[#cfc6b8] sm:grid-cols-2">
                <div><strong className="font-['JetBrains_Mono'] text-[#d4ad63]">Left Stick</strong> · Move</div>
                <div><strong className="font-['JetBrains_Mono'] text-[#d4ad63]">Right Drag</strong> · Look Around</div>
                <div><strong className="font-['JetBrains_Mono'] text-[#d4ad63]">Sprint / Crouch</strong> · Escape / Stealth</div>
                <div><strong className="font-['JetBrains_Mono'] text-[#d4ad63]">Use / Hide</strong> · Doors, Items & Closets</div>
                <div><strong className="font-['JetBrains_Mono'] text-[#d4ad63]">Light / Reload</strong> · Beam & Battery</div>
                <div><strong className="font-['JetBrains_Mono'] text-[#d4ad63]">Top Right</strong> · Satchel, Journal & Pause</div>
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-2 border-y border-[#2b2620] py-3 text-xs text-[#cfc6b8]">
                <div><strong className="font-['JetBrains_Mono'] text-[#d4ad63]">WASD</strong> · Move</div>
                <div><strong className="font-['JetBrains_Mono'] text-[#d4ad63]">Mouse</strong> · Look</div>
                <div><strong className="font-['JetBrains_Mono'] text-[#d4ad63]">Shift / Ctrl</strong> · Sprint / Crouch</div>
                <div><strong className="font-['JetBrains_Mono'] text-[#d4ad63]">E</strong> · Interact / Hide</div>
                <div><strong className="font-['JetBrains_Mono'] text-[#d4ad63]">F / R</strong> · Flashlight / Reload</div>
                <div><strong className="font-['JetBrains_Mono'] text-[#d4ad63]">I / J</strong> · Inventory / Journal</div>
              </div>
            )}
            <div className="mt-5 flex justify-end">
              <button
                onClick={() => {
                  soundEngine.init();
                  setShowTutorialHint(false);
                  engineRef.current?.requestPointerLock();
                }}
                className="min-h-[44px] border border-[#755e3c] bg-[#45331d] px-6 py-2.5 text-xs font-semibold tracking-wider text-[#f5ebd8] hover:bg-[#5c4326]"
              >
                Begin Investigation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pause Menu */}
      {screen === 'paused' && !showSettings && !showJournal && (
        <PauseMenu
          inputMode={inputMode}
          onResume={handleResume}
          onSave={handleSave}
          onOpenJournal={() => {
            soundEngine.playPageTurn();
            setShowJournal(true);
          }}
          onSettings={() => setShowSettings(true)}
          onRestart={handleNewGame}
          onMainMenu={handleMainMenu}
          saveConfirmed={saveConfirmed}
        />
      )}

      {/* Inventory Modal */}
      {showInventory && (
        <InventoryModal
          items={progress.inventory}
          spareBatteries={progress.spareBatteries}
          batteryPercent={progress.battery}
          discoveredCluesCount={progress.discoveredClues.length}
          inputMode={inputMode}
          onUseBattery={() => engineRef.current?.reloadBattery()}
          onInspectDocument={(item) => setActiveDocument(item)}
          onClose={() => {
            setShowInventory(false);
            engineRef.current?.requestPointerLock();
          }}
        />
      )}

      {/* Story Journal Modal */}
      {showJournal && (
        <JournalModal
          progress={progress}
          inputMode={inputMode}
          onInspectDocument={(item) => setActiveDocument(item)}
          onClose={() => {
            setShowJournal(false);
            if (screen === 'playing') {
              engineRef.current?.requestPointerLock();
            }
          }}
        />
      )}

      {/* Document Viewer */}
      {activeDocument && (
        <DocumentModal
          item={activeDocument}
          inputMode={inputMode}
          onClose={() => {
            setActiveDocument(null);
            if (!showInventory && !showJournal && screen === 'playing') {
              engineRef.current?.requestPointerLock();
            }
          }}
        />
      )}

      {/* Interactive Puzzle Modal */}
      {activePuzzle && (
        <PuzzleModal
          puzzleId={activePuzzle}
          difficulty={progress.difficulty}
          onSolve={(pid) => {
            setActivePuzzle(null);
            engineRef.current?.solvePuzzle(pid);
            engineRef.current?.requestPointerLock();
          }}
          onClose={() => {
            setActivePuzzle(null);
            engineRef.current?.requestPointerLock();
          }}
        />
      )}

      {/* Settings Modal */}
      {showSettings && (
        <SettingsModal
          settings={settings ?? DEFAULT_SETTINGS}
          platform={platform}
          inputMode={inputMode}
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => void handleToggleFullscreen()}
          onChange={handleSettingsChange}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* How To Play & Credits */}
      {showHowToPlay && <HowToPlayModal inputMode={inputMode} onClose={() => setShowHowToPlay(false)} />}
      {showCredits && <CreditsModal onClose={() => setShowCredits(false)} />}

      {/* 3 Endings Screen */}
      {screen === 'ending' && endingType && (
        <EndingScreen
          ending={endingType}
          evidenceCount={progress.evidenceCount}
          totalEvidence={progress.totalEvidence}
          solvedCount={progress.solvedPuzzles.length}
          elapsedSeconds={progress.elapsedSeconds}
          difficulty={progress.difficulty}
          onRestart={handleNewGame}
          onMainMenu={handleMainMenu}
        />
      )}
    </div>
  );
}
