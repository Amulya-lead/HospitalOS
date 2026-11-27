import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { TenantSqliteManager, sanitizeTenantId } = require('../electron/sqliteManager.cjs');

async function runSecurityTests() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hospitalos-sec-'));
  const manager = new TenantSqliteManager(tmpDir, 'test-master-secret-32bytes');

  try {
    // 1. Per-tenant SQLite file isolation (Hospital A vs Hospital B)
    await manager.openTenant('hosp-alpha');
    manager.putCollectionRecords('hosp-alpha', 'patients', [
      { id: 'PT-A1', tenantId: 'hosp-alpha', name: 'Patient Alpha', diagnosis: 'Confidential A' }
    ]);
    const alphaPatients = manager.getCollectionRecords('hosp-alpha', 'patients');
    assert.equal(alphaPatients.length, 1);
    assert.equal(alphaPatients[0].name, 'Patient Alpha');

    // 2. Switching to Hospital B must NOT expose Hospital A records
    await manager.openTenant('hosp-beta');
    const betaPatients = manager.getCollectionRecords('hosp-beta', 'patients');
    assert.equal(betaPatients.length, 0, 'Hospital B must see zero Hospital A patients');

    // 3. Cross-tenant SQLite read/write attempt must throw SECURITY_VIOLATION
    assert.throws(
      () => manager.getCollectionRecords('hosp-alpha', 'patients'),
      /SECURITY_VIOLATION/
    );
    assert.throws(
      () => manager.putCollectionRecords('hosp-beta', 'patients', [{ id: 'PT-SPOOF', tenantId: 'hosp-alpha', name: 'Spoof' }]),
      /SECURITY_VIOLATION/
    );

    // 4. Outbox rejects cross-tenant payload tampering & preserves idempotency
    assert.throws(
      () => manager.enqueueOutbox('hosp-beta', 'usr-1', 'patients', 'PT-1', 'upsert', { id: 'PT-1', tenant_id: 'hosp-alpha' }),
      /SECURITY_VIOLATION/
    );
    const { idempotencyKey } = manager.enqueueOutbox(
      'hosp-beta',
      'usr-b1',
      'patients',
      'PT-B1',
      'upsert',
      { id: 'PT-B1', name: 'Beta Patient' },
      'hosp-beta:patients:PT-B1:v1'
    );
    manager.enqueueOutbox(
      'hosp-beta',
      'usr-b1',
      'patients',
      'PT-B1',
      'upsert',
      { id: 'PT-B1', name: 'Beta Patient Updated' },
      'hosp-beta:patients:PT-B1:v1'
    );
    const batch = manager.getPendingOutboxBatch('hosp-beta', 10);
    assert.equal(batch.length, 1, 'Duplicate idempotency_key must coalesce, not duplicate');
    assert.equal(batch[0].idempotency_key, idempotencyKey);
    assert.equal(batch[0].payload.tenant_id, 'hosp-beta');

    // 5. Encryption at rest: raw file must not contain plaintext patient name
    manager.persist();
    const encBytes = fs.readFileSync(manager.getDbFilePath('hosp-beta'));
    assert.equal(encBytes.subarray(0, 6).toString('utf8'), 'HOSQL1');
    assert.equal(encBytes.includes(Buffer.from('Beta Patient')), false, 'SQLite file on disk must be encrypted');

    // 6. Logout / purge closes handle and deletes cache when requested
    manager.closeTenant(true);
    assert.equal(fs.existsSync(manager.getDbFilePath('hosp-beta')), false, 'Purged tenant DB must be removed on logout');
    assert.throws(() => manager.getCollectionRecords('hosp-beta', 'patients'), /SQLITE_NOT_OPEN/);

    // 7. Tenant ID path traversal injection blocked
    assert.throws(() => sanitizeTenantId('../etc/passwd'), /INVALID_TENANT_ID/);

    // 8. Verify PostgreSQL hardening SQL contains required safeguards
    const sql = fs.readFileSync(path.resolve('supabase-multi-tenant-hardening.sql'), 'utf8');
    assert.match(sql, /REVOKE ALL ON TABLE public\.%I FROM anon/i);
    assert.match(sql, /prevent_tenant_id_mutation/i);
    assert.match(sql, /FOREIGN KEY \(tenant_id, patient_id\)/i);
    assert.match(sql, /DELETE FROM public\.system_events WHERE id = 'hospitalos_shared_db_v1'/i);

    console.log('ALL_SECURITY_ISOLATION_TESTS_PASSED (8/8)');
  } finally {
    manager.closeTenant(false);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runSecurityTests().catch((err) => {
  console.error('SECURITY_TEST_FAILED:', err);
  process.exit(1);
});
