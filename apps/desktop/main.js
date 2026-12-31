'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  nativeImage,
  Notification,
  screen,
  shell,
  Tray,
} = require('electron');

const APP_ID = 'app.vela.messenger';
const DEV_MODE = process.env.VELA_DEV === '1';
const DEV_URL = process.env.VELA_DEV_URL || 'http://localhost:5173';
const PROD_HTML = path.join(__dirname, '..', 'web', 'dist', 'index.html');
const ICON_PATH = path.join(__dirname, 'icon.svg');
const BOUNDS_FILENAME = 'window-bounds.json';

const DEFAULT_BOUNDS = {
  width: 1280,
  height: 820,
  minWidth: 900,
  minHeight: 640,
};

const ALLOWED_EXTERNAL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

/** @type {BrowserWindow | null} */
let mainWindow = null;
/** @type {Tray | null} */
let tray = null;
let isQuitting = false;
let saveBoundsTimer = null;

function isSafeExternalUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || rawUrl.length === 0 || rawUrl.length > 2048) {
    return false;
  }
  try {
    const parsed = new URL(rawUrl);
    return ALLOWED_EXTERNAL_PROTOCOLS.has(parsed.protocol);
  } catch {
    return false;
  }
}

function getBoundsFilePath() {
  return path.join(app.getPath('userData'), BOUNDS_FILENAME);
}

function loadWindowBounds() {
  try {
    const raw = fs.readFileSync(getBoundsFilePath(), 'utf8');
    const saved = JSON.parse(raw);
    if (
      typeof saved.width !== 'number' ||
      typeof saved.height !== 'number' ||
      saved.width < DEFAULT_BOUNDS.minWidth ||
      saved.height < DEFAULT_BOUNDS.minHeight
    ) {
      return { ...DEFAULT_BOUNDS };
    }

    const bounds = {
      width: Math.round(saved.width),
      height: Math.round(saved.height),
      minWidth: DEFAULT_BOUNDS.minWidth,
      minHeight: DEFAULT_BOUNDS.minHeight,
    };

    if (typeof saved.x === 'number' && typeof saved.y === 'number') {
      const displays = screen.getAllDisplays();
      const visible = displays.some(({ workArea }) => {
        const right = saved.x + bounds.width;
        const bottom = saved.y + bounds.height;
        return (
          right > workArea.x + 80 &&
          saved.x < workArea.x + workArea.width - 80 &&
          bottom > workArea.y + 80 &&
          saved.y < workArea.y + workArea.height - 80
        );
      });
      if (visible) {
        bounds.x = Math.round(saved.x);
        bounds.y = Math.round(saved.y);
      }
    }

    return bounds;
  } catch {
    return { ...DEFAULT_BOUNDS };
  }
}

function scheduleSaveWindowBounds() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (saveBoundsTimer) clearTimeout(saveBoundsTimer);
  saveBoundsTimer = setTimeout(() => {
    if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMinimized()) return;
    try {
      const bounds = mainWindow.getNormalBounds();
      fs.mkdirSync(path.dirname(getBoundsFilePath()), { recursive: true });
      fs.writeFileSync(getBoundsFilePath(), JSON.stringify(bounds, null, 2), 'utf8');
    } catch {
      // Ignore non-fatal bounds persistence errors.
    }
  }, 250);
}

function loadAppIcon() {
  try {
    const img = nativeImage.createFromPath(ICON_PATH);
    if (!img.isEmpty()) {
      return img;
    }
  } catch {
    // Fall through to empty image fallback.
  }
  return nativeImage.createEmpty();
}

function showMainWindow() {
  if (!mainWindow) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  if (!mainWindow.isVisible()) {
    mainWindow.show();
  }
  mainWindow.focus();
}

function isAllowedNavigationUrl(targetUrl) {
  try {
    const parsed = new URL(targetUrl);
    if (DEV_MODE) {
      const devOrigin = new URL(DEV_URL).origin;
      return parsed.origin === devOrigin;
    }
    return parsed.protocol === 'file:';
  } catch {
    return false;
  }
}

