import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('desktopBridge', {
  isElectron: true,
  platform: process.platform === 'win32' ? 'windows' : process.platform,
  readStorageSync: (key: string): string | null => {
    const res = ipcRenderer.sendSync('storage:readSync', key);
    return typeof res === 'string' ? res : null;
  },
  writeStorage: (key: string, value: string): Promise<boolean> => {
    return ipcRenderer.invoke('storage:write', key, value) as Promise<boolean>;
  },
  removeStorage: (key: string): Promise<void> => {
    return ipcRenderer.invoke('storage:remove', key) as Promise<void>;
  },
  setFullscreen: (enabled: boolean): Promise<boolean> => {
    return ipcRenderer.invoke('window:setFullscreen', enabled) as Promise<boolean>;
  },
  toggleFullscreen: (): Promise<boolean> => {
    return ipcRenderer.invoke('window:toggleFullscreen') as Promise<boolean>;
  },
  isFullscreen: (): Promise<boolean> => {
    return ipcRenderer.invoke('window:isFullscreen') as Promise<boolean>;
  },
  quitApp: (): void => {
    ipcRenderer.send('app:quit');
  },
});
