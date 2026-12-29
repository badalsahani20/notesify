import { app, BrowserWindow, screen, ipcMain, shell, safeStorage, session } from 'electron';
import electronUpdater from 'electron-updater';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';

const { autoUpdater } = electronUpdater;
let downloadedUpdateState = null;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let mainWindow;

const isDev = !app.isPackaged;
const PROTOCOL = 'notesify';

// Ensure single instance for deep linking
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  app.quit();
} else {
  // Register custom protocol
  if (process.defaultApp) {
    if (process.argv.length >= 2) {
      app.setAsDefaultProtocolClient(PROTOCOL, process.execPath, [path.resolve(process.argv[1])]);
    }
  } else {
    app.setAsDefaultProtocolClient(PROTOCOL);
  }

  app.on('second-instance', (event, commandLine, workingDirectory) => {
    // Someone tried to run a second instance, we should focus our window.
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
    // Command line is an array of strings; the deep link is usually the last one
    const url = commandLine.find(arg => arg.startsWith(`${PROTOCOL}://`));
    if (url) {
      handleDeepLink(url);
    }
  });

  app.on('open-url', (event, url) => {
    event.preventDefault();
    handleDeepLink(url);
  });

  app.whenReady().then(() => {
    // Explicitly allow microphone/media access for desktop environment
    if (session.defaultSession) {
      session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
        if (permission === 'media') {
          return callback(true);
        }
        callback(false);
      });

      session.defaultSession.setPermissionCheckHandler((webContents, permission) => {
        return permission === 'media';
      });
    }

    setupIpcHandlers();
    createWindow();
    setupAutoUpdater();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}

function handleDeepLink(urlStr) {
  try {
    const url = new URL(urlStr);
    if (url.hostname === 'callback' && url.searchParams.has('code')) {
      const code = url.searchParams.get('code');
      if (mainWindow) {
        mainWindow.webContents.send('oauth-callback', code);
      }
    }
  } catch (err) {
    console.error("Failed to parse deep link:", err);
  }
}

const THIN_SCROLLBAR_CSS = `
  ::-webkit-scrollbar { width: 4px !important; height: 4px !important; }
  ::-webkit-scrollbar-track { background: transparent !important; }
  ::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15) !important; border-radius: 999px !important; }
  ::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.28) !important; }
  ::-webkit-scrollbar-corner { background: transparent !important; }
`;

const TITLE_BAR_HEIGHT = 35;
const TITLE_BAR_OVERLAY = {
  light: {
    color: '#00000000',
    symbolColor: '#1F1C17',
    height: TITLE_BAR_HEIGHT,
  },
  dark: {
    color: '#00000000',
    symbolColor: '#FFFFFF',
    height: TITLE_BAR_HEIGHT,
  },
};

function applyTitleBarTheme(theme) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (typeof mainWindow.setTitleBarOverlay !== 'function') return;

  const palette = theme === 'light' ? TITLE_BAR_OVERLAY.light : TITLE_BAR_OVERLAY.dark;
  try {
    mainWindow.setTitleBarOverlay(palette);
  } catch (err) {
    console.warn('[TitleBar] Failed to update window control colors:', err?.message || err);
  }
}

function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize;

  mainWindow = new BrowserWindow({
    width: Math.min(1280, width),
    height: Math.min(800, height),
    icon: path.join(__dirname, process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
    title: "Notesify - AI Powered Notes & Learning",
    backgroundColor: '#0f0f11',
    show: false,
    autoHideMenuBar: true,
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: TITLE_BAR_OVERLAY.dark.color,
      symbolColor: TITLE_BAR_OVERLAY.dark.symbolColor,
      height: TITLE_BAR_HEIGHT,
    },
  });

  mainWindow.setMenuBarVisibility(false);

  // Intercept window opens (e.g. Google Login) and open in system browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(app.getAppPath(), 'frontend', 'dist', 'index.html'));
  }

  // Inject thin scrollbars after every page load (dev + prod)
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow.webContents.insertCSS(THIN_SCROLLBAR_CSS);
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.maximize();
    mainWindow.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// ----------------------------------------------------
// IPC Secure Storage Handlers for Refresh Token
// ----------------------------------------------------
function getStoragePath() {
  return path.join(app.getPath('userData'), 'secure-token.dat');
}

