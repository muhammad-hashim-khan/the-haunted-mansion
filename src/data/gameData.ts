import {
  Difficulty,
  GameSettings,
  InventoryItem,
  MissionObjective,
  SaveGameData,
} from '../types/game';
import { readStorage, removeStorage, writeStorage } from '../platform/SaveStorage';

export const SETTINGS_STORAGE_KEY = 'haunted_mansion_settings_v1';
export const SAVE_STORAGE_KEY = 'haunted_mansion_save_v1';
export const CREDITS_STORAGE_KEY = 'haunted_mansion_credits_v1';

export interface StudentCredits {
  developerName: string;
  courseTitle: string;
  institution: string;
  customNotes: string;
}

export const DEFAULT_CREDITS: StudentCredits = {
  developerName: '',
  courseTitle: 'B.Sc. Computer Science — Year 1 Game Development Project',
  institution: '',
  customNotes: '',
};

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.8,
  musicVolume: 0.65,
  sfxVolume: 0.85,
  mouseSensitivity: 1.0,
  touchSensitivity: 1.05,
  graphicsQuality: 'medium',
  brightness: 1.15,
  difficulty: 'normal',
  controlScheme: 'auto',
  fullscreen: false,
};

export const INITIAL_MISSIONS: MissionObjective[] = [
  {
    id: 1,
    title: 'Enter the abandoned mansion',
    description: 'Approach the front steps and step inside Dr. Edward Blackwood’s estate.',
    completed: false,
  },
  {
    id: 2,
    title: 'Find the library key',
    description: 'Search the Living Room and Dining Room clues to unlock the Library.',
    completed: false,
  },
  {
    id: 3,
    title: 'Unlock the mysterious drawer',
    description: 'Unlock the East Wing Library and solve the 4-digit desk combination.',
    completed: false,
  },
  {
    id: 4,
    title: 'Discover the family secret',
    description: 'Arrange the First Floor Corridor paintings chronologically to reveal the Attic.',
    completed: false,
  },
  {
    id: 5,
    title: 'Investigate the first-floor bedrooms',
    description: 'Search the Master, Children’s, and Guest bedrooms for family records.',
    completed: false,
  },
  {
    id: 6,
    title: 'Restore basement electricity',
    description: 'Descend with the Rusty Key and activate the Basement breaker sequence.',
    completed: false,
  },
  {
    id: 7,
    title: 'Explore the underground laboratory',
    description: 'Enter the powered Secret Laboratory beneath the mansion.',
    completed: false,
  },
  {
    id: 8,
    title: 'Find the scientist’s research records',
    description: 'Recover Dr. Blackwood’s laboratory recording and final experiment notes.',
    completed: false,
  },
  {
    id: 9,
    title: 'Discover the final symbol sequence',
    description: 'Combine the Attic and Laboratory clues on the lockdown override console.',
    completed: false,
  },
  {
    id: 10,
    title: 'Escape the mansion',
    description: 'Sprint back upstairs to the unlocked Front Entrance Door and escape.',
    completed: false,
  },
];

export const TOTAL_EVIDENCE_COUNT = 7;

