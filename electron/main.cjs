const { app, BrowserWindow, shell, ipcMain, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const { TenantSqliteManager } = require('./sqliteManager.cjs');

let sqliteManager = null;
function getSqliteManager() {
  if (!sqliteManager) {
    const appData = process.env.APPDATA || process.env.USERPROFILE || process.env.HOME || app.getPath('userData');
    const baseDir = path.join(appData, 'HospitalOS');
    let secret = null;
    try {
      const keyFile = path.join(baseDir, '.dbkey');
      if (safeStorage && safeStorage.isEncryptionAvailable()) {
        if (fs.existsSync(keyFile)) {
          secret = safeStorage.decryptString(fs.readFileSync(keyFile));
        } else {
          if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true });
          const rawKey = require('crypto').randomBytes(32).toString('hex');
          fs.writeFileSync(keyFile, safeStorage.encryptString(rawKey));
          secret = rawKey;
        }
      }
    } catch {}
    sqliteManager = new TenantSqliteManager(baseDir, secret);
  }
  return sqliteManager;
}

ipcMain.handle('sqlite:open-tenant', async (_e, tenantId) => {
  return getSqliteManager().openTenant(tenantId);
});
ipcMain.handle('sqlite:put-records', async (_e, { tenantId, collection, records }) => {
  return getSqliteManager().putCollectionRecords(tenantId, collection, records);
});
ipcMain.handle('sqlite:get-records', async (_e, { tenantId, collection, limit, offset }) => {
  return getSqliteManager().getCollectionRecords(tenantId, collection, limit, offset);
});
ipcMain.handle('sqlite:enqueue-outbox', async (_e, { tenantId, userId, tableName, recordId, operation, payload, idempotencyKey }) => {
  return getSqliteManager().enqueueOutbox(tenantId, userId, tableName, recordId, operation, payload, idempotencyKey);
});
ipcMain.handle('sqlite:get-outbox-batch', async (_e, { tenantId, limit }) => {
  return getSqliteManager().getPendingOutboxBatch(tenantId, limit);
});
ipcMain.handle('sqlite:mark-outbox-synced', async (_e, { tenantId, keys }) => {
  return getSqliteManager().markOutboxSynced(tenantId, keys);
});
ipcMain.handle('sqlite:close-tenant', async (_e, purgeCache) => {
  return getSqliteManager().closeTenant(Boolean(purgeCache));
});

function getSharedDbPaths() {
  const appData = process.env.APPDATA || process.env.USERPROFILE || process.env.HOME || app.getPath('userData');
  const appDataDir = path.join(appData, 'HospitalOS');
  if (!fs.existsSync(appDataDir)) {
    try { fs.mkdirSync(appDataDir, { recursive: true }); } catch {}
  }
  const primaryPath = path.join(appDataDir, 'hospitalos_shared_db.json');

  const workspaceDataDir = path.join(__dirname, '..', 'data');
  if (!app.isPackaged && !fs.existsSync(workspaceDataDir)) {
    try { fs.mkdirSync(workspaceDataDir, { recursive: true }); } catch {}
  }
  const secondaryPath = path.join(workspaceDataDir, 'hospitalos_shared_db.json');

  return { primaryPath, secondaryPath };
}

ipcMain.handle('shared-db:read', async () => {
  try {
    const { primaryPath, secondaryPath } = getSharedDbPaths();
    let primaryData = null;
    let secondaryData = null;

    try {
      if (fs.existsSync(primaryPath)) {
        primaryData = JSON.parse(fs.readFileSync(primaryPath, 'utf-8'));
      }
    } catch {}

    try {
      if (fs.existsSync(secondaryPath)) {
        secondaryData = JSON.parse(fs.readFileSync(secondaryPath, 'utf-8'));
      }
    } catch {}

    if (primaryData && secondaryData) {
      const deletedIds = new Set(
        (primaryData.deletedHospitalIds || []).map(id => String(id).trim().toLowerCase())
      );

      const mergedHospitals = Array.isArray(primaryData.hospitals) ? [...primaryData.hospitals] : [];
      const hospIds = new Set(mergedHospitals.map(h => String(h.id || '').toLowerCase()));
      for (const h of secondaryData.hospitals || []) {
        const hid = String(h.id || '').toLowerCase();
        if (hid && !hospIds.has(hid) && !deletedIds.has(hid)) {
          mergedHospitals.push(h);
          hospIds.add(hid);
        }
      }

      const secondaryCredMap = new Map();
      for (const c of secondaryData.credentials || []) {
        const em = String(c.email || '').trim().toLowerCase();
        if (em) secondaryCredMap.set(em, c);
      }

      const mergedCreds = Array.isArray(primaryData.credentials) ? primaryData.credentials.map(c => {
        const em = String(c.email || '').trim().toLowerCase();
        const seed = secondaryCredMap.get(em);
        if (seed && !c.plainPassword) {
          const seedPlain = seed.plainPassword || (seed.passwordHash && !String(seed.passwordHash).startsWith('v1$') ? seed.passwordHash : undefined);
          if (seedPlain) {
            return { ...c, plainPassword: seedPlain };
          }
        }
        return c;
      }) : [];
      const credEmails = new Set(mergedCreds.map(c => String(c.email || '').trim().toLowerCase()));
      for (const c of secondaryData.credentials || []) {
        const em = String(c.email || '').trim().toLowerCase();
        if (em && !credEmails.has(em)) {
          mergedCreds.push(c);
          credEmails.add(em);
        }
      }

      return {
        ...secondaryData,
        ...primaryData,
        hospitals: mergedHospitals,
        credentials: mergedCreds
      };
    }

    return primaryData || secondaryData || null;
  } catch (err) {
    console.error('[SharedDB] Error reading shared database:', err);
  }
  return null;
});

