import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { PlatformType } from '../types/game';

export interface PlatformLifecycleHandlers {
  onAppPause?: () => void;
  onAppResume?: () => void;
  onHardwareBack?: () => boolean; // return true if handled
}

class PlatformManagerImpl {
  private initialized = false;
  private lifecycleCleanup: (() => void) | null = null;

  public getPlatform(): PlatformType {
    if (typeof window !== 'undefined' && window.desktopBridge?.isElectron) {
      return 'windows';
    }
    try {
      if (typeof Capacitor !== 'undefined') {
        const capPlat = Capacitor.getPlatform();
        if (capPlat === 'android') return 'android';
      }
    } catch {
      // fallback to web UA check
    }
    if (typeof navigator !== 'undefined') {
      const ua = navigator.userAgent || '';
      if (/Electron/i.test(ua) && /Windows/i.test(ua)) return 'windows';
      if (/Android/i.test(ua) && typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform()) {
        return 'android';
      }
    }
    return 'web';
  }

  public isAndroidNative(): boolean {
    try {
      return typeof Capacitor !== 'undefined' && Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
    } catch {
      return false;
    }
  }

  public isWindowsDesktop(): boolean {
    return this.getPlatform() === 'windows' && Boolean(typeof window !== 'undefined' && window.desktopBridge?.isElectron);
  }

  public isTouchCapable(): boolean {
    if (typeof window === 'undefined') return false;
    if (this.isAndroidNative()) return true;
    const hasTouch = 'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;
    const coarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
    return hasTouch && coarse;
  }

  public async initNativeUI(handlers: PlatformLifecycleHandlers): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    const cleanups: (() => void)[] = [];

    if (this.isAndroidNative()) {
      try {
        await StatusBar.setOverlaysWebView({ overlay: true });
        await StatusBar.setStyle({ style: Style.Dark });
        await StatusBar.hide();
      } catch {
        // ignore if status bar plugin not active
      }

      try {
        await SplashScreen.hide({ fadeOutDuration: 350 });
      } catch {
        // ignore if splash plugin already closed
      }

      try {
        const stateHandle = await CapApp.addListener('appStateChange', ({ isActive }) => {
          if (isActive) {
            void StatusBar.hide().catch(() => {});
            handlers.onAppResume?.();
          } else {
            handlers.onAppPause?.();
          }
        });
        cleanups.push(() => {
          void stateHandle.remove();
        });

        const backHandle = await CapApp.addListener('backButton', () => {
          const handled = handlers.onHardwareBack?.() ?? false;
          if (!handled) {
            void CapApp.exitApp();
          }
        });
        cleanups.push(() => {
          void backHandle.remove();
        });
      } catch {
        // ignore native listener failures on non-native environments
      }
    }

    // Browser / WebView visibilitychange safeguard for pause & audio suspension
    if (typeof document !== 'undefined') {
      const onVis = () => {
        if (document.hidden) {
          handlers.onAppPause?.();
        } else {
          handlers.onAppResume?.();
        }
      };
      document.addEventListener('visibilitychange', onVis);
      cleanups.push(() => document.removeEventListener('visibilitychange', onVis));
    }

    this.lifecycleCleanup = () => {
      cleanups.forEach((fn) => fn());
    };
  }

  public async setFullscreen(enabled: boolean): Promise<boolean> {
    if (this.isWindowsDesktop() && window.desktopBridge) {
      return window.desktopBridge.setFullscreen(enabled);
    }
    if (typeof document !== 'undefined') {
      try {
        if (enabled && !document.fullscreenElement) {
          await document.documentElement.requestFullscreen?.();
          return true;
        }
        if (!enabled && document.fullscreenElement) {
          await document.exitFullscreen?.();
          return false;
        }
      } catch {
        // ignore browser fullscreen denial
      }
      return Boolean(document.fullscreenElement);
    }
    return false;
  }

  public async toggleFullscreen(): Promise<boolean> {
    if (this.isWindowsDesktop() && window.desktopBridge) {
      return window.desktopBridge.toggleFullscreen();
    }
    const isNow = typeof document !== 'undefined' && Boolean(document.fullscreenElement);
    return this.setFullscreen(!isNow);
  }

  public async isFullscreen(): Promise<boolean> {
    if (this.isWindowsDesktop() && window.desktopBridge) {
      return window.desktopBridge.isFullscreen();
    }
    return typeof document !== 'undefined' && Boolean(document.fullscreenElement);
  }

  public exitApplication(): boolean {
    if (this.isWindowsDesktop() && window.desktopBridge) {
      window.desktopBridge.quitApp();
      return true;
    }
    if (this.isAndroidNative()) {
      void CapApp.exitApp();
      return true;
    }
    return false;
  }

  public dispose() {
    this.lifecycleCleanup?.();
    this.lifecycleCleanup = null;
    this.initialized = false;
  }
}

export const platformManager = new PlatformManagerImpl();
