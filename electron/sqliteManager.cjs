const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const initSqlJs = require('sql.js');

let SQLPromise = null;
function getSqlEngine() {
  if (!SQLPromise) {
    const wasmPath = path.join(path.dirname(require.resolve('sql.js')), 'sql-wasm.wasm');
    SQLPromise = initSqlJs({
      locateFile: () => wasmPath
    });
  }
  return SQLPromise;
}

function sanitizeTenantId(tenantId) {
  const clean = String(tenantId || '').trim();
  if (!clean || !/^[a-zA-Z0-9_-]{2,80}$/.test(clean)) {
    throw new Error(`INVALID_TENANT_ID: "${tenantId}"`);
  }
  return clean;
}

function deriveEncryptionKey(tenantId, masterSecret) {
  const secret = masterSecret || process.env.HOSPITALOS_LOCAL_KEY || `${process.platform}:${process.arch}:hospitalos-sqlite-v1`;
  return crypto.scryptSync(secret, `hospitalos:${tenantId}`, 32);
}

function encryptBuffer(plainBuf, key) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuf), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([Buffer.from('HOSQL1'), iv, tag, encrypted]);
}

function decryptBuffer(encBuf, key) {
  const magic = encBuf.subarray(0, 6).toString('utf8');
  if (magic !== 'HOSQL1') {
    throw new Error('CORRUPT_OR_UNENCRYPTED_SQLITE_FILE');
  }
  const iv = encBuf.subarray(6, 18);
  const tag = encBuf.subarray(18, 34);
  const ciphertext = encBuf.subarray(34);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

class TenantSqliteManager {
  constructor(baseDir, masterSecret) {
    this.baseDir = baseDir;
    this.tenantsDir = path.join(baseDir, 'tenants');
    this.masterSecret = masterSecret || null;
    this.activeTenantId = null;
    this.db = null;
    if (!fs.existsSync(this.tenantsDir)) {
      fs.mkdirSync(this.tenantsDir, { recursive: true });
    }
  }

  getDbFilePath(tenantId) {
    const safeId = sanitizeTenantId(tenantId);
    return path.join(this.tenantsDir, `${safeId}.sqlite.enc`);
  }

  async openTenant(tenantId) {
    const safeId = sanitizeTenantId(tenantId);
    if (this.activeTenantId === safeId && this.db) {
      return { tenantId: safeId, reopened: true };
    }

    if (this.db) {
      this.persist();
      this.db.close();
      this.db = null;
      this.activeTenantId = null;
    }

    const SQL = await getSqlEngine();
    const filePath = this.getDbFilePath(safeId);
    const key = deriveEncryptionKey(safeId, this.masterSecret);

    if (fs.existsSync(filePath)) {
      const encBuf = fs.readFileSync(filePath);
      const plainBuf = decryptBuffer(encBuf, key);
      this.db = new SQL.Database(new Uint8Array(plainBuf));
    } else {
      this.db = new SQL.Database();
    }

    this.activeTenantId = safeId;
    this._initSchema(safeId);
    this.persist();
    return { tenantId: safeId, reopened: false };
  }

  _initSchema(tenantId) {
    this.db.run(`
      CREATE TABLE IF NOT EXISTS tenant_meta (
        tenant_id TEXT PRIMARY KEY,
        created_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS tenant_config (
        key TEXT PRIMARY KEY,
        value_json TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE TABLE IF NOT EXISTS cached_records (
        collection TEXT NOT NULL,
        id TEXT NOT NULL,
        tenant_id TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (collection, id)
      );
      CREATE INDEX IF NOT EXISTS idx_cached_collection_updated
        ON cached_records(collection, updated_at DESC);
      CREATE TABLE IF NOT EXISTS sync_outbox (
        idempotency_key TEXT PRIMARY KEY,
        tenant_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        table_name TEXT NOT NULL,
        record_id TEXT NOT NULL,
        operation TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1,
        status TEXT NOT NULL DEFAULT 'pending',
        retry_count INTEGER NOT NULL DEFAULT 0,
        last_error TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_outbox_status_created
        ON sync_outbox(status, created_at ASC);
    `);

    const existing = this.db.exec('SELECT tenant_id FROM tenant_meta LIMIT 1');
    if (existing.length > 0 && existing[0].values.length > 0) {
      const boundTenant = existing[0].values[0][0];
      if (boundTenant !== tenantId) {
        throw new Error(`SECURITY_VIOLATION: DB bound to "${boundTenant}", requested "${tenantId}"`);
      }
    } else {
      this.db.run('INSERT INTO tenant_meta (tenant_id, created_at) VALUES (?, ?)', [tenantId, Date.now()]);
    }
  }

  _assertTenant(tenantId) {
    if (!this.db || !this.activeTenantId) {
      throw new Error('SQLITE_NOT_OPEN: No active tenant database');
    }
    if (tenantId && sanitizeTenantId(tenantId) !== this.activeTenantId) {
      throw new Error(`SECURITY_VIOLATION: Cross-tenant SQLite access denied (${tenantId} != ${this.activeTenantId})`);
    }
  }

  persist() {
    if (!this.db || !this.activeTenantId) return;
    const data = Buffer.from(this.db.export());
    const key = deriveEncryptionKey(this.activeTenantId, this.masterSecret);
    const enc = encryptBuffer(data, key);
    const target = this.getDbFilePath(this.activeTenantId);
    const tmp = `${target}.tmp`;
    fs.writeFileSync(tmp, enc, { mode: 0o600 });
    fs.renameSync(tmp, target);
  }

  putCollectionRecords(tenantId, collection, records) {
    this._assertTenant(tenantId);
    const now = Date.now();
    const stmt = this.db.prepare(`
      INSERT INTO cached_records (collection, id, tenant_id, payload_json, version, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(collection, id) DO UPDATE SET
        payload_json = excluded.payload_json,
        version = CASE WHEN excluded.version >= cached_records.version THEN excluded.version ELSE cached_records.version END,
        updated_at = excluded.updated_at
    `);
    try {
      this.db.run('BEGIN TRANSACTION');
      for (const rec of records || []) {
        if (!rec || !rec.id) continue;
        if (rec.tenantId && rec.tenantId !== this.activeTenantId) {
          throw new Error(`SECURITY_VIOLATION: Record tenantId "${rec.tenantId}" != "${this.activeTenantId}"`);
        }
        if (rec.tenant_id && rec.tenant_id !== this.activeTenantId) {
          throw new Error(`SECURITY_VIOLATION: Record tenant_id "${rec.tenant_id}" != "${this.activeTenantId}"`);
        }
        stmt.run([
          String(collection),
          String(rec.id),
          this.activeTenantId,
          JSON.stringify(rec),
          Number(rec.version || 1),
          now
        ]);
      }
      this.db.run('COMMIT');
    } catch (err) {
      try { this.db.run('ROLLBACK'); } catch {}
      throw err;
    } finally {
      stmt.free();
    }
    this.persist();
    return { count: (records || []).length };
  }

  getCollectionRecords(tenantId, collection, limit = 500, offset = 0) {
    this._assertTenant(tenantId);
    const res = this.db.exec(
      'SELECT payload_json FROM cached_records WHERE collection = ? AND tenant_id = ? ORDER BY updated_at DESC LIMIT ? OFFSET ?',
      [String(collection), this.activeTenantId, Number(limit), Number(offset)]
    );
    if (!res.length) return [];
    return res[0].values.map(row => JSON.parse(row[0]));
  }

  enqueueOutbox(tenantId, userId, tableName, recordId, operation, payload, idempotencyKey) {
    this._assertTenant(tenantId);
    if (payload && ((payload.tenant_id && payload.tenant_id !== this.activeTenantId) || (payload.tenantId && payload.tenantId !== this.activeTenantId))) {
      throw new Error('SECURITY_VIOLATION: Outbox payload tenant mismatch');
    }
    const now = Date.now();
    const key = idempotencyKey || `${this.activeTenantId}:${tableName}:${recordId}:${now}`;
    this.db.run(
      `INSERT INTO sync_outbox (idempotency_key, tenant_id, user_id, table_name, record_id, operation, payload_json, version, status, retry_count, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?, ?)
       ON CONFLICT(idempotency_key) DO UPDATE SET
         payload_json = excluded.payload_json,
         updated_at = excluded.updated_at`,
      [
        key,
        this.activeTenantId,
        String(userId || 'unknown'),
        String(tableName),
        String(recordId),
        String(operation || 'upsert'),
        JSON.stringify({ ...payload, tenant_id: this.activeTenantId, idempotency_key: key }),
        Number(payload?.version || 1),
        now,
        now
      ]
    );
    this.persist();
    return { idempotencyKey: key };
  }

  getPendingOutboxBatch(tenantId, limit = 25) {
    this._assertTenant(tenantId);
    const res = this.db.exec(
      `SELECT idempotency_key, tenant_id, user_id, table_name, record_id, operation, payload_json, version, retry_count
       FROM sync_outbox
       WHERE tenant_id = ? AND status IN ('pending', 'retry')
       ORDER BY created_at ASC
       LIMIT ?`,
      [this.activeTenantId, Number(limit)]
    );
    if (!res.length) return [];
    return res[0].values.map(r => ({
      idempotency_key: r[0],
      tenant_id: r[1],
      user_id: r[2],
      table_name: r[3],
      record_id: r[4],
      operation: r[5],
      payload: JSON.parse(r[6]),
      version: r[7],
      retry_count: r[8]
    }));
  }

  markOutboxSynced(tenantId, keys) {
    this._assertTenant(tenantId);
    if (!keys || keys.length === 0) return;
    const now = Date.now();
    const stmt = this.db.prepare(`UPDATE sync_outbox SET status = 'synced', updated_at = ? WHERE tenant_id = ? AND idempotency_key = ?`);
    try {
      this.db.run('BEGIN TRANSACTION');
      for (const k of keys) {
        stmt.run([now, this.activeTenantId, String(k)]);
      }
      this.db.run('COMMIT');
    } finally {
      stmt.free();
    }
    this.persist();
  }

  markOutboxFailed(tenantId, key, errorMessage) {
    this._assertTenant(tenantId);
    this.db.run(
      `UPDATE sync_outbox SET status = CASE WHEN retry_count >= 5 THEN 'dead_letter' ELSE 'retry' END, retry_count = retry_count + 1, last_error = ?, updated_at = ? WHERE tenant_id = ? AND idempotency_key = ?`,
      [String(errorMessage || 'Sync error'), Date.now(), this.activeTenantId, String(key)]
    );
    this.persist();
  }

  closeTenant(purgeCache = false) {
    const prevTenant = this.activeTenantId;
    if (this.db) {
      if (!purgeCache) this.persist();
      this.db.close();
      this.db = null;
    }
    this.activeTenantId = null;
    if (purgeCache && prevTenant) {
      const fp = this.getDbFilePath(prevTenant);
      if (fs.existsSync(fp)) fs.unlinkSync(fp);
    }
  }
}

module.exports = {
  TenantSqliteManager,
  sanitizeTenantId,
  encryptBuffer,
  decryptBuffer
};