ipcMain.handle('shared-db:write', async (_event, payload) => {
  try {
    const { primaryPath, secondaryPath } = getSharedDbPaths();
    const str = JSON.stringify(payload, null, 2);
    try { fs.writeFileSync(primaryPath, str, 'utf-8'); } catch {}
    if (!app.isPackaged) {
      try { fs.writeFileSync(secondaryPath, str, 'utf-8'); } catch {}
    }
    return true;
  } catch (err) {
    console.error('[SharedDB] Error writing shared database:', err);
    return false;
  }
});

ipcMain.handle('whatsapp:prepare-pdf-attachment', async (_event, { filename, base64Pdf, waUrl }) => {
  try {
    const safeName = path.basename(String(filename || 'Report.pdf')).replace(/[<>:"/\\|?*]/g, '_');
    const downloadsDir = app.getPath('downloads');
    if (!fs.existsSync(downloadsDir)) {
      fs.mkdirSync(downloadsDir, { recursive: true });
    }
    const filePath = path.join(downloadsDir, safeName);
    const pdfBuffer = Buffer.from(String(base64Pdf || ''), 'base64');
    fs.writeFileSync(filePath, pdfBuffer);

    let clipboardCopied = false;
    if (process.platform === 'win32') {
      clipboardCopied = await new Promise((resolve) => {
        execFile(
          'powershell.exe',
          [
            '-STA',
            '-NoProfile',
            '-WindowStyle',
            'Hidden',
            '-Command',
            'Add-Type -AssemblyName System.Windows.Forms; $sc = New-Object System.Collections.Specialized.StringCollection; [void]$sc.Add($env:HOSPITALOS_PDF_FILE); [System.Windows.Forms.Clipboard]::SetFileDropList($sc)'
          ],
          {
            env: { ...process.env, HOSPITALOS_PDF_FILE: filePath },
            windowsHide: true,
            timeout: 4000
          },
          (err) => resolve(!err)
        );
      });
    }

    if (typeof waUrl === 'string' && /^https:\/\/(web\.whatsapp\.com|wa\.me)\//i.test(waUrl)) {
      await shell.openExternal(waUrl);
    }

    return { ok: true, filePath, clipboardCopied };
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to prepare PDF attachment' };
  }
});

const isDev = !app.isPackaged && (process.env.NODE_ENV === 'development' || process.argv.includes('--dev'));
let mainWindow = null;
let autoUpdater = null;

try {
  ({ autoUpdater } = require('electron-updater'));
} catch {
  autoUpdater = null;
}

function emitUpdateStatus(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('updater:status', payload);
  }
}

function setupAutoUpdater() {
  if (!autoUpdater || isDev || !app.isPackaged) {
    return;
  }

  // Automatically download updates in the background as soon as detected
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;

  autoUpdater.on('checking-for-update', () => {
    emitUpdateStatus({ status: 'checking', message: 'Checking for HospitalOS updates...' });
  });

  autoUpdater.on('update-available', (info) => {
    emitUpdateStatus({
      status: 'available',
      version: info?.version,
      message: `Version ${info?.version || 'latest'} is available.`
    });
  });

  autoUpdater.on('update-not-available', (info) => {
    emitUpdateStatus({
      status: 'not-available',
      version: info?.version,
      message: 'HospitalOS Desktop is up to date.'
    });
  });

  autoUpdater.on('download-progress', (progress) => {
    emitUpdateStatus({
      status: 'downloading',
      progress: Math.round(progress?.percent || 0),
      message: `Downloading update (${Math.round(progress?.percent || 0)}%)...`
    });
  });

  autoUpdater.on('update-downloaded', (info) => {
    emitUpdateStatus({
      status: 'downloaded',
      version: info?.version,
      progress: 100,
      message: `Version ${info?.version || 'latest'} ready to install.`
    });
  });

  autoUpdater.on('error', (err) => {
    emitUpdateStatus({
      status: 'error',
      message: err?.message || 'Auto-updater error.'
    });
  });
}

ipcMain.handle('updater:check', async () => {
  if (!autoUpdater || isDev || !app.isPackaged) {
    const devPayload = {
      status: 'dev-mode',
      version: app.getVersion(),
      message: 'Auto-updater runs on packaged signed releases.'
    };
    emitUpdateStatus(devPayload);
    return devPayload;
  }
  await autoUpdater.checkForUpdates();
  return { status: 'checking', version: app.getVersion() };
});

ipcMain.handle('updater:download', async () => {
  if (autoUpdater && app.isPackaged) {
    await autoUpdater.downloadUpdate();
  }
});

ipcMain.handle('updater:install', async () => {
  if (autoUpdater && app.isPackaged) {
    autoUpdater.quitAndInstall(false, true);
  }
});

ipcMain.handle('updater:set-channel', async (_event, channel) => {
  if (autoUpdater) {
    const normalized = String(channel || 'Production').toLowerCase();
    autoUpdater.allowPrerelease = normalized === 'staging' || normalized === 'development';
  }
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 880,
    minWidth: 1080,
    minHeight: 700,
    title: 'HospitalOS — Multi-Hospital Desktop Platform',
    backgroundColor: '#E5E8CE',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Ensure window is shown even if ready-to-show event takes longer
  setTimeout(() => {
    if (mainWindow && !mainWindow.isDestroyed() && !mainWindow.isVisible()) {
      mainWindow.show();
    }
  }, 1200);

  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  // Open external links safely in default system browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'allow' };
  });
}

app.whenReady().then(() => {
  setupAutoUpdater();
  createWindow();

  if (autoUpdater && !isDev && app.isPackaged) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch(() => {});
    }, 5000);
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
