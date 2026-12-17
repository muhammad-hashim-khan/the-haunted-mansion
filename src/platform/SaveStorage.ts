import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';

const STORAGE_KEYS = [
  'haunted_mansion_settings_v1',
  'haunted_mansion_save_v1',
  'haunted_mansion_credits_v1',
] as const;

export type StorageKey = (typeof STORAGE_KEYS)[number];

export function readStorage(key: StorageKey): string | null {
  try {
    if (typeof window !== 'undefined' && window.desktopBridge?.readStorageSync) {
      const desktopVal = window.desktopBridge.readStorageSync(key);
      if (desktopVal !== null) {
        try {
          localStorage.setItem(key, desktopVal);
        } catch {
          // ignore localStorage mirror failure
        }
        return desktopVal;
      }
    }
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(key: StorageKey, value: string): boolean {
  let ok = false;
  try {
    localStorage.setItem(key, value);
    ok = true;
  } catch {
    ok = false;
  }

  try {
    if (typeof window !== 'undefined' && window.desktopBridge?.writeStorage) {
      void window.desktopBridge.writeStorage(key, value);
      ok = true;
    }
  } catch {
    // ignore desktop bridge error
  }

  try {
    if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
      void Preferences.set({ key, value });
      ok = true;
    }
  } catch {
    // ignore native preferences error
  }

  return ok;
}

export function removeStorage(key: StorageKey): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore
  }

  try {
    if (typeof window !== 'undefined' && window.desktopBridge?.removeStorage) {
      void window.desktopBridge.removeStorage(key);
    }
  } catch {
    // ignore
  }

  try {
    if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
      void Preferences.remove({ key });
    }
  } catch {
    // ignore
  }
}

export async function hydratePlatformStorage(): Promise<boolean> {
  let updated = false;
  try {
    if (typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
      for (const key of STORAGE_KEYS) {
        const current = localStorage.getItem(key);
        if (!current) {
          const res = await Preferences.get({ key });
          if (res.value) {
            localStorage.setItem(key, res.value);
            updated = true;
          }
        }
      }
    }
  } catch {
    // ignore hydration errors cleanly
  }
  return updated;
}