function setupIpcHandlers() {
  ipcMain.handle('set-refresh-token', async (event, token) => {
    try {
      if (safeStorage.isEncryptionAvailable()) {
        const encrypted = safeStorage.encryptString(token);
        fs.writeFileSync(getStoragePath(), encrypted);
        return true;
      }
      return false;
    } catch (e) {
      console.error('Failed to save refresh token:', e);
      return false;
    }
  });

  ipcMain.handle('get-refresh-token', async () => {
    try {
      const storagePath = getStoragePath();
      if (fs.existsSync(storagePath) && safeStorage.isEncryptionAvailable()) {
        const encrypted = fs.readFileSync(storagePath);
        return safeStorage.decryptString(encrypted);
      }
      return null;
    } catch (e) {
      console.error('Failed to read refresh token:', e);
      return null;
    }
  });

  ipcMain.handle('clear-refresh-token', async () => {
    try {
      const storagePath = getStoragePath();
      if (fs.existsSync(storagePath)) {
        fs.unlinkSync(storagePath);
      }
      return true;
    } catch (e) {
      console.error('Failed to clear refresh token:', e);
      return false;
    }
  });

  ipcMain.handle('open-external', async (event, url) => {
    shell.openExternal(url);
  });

  ipcMain.handle('get-app-version', async () => {
    return app.getVersion();
  });

  ipcMain.on('set-titlebar-theme', (event, theme) => {
    if (!mainWindow || event.sender !== mainWindow.webContents) return;
    applyTitleBarTheme(theme === 'light' ? 'light' : 'dark');
  });

  ipcMain.handle('save-export-file', async (event, { filename, data, encoding = 'utf8' }) => {
    try {
      // 1. Target folder: <User Downloads>/Notesify
      const exportDir = path.join(app.getPath('downloads'), 'Notesify');
      fs.mkdirSync(exportDir, { recursive: true });

      // 2. Sanitize filename (prevents path traversal & invalid Windows chars)
      const base = path.basename(String(filename || 'note.md'));
      const cleanName = base.replace(/[<>:"/\\|?*]/g, '_').trim() || 'note.md';
      const parsed = path.parse(cleanName);
      const name = parsed.name || 'note';
      const ext = parsed.ext || '.md';

      // 3. Avoid overwriting existing files atomically: note.md -> note (1).md -> note (2).md
      const buffer = Buffer.from(data, encoding);
      let filePath = path.join(exportDir, `${name}${ext}`);
      for (let counter = 1; ; counter++) {
        try {
          fs.writeFileSync(filePath, buffer, { flag: 'wx' });
          break;
        } catch (err) {
          if (err?.code !== 'EEXIST') throw err;
          filePath = path.join(exportDir, `${name} (${counter})${ext}`);
        }
      }
      return { ok: true, filePath };
    } catch (err) {
      console.error('Failed to save export file:', err);
      return { ok: false, error: err?.message || 'Failed to save file' };
    }
  });

  ipcMain.handle('show-item-in-folder', async (event, filePath) => {
    if (typeof filePath === 'string' && fs.existsSync(filePath)) {
      shell.showItemInFolder(filePath);
    }
  });

  ipcMain.handle('get-updater-state', async () => {
    return downloadedUpdateState;
  });

  ipcMain.handle('check-for-updates-native', async () => {
    if (!app.isPackaged) return null;
    try {
      return await autoUpdater.checkForUpdates();
    } catch (err) {
      console.warn('[AutoUpdater] Manual check failed:', err?.message || err);
      return null;
    }
  });

  ipcMain.handle('quit-and-install-update', () => {
    if (!app.isPackaged) return;
    autoUpdater.quitAndInstall(false, true);
  });
}

function sendUpdaterStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater-status', payload);
  }
}

function setupAutoUpdater() {
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('update-available', (info) => {
    sendUpdaterStatus({ status: 'downloading', version: info?.version });
  });

  autoUpdater.on('download-progress', (progress) => {
    sendUpdaterStatus({
      status: 'downloading',
      percent: Math.round(progress?.percent || 0),
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    downloadedUpdateState = {
      status: 'downloaded',
      version: info?.version,
      releaseName: info?.releaseName,
    };
    sendUpdaterStatus(downloadedUpdateState);
  });

  autoUpdater.on('error', (err) => {
    console.warn('[AutoUpdater] Error:', err?.message || err);
  });

  setTimeout(() => {
    autoUpdater.checkForUpdates().catch((err) => {
      console.warn('[AutoUpdater] Initial check failed:', err?.message || err);
    });
  }, 4000);
}
