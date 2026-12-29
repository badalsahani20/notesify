const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  platform: process.platform,
  getAppVersion: () => ipcRenderer.invoke('get-app-version'),
  setTitleBarTheme: (theme) => ipcRenderer.send('set-titlebar-theme', theme),
  auth: {
    onOAuthCallback: (callback) => {
      ipcRenderer.on('oauth-callback', (event, code) => callback(code));
    },
    getRefreshToken: () => ipcRenderer.invoke('get-refresh-token'),
    setRefreshToken: (token) => ipcRenderer.invoke('set-refresh-token', token),
    clearRefreshToken: () => ipcRenderer.invoke('clear-refresh-token'),
    openExternal: (url) => ipcRenderer.invoke('open-external', url),
  },
  files: {
    saveExport: (payload) => ipcRenderer.invoke('save-export-file', payload),
    showInFolder: (filePath) => ipcRenderer.invoke('show-item-in-folder', filePath),
  },
  updater: {
    onStatus: (callback) => {
      const listener = (_event, payload) => callback(payload);
      ipcRenderer.on('updater-status', listener);
      return () => ipcRenderer.removeListener('updater-status', listener);
    },
    getState: () => ipcRenderer.invoke('get-updater-state'),
    checkNow: () => ipcRenderer.invoke('check-for-updates-native'),
    quitAndInstall: () => ipcRenderer.invoke('quit-and-install-update'),
  },
});