function createWindow() {
  const bounds = loadWindowBounds();
  const icon = loadAppIcon();

  mainWindow = new BrowserWindow({
    ...bounds,
    show: false,
    title: 'Vela',
    backgroundColor: '#0F172A',
    icon: icon.isEmpty() ? undefined : icon,
    autoHideMenuBar: true,
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    ...(process.platform === 'win32'
      ? {
          titleBarOverlay: {
            color: '#0F172A',
            symbolColor: '#F8FAFC',
            height: 36,
          },
        }
      : {}),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
    }
  });

  mainWindow.on('resize', scheduleSaveWindowBounds);
  mainWindow.on('move', scheduleSaveWindowBounds);

  mainWindow.on('close', (event) => {
    if (!isQuitting && tray) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isSafeExternalUrl(url)) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!isAllowedNavigationUrl(url)) {
      event.preventDefault();
      if (isSafeExternalUrl(url)) {
        shell.openExternal(url).catch(() => {});
      }
    }
  });

  if (DEV_MODE) {
    mainWindow.loadURL(DEV_URL);
  } else {
    mainWindow.loadFile(PROD_HTML);
  }
}

function createTray() {
  if (tray) return;

  const icon = loadAppIcon();
  const trayIcon = icon.isEmpty()
    ? icon
    : icon.resize({ width: 16, height: 16, quality: 'best' });

  tray = new Tray(trayIcon);
  tray.setToolTip('Vela');

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Show Vela',
      click: () => showMainWindow(),
    },
    {
      label: 'New Message',
      click: () => {
        showMainWindow();
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('vela:navigate', { view: 'new-message' });
        }
      },
    },
    { type: 'separator' },
    {
      label: 'Quit',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
  tray.on('click', () => showMainWindow());
  tray.on('double-click', () => showMainWindow());
}

function registerIpcHandlers() {
  ipcMain.handle('vela:notify', (_event, payload) => {
    if (!Notification.isSupported()) {
      return { ok: false };
    }
    const title =
      payload && typeof payload.title === 'string' ? payload.title.trim().slice(0, 120) : '';
    if (!title) {
      return { ok: false };
    }
    const body =
      payload && typeof payload.body === 'string' ? payload.body.slice(0, 500) : '';
    const silent = Boolean(payload && payload.silent);

    const notification = new Notification({
      title,
      body,
      silent,
      icon: ICON_PATH,
    });
    notification.on('click', () => showMainWindow());
    notification.show();
    return { ok: true };
  });

  ipcMain.handle('vela:get-platform', () => process.platform);

  ipcMain.handle('vela:set-badge-count', (_event, count) => {
    const normalized =
      typeof count === 'number' && Number.isFinite(count) && count > 0
        ? Math.min(Math.floor(count), 9999)
        : 0;
    if (typeof app.setBadgeCount === 'function') {
      app.setBadgeCount(normalized);
    }
    if (mainWindow && !mainWindow.isDestroyed() && process.platform === 'win32') {
      mainWindow.setTitle(normalized > 0 ? `Vela (${normalized})` : 'Vela');
    }
    return { ok: true, count: normalized };
  });

  ipcMain.handle('vela:open-external', async (_event, url) => {
    if (!isSafeExternalUrl(url)) {
      return { ok: false };
    }
    await shell.openExternal(url);
    return { ok: true };
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();

if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showMainWindow();
  });

  app.on('before-quit', () => {
    isQuitting = true;
    if (saveBoundsTimer) {
      clearTimeout(saveBoundsTimer);
      saveBoundsTimer = null;
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else {
      showMainWindow();
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin' && isQuitting) {
      app.quit();
    }
  });

  app.whenReady().then(() => {
    if (process.platform === 'win32') {
      app.setAppUserModelId(APP_ID);
    }
    registerIpcHandlers();
    createTray();
    createWindow();
  });
}
