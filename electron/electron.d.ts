declare module 'electron' {
  export interface BrowserWindowConstructorOptions {
    width?: number;
    height?: number;
    minWidth?: number;
    minHeight?: number;
    title?: string;
    backgroundColor?: string;
    autoHideMenuBar?: boolean;
    icon?: string;
    show?: boolean;
    webPreferences?: {
      preload?: string;
      contextIsolation?: boolean;
      nodeIntegration?: boolean;
      sandbox?: boolean;
      webSecurity?: boolean;
      devTools?: boolean;
    };
  }

  export class BrowserWindow {
    constructor(options?: BrowserWindowConstructorOptions);
    static getAllWindows(): BrowserWindow[];
    loadFile(filePath: string): Promise<void>;
    loadURL(url: string): Promise<void>;
    setMenu(menu: null): void;
    isFullScreen(): boolean;
    setFullScreen(flag: boolean): void;
    isMinimized(): boolean;
    restore(): void;
    focus(): void;
    show(): void;
    on(event: string, listener: (...args: unknown[]) => void): this;
    once(event: string, listener: (...args: unknown[]) => void): this;
    webContents: {
      setWindowOpenHandler(
        handler: (details: { url: string }) => { action: 'deny' | 'allow' }
      ): void;
      on(event: string, listener: (...args: unknown[]) => void): void;
    };
  }

  export const app: {
    isPackaged: boolean;
    requestSingleInstanceLock(): boolean;
    whenReady(): Promise<void>;
    quit(): void;
    getPath(name: string): string;
    on(event: string, listener: (...args: unknown[]) => void): void;
  };

  export interface IpcMainEvent {
    returnValue: unknown;
  }

  export const ipcMain: {
    on(channel: string, listener: (event: IpcMainEvent, ...args: unknown[]) => void): void;
    handle(channel: string, listener: (event: unknown, ...args: unknown[]) => unknown): void;
  };

  export const ipcRenderer: {
    send(channel: string, ...args: unknown[]): void;
    sendSync(channel: string, ...args: unknown[]): unknown;
    invoke(channel: string, ...args: unknown[]): Promise<unknown>;
  };

  export const contextBridge: {
    exposeInMainWorld(apiKey: string, api: unknown): void;
  };
}
