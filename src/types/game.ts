export type Difficulty = 'easy' | 'normal' | 'hard';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type PlatformType = 'web' | 'android' | 'windows';
export type InputMode = 'keyboard_mouse' | 'touch' | 'gamepad';
export type ControlScheme = 'auto' | 'desktop' | 'touch';

export interface DesktopBridge {
  isElectron: boolean;
  platform: string;
  toggleFullscreen: () => Promise<boolean>;
  setFullscreen: (fullscreen: boolean) => Promise<boolean>;
  isFullscreen: () => Promise<boolean>;
  quitApp: () => void;
  readStorageSync: (key: string) => string | null;
  writeStorage: (key: string, value: string) => Promise<boolean>;
  removeStorage: (key: string) => Promise<boolean>;
}

declare global {
  interface Window {
    desktopBridge?: DesktopBridge;
  }
}

export type GameScreen =
  | 'menu'
  | 'intro'
  | 'playing'
  | 'paused'
  | 'ending';

export type EndingType = 'escape' | 'true_ending' | 'bad_ending';

export type GhostState =
  | 'IDLE'
  | 'PATROL'
  | 'INVESTIGATE'
  | 'DETECT'
  | 'CHASE'
  | 'SEARCH';

export type PuzzleId =
  | 'library_drawer'
  | 'family_clocks'
  | 'painting_order'
  | 'electrical_switches'
  | 'final_symbols';

export type ItemCategory = 'key' | 'battery' | 'letter' | 'photograph' | 'evidence' | 'clue';

export interface InventoryItem {
  id: string;
  name: string;
  category: ItemCategory;
  description: string;
  detailText?: string;
  storyDiscovery?: string;
  iconType: 'key' | 'battery' | 'letter' | 'photo' | 'dossier' | 'symbol' | 'audio';
  isEvidence?: boolean;
  collectedAt?: number;
}

export interface GameSettings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  mouseSensitivity: number;
  touchSensitivity: number;
  graphicsQuality: GraphicsQuality;
  brightness: number;
  difficulty: Difficulty;
  controlScheme: ControlScheme;
  fullscreen: boolean;
}

export interface MissionObjective {
  id: number;
  title: string;
  description: string;
  completed: boolean;
}

export interface GameProgressState {
  currentMissionIndex: number;
  missions: MissionObjective[];
  health: number;
  maxHealth: number;
  battery: number;
  spareBatteries: number;
  flashlightOn: boolean;
  isCrouching: boolean;
  isHiding: boolean;
  currentArea: string;
  inventory: InventoryItem[];
  solvedPuzzles: PuzzleId[];
  unlockedDoors: string[];
  collectedWorldIds: string[];
  discoveredClues: string[];
  completedInteractions: string[];
  ghostState: GhostState;
  ghostDistance: number;
  evidenceCount: number;
  totalEvidence: number;
  elapsedSeconds: number;
  difficulty: Difficulty;
}

export interface InteractableTarget {
  id: string;
  type:
    | 'door'
    | 'item'
    | 'document'
    | 'puzzle'
    | 'hide'
    | 'exit'
    | 'chest'
    | 'light_switch'
    | 'cabinet';
  prompt: string;
  subPrompt?: string;
  locked?: boolean;
  requiredKeyId?: string;
  puzzleId?: PuzzleId;
  itemId?: string;
  documentId?: string;
  isOpen?: boolean;
  area?: string;
}

export interface SaveGameData {
  version: number;
  savedAt: number;
  playerPos: { x: number; y: number; z: number };
  playerYaw: number;
  playerPitch: number;
  progress: GameProgressState;
  mainDoorLocked: boolean;
  powerRestored: boolean;
  atticUnlocked: boolean;
  labUnlocked: boolean;
  escapeUnlocked: boolean;
}