export const ITEM_CATALOG: Record<string, InventoryItem> = {
  letter_intro: {
    id: 'letter_intro',
    name: 'Mysterious Letter',
    category: 'letter',
    iconType: 'letter',
    description: 'The anonymous letter that drew you to Blackwood Manor.',
    storyDiscovery:
      'Twenty years ago, Dr. Edward Blackwood vanished inside his estate along with his entire family.',
    detailText:
      'Twenty years ago, Dr. Edward Blackwood sealed these iron gates the night his wife and daughter disappeared. Rumors speak of strange electrical hums beneath the floorboards.\n\n"THE TRUTH IS INSIDE THE HOUSE. BUT BE CAREFUL. YOU ARE NOT ALONE."',
  },
  letter_dining_clocks: {
    id: 'letter_dining_clocks',
    name: 'Steward’s Clock Note',
    category: 'clue',
    iconType: 'letter',
    description: 'A torn instruction note left on the Dining Room table.',
    detailText:
      'To whoever winds the Living Room parlor clocks:\n\nDr. Blackwood insists they stay frozen at the three hours of our tragedy:\n• Morning Clock (Left): 03:00 — when the lower coils first hummed.\n• Afternoon Clock (Center): 07:00 — when Eleanor went missing.\n• Evening Clock (Right): 11:00 — when the basement sealed.\n\nSet those three hours to release the fireplace latch.',
  },
  key_library: {
    id: 'key_library',
    name: 'Ornate Library Key',
    category: 'key',
    iconType: 'key',
    description: 'A tarnished brass key recovered from the Living Room secret compartment.',
    detailText: 'Stamped with an owl crest. Unlocks the East Wing Library door in the Ground Floor foyer.',
  },
  clue_library_books: {
    id: 'clue_library_books',
    name: 'Annotated Ledger',
    category: 'clue',
    iconType: 'letter',
    description: 'A leather-bound ledger tucked beside the Library bookshelves.',
    detailText:
      'Dr. Edward Blackwood scribbled the combination to his locked desk drawer in the margins:\n\n"The year consciousness transfer trials began: 1 - 9 - 8 - 4."\n\n(Note: On the Library portrait nearby, the digits 1984 are underlined in red ink.)',
  },
  key_basement: {
    id: 'key_basement',
    name: 'Rusty Key',
    category: 'key',
    iconType: 'key',
    description: 'A heavy rusted iron key recovered from the locked Library drawer.',
    detailText: 'Tagged "SUB-LEVEL B1". Unlocks the Basement stairwell door behind the Ground Floor staircase.',
  },
  clue_painting_dates: {
    id: 'clue_painting_dates',
    name: 'Family Portrait Dates',
    category: 'clue',
    iconType: 'photo',
    description: 'Archival ledger card tucked inside the Master Bedroom.',
    detailText:
      'Chronological Gallery Record for the First Floor Corridor:\n1st: "The Founding Estate" (1972)\n2nd: "Edward & Eleanor" (1978)\n3rd: "Little Clara’s Portrait" (1982)\n4th: "The Final Autumn" (1986)\n\nArrange the four corridor paintings from earliest to latest to open the hidden Attic passage.',
  },
  key_attic_chest: {
    id: 'key_attic_chest',
    name: 'Silver Chest Key',
    category: 'key',
    iconType: 'key',
    description: 'A small silver key hidden inside the Guest Bedroom trunk.',
    detailText: 'Unlocks the heirloom chest inside the Attic.',
  },
  clue_electrical_panel: {
    id: 'clue_electrical_panel',
    name: 'Breaker Sequence Tag',
    category: 'clue',
    iconType: 'letter',
    description: 'A laminated safety tag hanging near the Basement stairs.',
    detailText:
      'LAB POWER RESTORATION PROTOCOL:\nTo avoid overloading the containment coils, engage the 4 breakers in ascending voltage order:\nSwitch 2 (Aux) -> Switch 4 (Coolant) -> Switch 1 (Main) -> Switch 3 (Lab Lock).\n\nSequence: 2 - 4 - 1 - 3',
  },
  clue_october_17: {
    id: 'clue_october_17',
    name: 'October 17 Lab Memo',
    category: 'letter',
    iconType: 'letter',
    description: 'A hastily scrawled warning pinned inside the Basement Experiment Room.',
    storyDiscovery:
      'By October 17, the containment field destabilized and disembodied voices echoed from the lower lab.',
    detailText:
      'October 17.\n\nThe experiment has become unstable. I hear voices coming from the lower laboratory. Something is wrong with the subjects. I must destroy the records before anyone discovers what happened.',
  },
  clue_child_lullaby: {
    id: 'clue_child_lullaby',
    name: 'Clara’s Bedside Note',
    category: 'letter',
    iconType: 'letter',
    description: 'A child’s crayon-bordered diary page left in the Children’s Bedroom.',
    storyDiscovery:
      'Young Clara heard knocking from beneath the floorboards while Dr. Blackwood worked late in his lab.',
    detailText:
      '"Papa stays downstairs all night now. He says Mama isn’t gone—she’s just trapped between the sparks and the dark. Tonight I heard someone knocking inside the basement stairs, and Papa told me never to look down."',
  },
  clue_attic_override: {
    id: 'clue_attic_override',
    name: 'Blackwood Seal Blueprint',
    category: 'clue',
    iconType: 'letter',
    description: 'A brass-tubed scroll sealed inside the Attic Heirloom Chest.',
    storyDiscovery:
      'Dr. Blackwood built a four-glyph safety override so only someone who searched both Attic and Lab could escape.',
    detailText:
      'CONTAINMENT OVERRIDE BACKUP:\n\nFull four-symbol sequence confirmed:\n1. MOON (Lab Recording)\n2. EYE (Lab Recording)\n3. KEY (Attic Document)\n4. SKULL (Attic Document)',
  },

  // =========================================================================
  // SEVEN CORE EVIDENCE ITEMS (Required for True Ending)
  // =========================================================================
  evidence_scientist_diary: {
    id: 'evidence_scientist_diary',
    name: 'Scientist’s Diary',
    category: 'evidence',
    iconType: 'dossier',
    isEvidence: true,
    description: 'Evidence 1/7 — Dr. Edward Blackwood’s private journal from the Master Bedroom.',
    storyDiscovery:
      'Dr. Blackwood built a neural resonance machine to transfer human consciousness after tragedy struck his family.',
    detailText:
      'EVIDENCE ITEM [1/7] — DR. EDWARD BLACKWOOD’S DIARY\n\n"May 14, 1986. If neural patterns are pure electrical resonance, then death is merely signal loss. Tonight I move the prototype coil into the sub-basement. If I can transfer human consciousness intact, I will never lose Eleanor or Clara."',
  },
  evidence_family_photo: {
    id: 'evidence_family_photo',
    name: 'Family Photograph',
    category: 'evidence',
    iconType: 'photo',
    isEvidence: true,
    description: 'Evidence 2/7 — Cracked silver-framed portrait of the Blackwood family.',
    storyDiscovery:
      'The Blackwood family—Edward, Eleanor, and young Clara—lived happily here until the experiments began.',
    detailText:
      'EVIDENCE ITEM [2/7] — BLACKWOOD FAMILY PHOTOGRAPH\n\nTaken on the front steps in 1984: Dr. Edward Blackwood, his wife Eleanor, and young Clara. Eleanor’s face is scratched from behind the glass. Scrawled across the reverse in red ink: "1984 — THE DAY THE MACHINE WOKE."',
  },
  evidence_experiment_report: {
    id: 'evidence_experiment_report',
    name: 'Experiment Report',
    category: 'evidence',
    iconType: 'dossier',
    isEvidence: true,
    description: 'Evidence 3/7 — Project Lazarus Trial Report recovered in the Experiment Room.',
    storyDiscovery:
      'Consciousness transfer failed violently: instead of restoring life, it fractured a soul into a hostile entity.',
    detailText:
      'EVIDENCE ITEM [3/7] — EXPERIMENT REPORT #B-12\n\n"Trial 09: Full-spectrum consciousness transfer achieved 94% coherence for 18 seconds before harmonic collapse. Subject personality fragmented under extreme voltage—generating an autonomous, hostile electromagnetic apparition."',
  },
  evidence_medical_records: {
    id: 'evidence_medical_records',
    name: 'Medical Records',
    category: 'evidence',
    iconType: 'dossier',
    isEvidence: true,
    description: 'Evidence 4/7 — Confidential clinical dossier hidden in the Guest Bedroom.',
    storyDiscovery:
      'Medical logs confirm no bodies were ever buried; neural signals remained bound inside the mansion’s lattice.',
    detailText:
      'EVIDENCE ITEM [4/7] — CONFIDENTIAL MEDICAL RECORDS\n\n"Subject: Blackwood Household. Cause of disappearance listed as unresolved. EEG telemetry captured post-collapse indicates persistent non-corporeal neural activity tethered directly to the estate’s iron framing."',
  },
  evidence_lab_recording: {
    id: 'evidence_lab_recording',
    name: 'Laboratory Recording',
    category: 'evidence',
    iconType: 'audio',
    isEvidence: true,
    description: 'Evidence 5/7 — Transcribed magnetic reel found beside the Containment Pod.',
    storyDiscovery:
      'A magnetic tape transcript reveals Dr. Blackwood entered the chamber himself in a final desperate bid.',
    detailText:
      'EVIDENCE ITEM [5/7] — REEL-TO-REEL TAPE TRANSCRIPT #404\n\n[STATIC / ARCING HUM]\n"This is Edward Blackwood, 10:48 PM. Something is outside the glass—wearing Eleanor’s voice, but twisted by fear. The first half of the lockdown override cipher is MOON -> EYE. The remaining symbols are locked upstairs in the Attic."',
  },
  evidence_attic_document: {
    id: 'evidence_attic_document',
    name: 'Attic Document',
    category: 'evidence',
    iconType: 'dossier',
    isEvidence: true,
    description: 'Evidence 6/7 — Eleanor’s hidden warning & missing cipher page in the Attic.',
    storyDiscovery:
      'Eleanor hid the second half of the lockdown override cipher in the Attic to keep the entity trapped inside.',
    detailText:
      'EVIDENCE ITEM [6/7] — ATTIC HIDING PLACE DOCUMENT\n\n"Edward sealed the basement, yet the thing beneath the stairs still paces the halls. I hid the second half of the override cipher here so no stranger sets it free by mistake:\nPositions 3 & 4 of the sequence: KEY -> SKULL.\nMay God forgive us both."',
  },
  evidence_final_notes: {
    id: 'evidence_final_notes',
    name: 'Final Experiment Notes',
    category: 'evidence',
    iconType: 'dossier',
    isEvidence: true,
    description: 'Evidence 7/7 — Final Lab Log #409 recovered from the Underground Laboratory.',
    storyDiscovery:
      'On October 31 twenty years ago, the containment pod shattered—sealing Dr. Blackwood’s fate forever.',
    detailText:
      'EVIDENCE ITEM [7/7] — FINAL EXPERIMENT NOTES (LOG #409)\n\n"October 31, 1986 — 11:00 PM. The containment glass just shattered. Clara and Eleanor’s echoes have merged into the anomaly stalking these halls. I am locking the front doors behind me and remaining inside. Combine the lab tape (MOON -> EYE) with the Attic key (KEY -> SKULL) only if you are ready to flee."',
  },
};

