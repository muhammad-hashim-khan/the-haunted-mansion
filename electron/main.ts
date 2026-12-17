import { app, BrowserWindow, ipcMain } from 'electron';
import fs from 'fs';
import path from 'path';

const ALLOWED_STORAGE_KEYS = new Set([
  'haunted_mansion_settings_v1',
  'haunted_mansion_save_v1',
  'haunted_mansion_credits_v1',
]);

let mainWindow: BrowserWindow | null = null;

function getSafeSavePath(key: unknown): string | null {
  if (typeof key !== 'string' || !ALLOWED_STORAGE_KEYS.has(key)) {
    return null;
  }
  const savesDir = path.resolve(app.getPath('userData'), 'saves');
  if (!fs.existsSync(savesDir)) {
    fs.mkdirSync(savesDir, { recursive: true });
  }
  const target = path.resolve(savesDir, `${key}.json`);
  if (!target.startsWith(savesDir + path.sep)) {
    return null;
  }
  return target;
}

function registerIpcHandlers() {
  ipcMain.on('storage:readSync', (event, key) => {
    try {
      const target = getSafeSavePath(key);
      if (!target || !fs.existsSync(target)) {
        event.returnValue = null;
        return;
      }
      event.returnValue = fs.readFileSync(target, 'utf8');
    } catch {
      event.returnValue = null;
    }
  });

  ipcMain.handle('storage:write', (_event, key, value) => {
    try {
      const target = getSafeSavePath(key);
      if (!target || typeof value !== 'string' || value.length > 2_000_000) {
        return false;
      }
      const tempPath = `${target}.tmp`;
      fs.writeFileSync(tempPath, value, 'utf8');
      fs.renameSync(tempPath, target);
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('storage:remove', (_event, key) => {
    try {
      const target = getSafeSavePath(key);
      if (target && fs.existsSync(target)) {
        fs.unlinkSync(target);
      }
      return true;
    } catch {
      return false;
    }
  });

  ipcMain.handle('window:setFullscreen', (_event, enabled) => {
    if (!mainWindow) return false;
    mainWindow.setFullScreen(Boolean(enabled));
    return mainWindow.isFullScreen();
  });

  ipcMain.handle('window:toggleFullscreen', () => {
    if (!mainWindow) return false;
    const next = !mainWindow.isFullScreen();
    mainWindow.setFullScreen(next);
    return mainWindow.isFullScreen();
  });

  ipcMain.handle('window:isFullscreen', () => {
    return mainWindow ? mainWindow.isFullScreen() : false;
  });

  ipcMain.on('app:quit', () => {
    app.quit();
  });
}

function createMainWindow() {
  const iconPath = path.resolve(__dirname, '../build/icon.png');
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 760,
    minWidth: 960,
    minHeight: 600,
    title: 'The Haunted Mansion',
    backgroundColor: '#05070a',
    autoHideMenuBar: true,
    show: false,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      devTools: !app.isPackaged,
    },
  });

  mainWindow.setMenu(null);

  // Prevent arbitrary popup windows or external navigation
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (...args: unknown[]) => {
    const event = args[0] as { preventDefault?: () => void } | undefined;
    const url = typeof args[1] === 'string' ? args[1] : '';
    const isDevLocal = !app.isPackaged && url.startsWith('http://localhost:3000');
    const isBundledFile = url.startsWith('file://');
    if (!isDevLocal && !isBundledFile) {
      event?.preventDefault?.();
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (!app.isPackaged && devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    const distHtml = path.resolve(__dirname, '../dist/index.html');
    void mainWindow.loadFile(distHtml);
  }
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  void app.whenReady().then(() => {
    registerIpcHandlers();
    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
