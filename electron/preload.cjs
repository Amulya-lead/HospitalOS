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
  sqliteOpenTenant: (tenantId) => ipcRenderer.invoke('sqlite:open-tenant', tenantId),
  sqlitePutRecords: (tenantId, collection, records) =>
    ipcRenderer.invoke('sqlite:put-records', { tenantId, collection, records }),
  sqliteGetRecords: (tenantId, collection, limit, offset) =>
    ipcRenderer.invoke('sqlite:get-records', { tenantId, collection, limit, offset }),
  sqliteEnqueueOutbox: (payload) => ipcRenderer.invoke('sqlite:enqueue-outbox', payload),
  sqliteGetOutboxBatch: (tenantId, limit) =>
    ipcRenderer.invoke('sqlite:get-outbox-batch', { tenantId, limit }),
  sqliteMarkOutboxSynced: (tenantId, keys) =>
    ipcRenderer.invoke('sqlite:mark-outbox-synced', { tenantId, keys }),
  sqliteCloseTenant: (purgeCache) => ipcRenderer.invoke('sqlite:close-tenant', purgeCache),
  prepareWhatsAppPdfAttachment: (payload) => ipcRenderer.invoke('whatsapp:prepare-pdf-attachment', payload),
  onUpdateStatus: (listener) => {
    const handler = (_event, payload) => listener(payload);
    ipcRenderer.on('updater:status', handler);
    return () => ipcRenderer.removeListener('updater:status', handler);
  }
});