export const JOURNAL_EVIDENCE_ORDER = [
  'evidence_scientist_diary',
  'evidence_family_photo',
  'evidence_experiment_report',
  'evidence_medical_records',
  'evidence_lab_recording',
  'evidence_attic_document',
  'evidence_final_notes',
];

export const JOURNAL_CLUE_ORDER = [
  'letter_dining_clocks',
  'clue_library_books',
  'clue_painting_dates',
  'clue_electrical_panel',
  'clue_attic_override',
];

export const JOURNAL_DOCUMENT_ORDER = [
  'letter_intro',
  'clue_child_lullaby',
  'clue_october_17',
];

export function loadSettings(): GameSettings {
  try {
    const raw = readStorage(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      masterVolume: clampNum(parsed.masterVolume, 0, 1, DEFAULT_SETTINGS.masterVolume),
      musicVolume: clampNum(parsed.musicVolume, 0, 1, DEFAULT_SETTINGS.musicVolume),
      sfxVolume: clampNum(parsed.sfxVolume, 0, 1, DEFAULT_SETTINGS.sfxVolume),
      mouseSensitivity: clampNum(parsed.mouseSensitivity, 0.3, 2.2, DEFAULT_SETTINGS.mouseSensitivity),
      touchSensitivity: clampNum(parsed.touchSensitivity, 0.4, 2.4, DEFAULT_SETTINGS.touchSensitivity),
      brightness: clampNum(parsed.brightness, 0.75, 1.75, DEFAULT_SETTINGS.brightness),
      graphicsQuality:
        parsed.graphicsQuality === 'low' || parsed.graphicsQuality === 'medium' || parsed.graphicsQuality === 'high'
          ? parsed.graphicsQuality
          : DEFAULT_SETTINGS.graphicsQuality,
      difficulty:
        parsed.difficulty === 'easy' || parsed.difficulty === 'normal' || parsed.difficulty === 'hard'
          ? parsed.difficulty
          : DEFAULT_SETTINGS.difficulty,
      controlScheme:
        parsed.controlScheme === 'auto' || parsed.controlScheme === 'desktop' || parsed.controlScheme === 'touch'
          ? parsed.controlScheme
          : DEFAULT_SETTINGS.controlScheme,
      fullscreen: Boolean(parsed.fullscreen),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings): void {
  writeStorage(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

export function loadStudentCredits(): StudentCredits {
  try {
    const raw = readStorage(CREDITS_STORAGE_KEY);
    if (!raw) return DEFAULT_CREDITS;
    return { ...DEFAULT_CREDITS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_CREDITS;
  }
}

export function saveStudentCredits(credits: StudentCredits): void {
  writeStorage(CREDITS_STORAGE_KEY, JSON.stringify(credits));
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val)
    ? Math.min(max, Math.max(min, val))
    : fallback;
}

export function loadSavedGame(): SaveGameData | null {
  try {
    const raw = readStorage(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveGameData>;
    if (!parsed || parsed.version !== 1 || !parsed.progress || !parsed.playerPos) return null;

    // Validate & sanitize coordinates so corrupted saves cannot drop player out of world bounds
    const px = clampNum(parsed.playerPos.x, -30, 30, 0);
    const py = clampNum(parsed.playerPos.y, -4.5, 10, 0.35);
    const pz = clampNum(parsed.playerPos.z, -14, 32, 9.5);

    const p = parsed.progress;
    const validDifficulty: Difficulty =
      p.difficulty === 'easy' || p.difficulty === 'normal' || p.difficulty === 'hard'
        ? p.difficulty
        : 'normal';

    const savedMissions = Array.isArray(p.missions) ? p.missions : [];
    const missions: MissionObjective[] = INITIAL_MISSIONS.map((m, idx) => ({
      ...m,
      completed: Boolean(savedMissions[idx]?.completed),
    }));

    const inventory: InventoryItem[] = Array.isArray(p.inventory)
      ? p.inventory.filter((it) => it && typeof it.id === 'string' && typeof it.name === 'string')
      : [{ ...ITEM_CATALOG.letter_intro }];

    const evidenceCount = inventory.filter((i) => i.isEvidence).length;

    return {
      version: 1,
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
      playerPos: { x: px, y: py, z: pz },
      playerYaw: clampNum(parsed.playerYaw, -Math.PI * 4, Math.PI * 4, 0),
      playerPitch: clampNum(parsed.playerPitch, -1.4, 1.4, 0),
      mainDoorLocked: Boolean(parsed.mainDoorLocked),
      powerRestored: Boolean(parsed.powerRestored),
      atticUnlocked: Boolean(parsed.atticUnlocked),
      labUnlocked: Boolean(parsed.labUnlocked),
      escapeUnlocked: Boolean(parsed.escapeUnlocked),
      progress: {
        currentMissionIndex: clampNum(p.currentMissionIndex, 0, INITIAL_MISSIONS.length - 1, 0),
        missions,
        health: clampNum(p.health, 1, 100, 100),
        maxHealth: 100,
        battery: clampNum(p.battery, 0, 100, 100),
        spareBatteries: clampNum(p.spareBatteries, 0, 20, 1),
        flashlightOn: Boolean(p.flashlightOn),
        isCrouching: false,
        isHiding: false,
        currentArea: typeof p.currentArea === 'string' ? p.currentArea : 'Main Entrance Hall',
        inventory,
        solvedPuzzles: Array.isArray(p.solvedPuzzles) ? p.solvedPuzzles : [],
        unlockedDoors: Array.isArray(p.unlockedDoors) ? p.unlockedDoors : [],
        collectedWorldIds: Array.isArray(p.collectedWorldIds) ? p.collectedWorldIds : [],
        discoveredClues: Array.isArray(p.discoveredClues) ? p.discoveredClues : ['letter_intro'],
        completedInteractions: Array.isArray(p.completedInteractions) ? p.completedInteractions : [],
        ghostState: 'IDLE',
        ghostDistance: 99,
        evidenceCount,
        totalEvidence: TOTAL_EVIDENCE_COUNT,
        elapsedSeconds: clampNum(p.elapsedSeconds, 0, 999999, 0),
        difficulty: validDifficulty,
      },
    };
  } catch {
    return null;
  }
}

export function saveGameData(data: SaveGameData): boolean {
  return writeStorage(SAVE_STORAGE_KEY, JSON.stringify(data));
}

export function clearSavedGame(): void {
  removeStorage(SAVE_STORAGE_KEY);
}

export function getDifficultyConfig(difficulty: Difficulty) {
  switch (difficulty) {
    case 'easy':
      return {
        ghostPatrolSpeed: 1.55,
        ghostChaseSpeed: 3.45,
        ghostDetectRange: 11.5,
        ghostVisionAngle: Math.PI * 0.21,
        ghostSearchTime: 7.5,
        soundSensitivity: 0.78,
        ghostDamage: 24,
        batteryDrainRate: 0.72,
        hideTolerance: 1.4,
        extraHints: true,
      };
    case 'hard':
      return {
        ghostPatrolSpeed: 2.35,
        ghostChaseSpeed: 4.5,
        ghostDetectRange: 18.0,
        ghostVisionAngle: Math.PI * 0.34,
        ghostSearchTime: 4.8,
        soundSensitivity: 1.38,
        ghostDamage: 42,
        batteryDrainRate: 1.35,
        hideTolerance: 0.65,
        extraHints: false,
      };
    case 'normal':
    default:
      return {
        ghostPatrolSpeed: 1.95,
        ghostChaseSpeed: 3.8,
        ghostDetectRange: 15.0,
        ghostVisionAngle: Math.PI * 0.25,
        ghostSearchTime: 5.5,
        soundSensitivity: 1.0,
        ghostDamage: 34,
        batteryDrainRate: 1.0,
        hideTolerance: 1.0,
        extraHints: false,
      };
  }
}
