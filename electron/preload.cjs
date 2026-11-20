const { contextBridge, ipcRenderer } = require('electron');
const pkg = require('../package.json');

contextBridge.exposeInMainWorld('hospitalDesktop', {
  isDesktop: true,
  platform: process.platform,
  appVersion: pkg.version || '1.0.0',
  versions: {
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node
  },
  checkForUpdates: () => ipcRenderer.invoke('updater:check'),
  downloadUpdate: () => ipcRenderer.invoke('updater:download'),
  quitAndInstall: () => ipcRenderer.invoke('updater:install'),
  setReleaseChannel: (channel) => ipcRenderer.invoke('updater:set-channel', channel),
  readSharedDb: () => ipcRenderer.invoke('shared-db:read'),
  writeSharedDb: (data) => ipcRenderer.invoke('shared-db:write', data),
  onUpdateStatus: (listener) => {
    const handler = (_event, payload) => listener(payload);
    ipcRenderer.on('updater:status', handler);
    return () => ipcRenderer.removeListener('updater:status', handler);
  }
});
