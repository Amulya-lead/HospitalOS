import { Tenant, UserRole, TenantAccountStatus, SubscriptionPlan, DynamicFormField } from '../types';
import seedSharedDb from '../../data/hospitalos_shared_db.json';
import { pushSharedSnapshotToSupabase, fetchSharedSnapshotFromSupabase } from './supabase';
import { recordSuspiciousActivity } from './securityAudit';
import {
  loadStoredFormFields,
  saveStoredFormFields,
  STORAGE_KEY_DELETED_DYNAMIC_FIELDS,
  getDeletedDynamicFieldKeys,
  isDynamicFieldDeleted
} from './dynamicForms';

export type StaffAccountStatus = 'Active' | 'On Leave' | 'Suspended' | 'No More';

export interface LocalCredential {
  email: string;
  passwordHash: string;
  plainPassword?: string;
  role: UserRole;
  tenantId: string;
  name: string;
  department: string;
  phone?: string;
  address?: string;
  emergencyContact?: string;
  qualification?: string;
  status?: StaffAccountStatus;
  baseSalary?: number;
  leavesTaken?: number;
  leaveAllowance?: number;
  bonuses?: number;
  deductions?: number;
  bonusReason?: string;
  deductionReason?: string;
  salaryStatus?: 'Paid' | 'Pending';
}

// Enterprise Salted Hash Generator & Verifier for Local Accounts
export function hashLocalPassword(password: string, salt?: string): string {
  const cleanPass = (password || '').trim();
  const s = salt || Math.random().toString(36).substring(2, 10);
  let h1 = 0xdeadbeef ^ 0;
  let h2 = 0x41c6ce57 ^ 0;
  const combined = `${s}:${cleanPass}`;
  for (let i = 0; i < combined.length; i++) {
    const ch = combined.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const hex = (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0');
  return `v1$${s}$${hex}`;
}

export function verifyLocalPassword(
  password: string, 
  storedHashOrPlain: string, 
  storedPlain?: string
): boolean {
  if (!storedHashOrPlain && !storedPlain) return false;
  const cleanStored = (storedHashOrPlain || '').trim();
  const cleanPass = (password || '').trim();

  // 1. Exact match with stored plain password (if available)
  if (storedPlain && cleanPass === storedPlain.trim()) return true;

  // 2. Direct match with stored hash or raw password string (e.g. copied from admin portal)
  if (cleanStored === cleanPass) return true;

  // 3. Salted hash verification (standard password verification)
  if (cleanStored.startsWith('v1$')) {
    const parts = cleanStored.split('$');
    if (parts.length === 3) {
      const salt = parts[1];
      if (hashLocalPassword(cleanPass, salt) === cleanStored) {
        return true;
      }
    }
  }

  // 4. Fallback direct match for legacy plaintext accounts
  return cleanStored === cleanPass;
}

const LOCAL_CRED_STORAGE_KEY = 'hospital_local_credentials_v2';
const LOCAL_HOSPITALS_KEY = 'hospital_local_tenants_v2';
const LOCAL_HOSPITALS_INIT_KEY = 'hospital_tenants_initialized_v2';
const DELETED_HOSPITALS_KEY = 'hospital_deleted_tenants_v2';
const DELETED_CREDENTIALS_KEY = 'hospital_deleted_credentials_v1';

export function getDeletedCredentialEmails(): Set<string> {
  try {
    const raw = localStorage.getItem(DELETED_CREDENTIALS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return new Set(arr.map((e: string) => String(e).trim().toLowerCase()));
      }
    }
  } catch {}
  return new Set();
}

export function markCredentialAsDeleted(email: string): void {
  const deleted = getDeletedCredentialEmails();
  deleted.add(email.trim().toLowerCase());
  try {
    localStorage.setItem(DELETED_CREDENTIALS_KEY, JSON.stringify(Array.from(deleted)));
  } catch {}
}

export function unmarkCredentialAsDeleted(email: string): void {
  const deleted = getDeletedCredentialEmails();
  if (deleted.delete(email.trim().toLowerCase())) {
    try {
      localStorage.setItem(DELETED_CREDENTIALS_KEY, JSON.stringify(Array.from(deleted)));
    } catch {}
  }
}

export function getDeletedHospitalIds(): Set<string> {
  try {
    const raw = localStorage.getItem(DELETED_HOSPITALS_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        return new Set(arr.map((id: string) => String(id).trim().toLowerCase()));
      }
    }
  } catch {}
  return new Set();
}

export function markHospitalAsDeleted(tenantId: string): void {
  const deleted = getDeletedHospitalIds();
  deleted.add(tenantId.trim().toLowerCase());
  try {
    localStorage.setItem(DELETED_HOSPITALS_KEY, JSON.stringify(Array.from(deleted)));
  } catch {}
}

export interface NetworkReleaseInfo {
  version: string;
  releaseDate: string;
  releaseNotes: string;
  updatedModules: string[];
  dynamicFormFields?: DynamicFormField[];
  publishedBy: string;
  autoApply: boolean;
  targetHospitals: string;
}

const STORAGE_KEY_NETWORK_RELEASE = 'hospital_network_release_v2';

export const DEFAULT_NETWORK_RELEASE: NetworkReleaseInfo = {
  version: '1.1.0',
  releaseDate: '2026-11-25T12:00:00.000Z',
  releaseNotes: 'Continuous Real-Time Auto-Backups, Dynamic Forms Studio v2, Injection Formulary, Pharmacy Schemes & Multi-Hospital Fleet Over-The-Air Sync.',
  updatedModules: ['governance_customizer', 'dynamic_forms', 'pharmacy', 'injections', 'super_admin'],
  publishedBy: 'Platform Super Admin',
  autoApply: true,
  targetHospitals: 'ALL (10 Hospitals)'
};

export function getNetworkRelease(): NetworkReleaseInfo {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NETWORK_RELEASE);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version) return parsed;
    }
  } catch {}
  return DEFAULT_NETWORK_RELEASE;
}

export async function publishNetworkRelease(
  releaseUpdate: Partial<NetworkReleaseInfo>
): Promise<NetworkReleaseInfo> {
  const current = getNetworkRelease();
  const next: NetworkReleaseInfo = {
    ...current,
    ...releaseUpdate,
    releaseDate: new Date().toISOString(),
    publishedBy: releaseUpdate.publishedBy || 'Platform Super Admin'
  };

  try {
    localStorage.setItem(STORAGE_KEY_NETWORK_RELEASE, JSON.stringify(next));
  } catch {}

  // Broadcast to shared db and live windows
  await pushSharedDb(next.dynamicFormFields);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('hospitalos:network-update-received', { detail: next }));
  }
  return next;
}

// Single Real Initial Hospital Facility (Zero Mock Hospitals)
export const DEFAULT_LOCAL_HOSPITALS: Tenant[] = [
  {
    id: 'hosp-city-care',
    name: 'City Care Multispeciality Hospital',
    type: 'hospital',
    logo: '🏥',
    tagline: 'Autonomous Clinical Healthcare Network',
    licenseNumber: 'REG-CARE-8842',
    branches: [
      { id: 'br-main', name: 'Main Multi-Speciality Wing', city: 'Metropolis', beds: 0, activeDoctors: 0 }
    ],
    currentBranchId: 'br-main',
    abdmFacilityId: 'IN-CITYCARE-01',
    nabhAccredited: true,
    themeColor: '#1D3B23',
    subscriptionPlan: 'Enterprise',
    status: 'Active',
    releaseChannel: 'Production'
  }
];

export const PURGE_MOCK_HOSPITAL_IDS = new Set([
  'hosp-metro-health',
  'hosp-apex-heart',
  'hosp-fortis-care',
  'hosp-apollo-reg',
  'hosp-carewell',
  'hosp-sunshine',
  'hosp-lifeline',
  'hosp-prime-health',
  'hosp-global-med'
]);

// Default initial Primary Admin for the hospital (Only default admin; zero mock sector staff)
export const DEFAULT_LOCAL_CREDENTIALS: LocalCredential[] = [
  {
    email: 'admin@hospital.com',
    plainPassword: 'admin@123',
    passwordHash: hashLocalPassword('admin@123', 'adm7701'),
    role: 'admin',
    tenantId: 'hosp-city-care',
    name: 'Primary Hospital Administrator',
    department: 'Hospital Administration & Governance'
  }
];

const PURGE_MOCK_EMAILS = new Set([
  'doctor@hospital.com',
  'nurse@hospital.com',
  'staff@hospital.com',
  'reception@hospital.com',
  'pharmacy@hospital.com',
  'lab@hospital.com',
  'accounts@hospital.com'
]);

const LOCAL_CRED_SEEDED_KEY = 'hospitalos_local_creds_seeded_v2';

export function getLocalCredentials(): LocalCredential[] {
  let list: LocalCredential[] = [];
  try {
    const raw = localStorage.getItem(LOCAL_CRED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        list = parsed.filter(
          c => c && typeof c === 'object' && c.email &&
          !PURGE_MOCK_EMAILS.has(String(c.email).toLowerCase()) &&
          (!c.tenantId || !PURGE_MOCK_HOSPITAL_IDS.has(String(c.tenantId).toLowerCase()))
        );
      }
    }
  } catch { }

  const isSeeded = (() => {
    try { return localStorage.getItem(LOCAL_CRED_SEEDED_KEY) === 'true'; } catch { return false; }
  })();

  if (list.length === 0 || !isSeeded) {
    const seedList: LocalCredential[] = Array.isArray((seedSharedDb as any)?.credentials)
      ? ((seedSharedDb as any).credentials as LocalCredential[])
      : DEFAULT_LOCAL_CREDENTIALS;

    const existingMap = new Map<string, LocalCredential>();
    for (const c of list) {
      existingMap.set(String(c.email).trim().toLowerCase(), c);
    }

    for (const seed of seedList) {
      const em = String(seed.email || '').trim().toLowerCase();
      if (!em || PURGE_MOCK_EMAILS.has(em)) continue;
      if (seed.tenantId && PURGE_MOCK_HOSPITAL_IDS.has(String(seed.tenantId).toLowerCase())) continue;

      const seedPlain =
        seed.plainPassword ||
        (seed.passwordHash && !String(seed.passwordHash).startsWith('v1$') ? seed.passwordHash : undefined);

      const existing = existingMap.get(em);
      if (!existing) {
        existingMap.set(em, {
          ...seed,
          plainPassword: seedPlain,
          passwordHash: seed.passwordHash && String(seed.passwordHash).startsWith('v1$')
            ? seed.passwordHash
            : hashLocalPassword(seedPlain || 'admin@123')
        });
      } else if (!existing.plainPassword && seedPlain) {
        existing.plainPassword = seedPlain;
      }
    }

    if (existingMap.size === 0) {
      for (const def of DEFAULT_LOCAL_CREDENTIALS) {
        existingMap.set(def.email, def);
      }
    }

    list = Array.from(existingMap.values());
    try { localStorage.setItem(LOCAL_CRED_SEEDED_KEY, 'true'); } catch { }
    saveLocalCredentials(list);
  }

  const deletedIds = getDeletedHospitalIds();
  return list.filter(
    c => !PURGE_MOCK_EMAILS.has(String(c.email).toLowerCase()) &&
    (!c.tenantId || (!PURGE_MOCK_HOSPITAL_IDS.has(String(c.tenantId).toLowerCase()) && !deletedIds.has(String(c.tenantId).trim().toLowerCase())))
  );
}

export function saveLocalCredentials(creds: LocalCredential[]): void {
  try {
    // Never persist plaintext passwords on disk or shared snapshots
    const sanitized = creds.map(({ plainPassword: _omit, ...c }) => ({
      ...c,
      passwordHash: (c.passwordHash || '').startsWith('v1$')
        ? c.passwordHash
        : hashLocalPassword(c.passwordHash || '')
    }));
    localStorage.setItem(LOCAL_CRED_STORAGE_KEY, JSON.stringify(sanitized));
  } catch { }
  pushSharedDb();
}

let isSyncing = false;

export async function syncSharedDb(): Promise<{ synced: boolean; source?: string }> {
  if (isSyncing) return { synced: false };
  isSyncing = true;
  try {
    let localRemoteData: {
      hospitals?: Tenant[];
      credentials?: LocalCredential[];
      deletedHospitalIds?: string[];
      deletedCredentialEmails?: string[];
      deletedDynamicFieldKeys?: string[];
      dynamicFormFields?: DynamicFormField[];
      networkRelease?: NetworkReleaseInfo;
      updatedAt?: number;
    } | null = null;

    // 1. If running inside Electron desktop app
    if (typeof window !== 'undefined' && window.hospitalDesktop?.readSharedDb) {
      localRemoteData = await window.hospitalDesktop.readSharedDb();
    } else if (typeof window !== 'undefined') {
      // 2. If running inside browser (Admin Portal or dev web app)
      try {
        const res = await fetch('/api/shared-db');
        if (res.ok) {
          const json = await res.json();
          if (json && (json.hospitals || json.credentials || json.deletedHospitalIds || json.dynamicFormFields || json.deletedDynamicFieldKeys)) {
            localRemoteData = json;
          }
        }
      } catch {}
    }

    // 3. Fetch latest cross-laptop snapshot from Supabase Cloud
    let cloudData: any = null;
    try {
      cloudData = await fetchSharedSnapshotFromSupabase();
    } catch {}

    let remoteData = localRemoteData;
    if (cloudData && (cloudData.hospitals || cloudData.credentials)) {
      const localTs = Number(localRemoteData?.updatedAt || 0);
      const cloudTs = Number(cloudData?.updatedAt || 0);
      if (!localRemoteData || cloudTs >= localTs) {
        remoteData = cloudData;
      }
    }

    if (remoteData) {
      if (Array.isArray(remoteData.deletedHospitalIds)) {
        try { localStorage.setItem(DELETED_HOSPITALS_KEY, JSON.stringify(remoteData.deletedHospitalIds)); } catch {}
      }
      if (Array.isArray(remoteData.deletedDynamicFieldKeys)) {
        try {
          const localDeleted = getDeletedDynamicFieldKeys();
          remoteData.deletedDynamicFieldKeys.forEach(k => localDeleted.add(String(k).toLowerCase().trim()));
          localStorage.setItem(STORAGE_KEY_DELETED_DYNAMIC_FIELDS, JSON.stringify(Array.from(localDeleted)));
        } catch {}
      }
      if (Array.isArray(remoteData.hospitals)) {
        try {
          localStorage.setItem(LOCAL_HOSPITALS_KEY, JSON.stringify(remoteData.hospitals));
          localStorage.setItem(LOCAL_HOSPITALS_INIT_KEY, 'true');
        } catch {}
      }
      if (Array.isArray(remoteData.deletedCredentialEmails)) {
        try {
          const localDelCreds = getDeletedCredentialEmails();
          remoteData.deletedCredentialEmails.forEach((em: string) => localDelCreds.add(String(em).trim().toLowerCase()));
          localStorage.setItem(DELETED_CREDENTIALS_KEY, JSON.stringify(Array.from(localDelCreds)));
        } catch {}
      }
      if (Array.isArray(remoteData.credentials)) {
        try {
          const deletedHospIds = getDeletedHospitalIds();
          const deletedCredEmails = getDeletedCredentialEmails();
          const seedList: LocalCredential[] = Array.isArray((seedSharedDb as any)?.credentials)
            ? ((seedSharedDb as any).credentials as LocalCredential[])
            : DEFAULT_LOCAL_CREDENTIALS;
          const seedMap = new Map<string, LocalCredential>();
          for (const s of seedList) {
            if (s.email) seedMap.set(String(s.email).trim().toLowerCase(), s);
          }

          // Preserve any locally created credentials not yet in remoteData
          const mergedCredMap = new Map<string, LocalCredential>();
          try {
            const existingRaw = localStorage.getItem(LOCAL_CRED_STORAGE_KEY);
            if (existingRaw) {
              const existingParsed = JSON.parse(existingRaw);
              if (Array.isArray(existingParsed)) {
                for (const ec of existingParsed) {
                  const em = String(ec?.email || '').trim().toLowerCase();
                  const tid = String(ec?.tenantId || '').trim().toLowerCase();
                  if (!em || deletedCredEmails.has(em) || PURGE_MOCK_EMAILS.has(em)) continue;
                  if (tid && (deletedHospIds.has(tid) || PURGE_MOCK_HOSPITAL_IDS.has(tid))) continue;
                  mergedCredMap.set(em, ec);
                }
              }
            }
          } catch {}

          for (const c of remoteData.credentials) {
            const em = String(c?.email || '').trim().toLowerCase();
            const tid = String(c?.tenantId || '').trim().toLowerCase();
            if (!em || deletedCredEmails.has(em) || PURGE_MOCK_EMAILS.has(em)) continue;
            if (tid && (deletedHospIds.has(tid) || PURGE_MOCK_HOSPITAL_IDS.has(tid))) continue;

            const existingLocal = mergedCredMap.get(em);
            const seed = seedMap.get(em);
            const seedPlain =
              seed?.plainPassword ||
              (seed?.passwordHash && !String(seed.passwordHash).startsWith('v1$') ? seed.passwordHash : undefined);
            const resolvedPlain = c.plainPassword || existingLocal?.plainPassword || seedPlain;

            mergedCredMap.set(em, {
              ...existingLocal,
              ...c,
              ...(resolvedPlain ? { plainPassword: resolvedPlain } : {})
            });
          }

          localStorage.setItem(LOCAL_CRED_STORAGE_KEY, JSON.stringify(Array.from(mergedCredMap.values())));
        } catch {}
      }
      if (Array.isArray(remoteData.dynamicFormFields)) {
        try {
          const cleanFields = remoteData.dynamicFormFields.filter(f => f.isSystemDefault || !isDynamicFieldDeleted(f));
          saveStoredFormFields(cleanFields);
        } catch {}
      }
      if (remoteData.networkRelease && remoteData.networkRelease.version) {
        try {
          const localRel = getNetworkRelease();
          if (remoteData.networkRelease.version !== localRel.version || remoteData.networkRelease.releaseDate > localRel.releaseDate) {
            localStorage.setItem(STORAGE_KEY_NETWORK_RELEASE, JSON.stringify(remoteData.networkRelease));
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('hospitalos:network-update-received', { detail: remoteData.networkRelease }));
            }
          }
        } catch {}
      }
      return { synced: true, source: typeof window !== 'undefined' && window.hospitalDesktop ? 'desktop-ipc' : 'web-api' };
    }
  } catch (err) {
    console.error('syncSharedDb error:', err);
  } finally {
    isSyncing = false;
  }
  return { synced: false };
}

export async function pushSharedDb(overrideFields?: DynamicFormField[]): Promise<void> {
  try {
    const hospitals = getLocalHospitals();
    const credentials = getLocalCredentials();
    const deletedHospitalIds = Array.from(getDeletedHospitalIds());
    const deletedCredentialEmails = Array.from(getDeletedCredentialEmails());
    const deletedDynamicFieldKeys = Array.from(getDeletedDynamicFieldKeys());

    let dynamicFormFields: DynamicFormField[] = [];
    if (overrideFields && Array.isArray(overrideFields)) {
      dynamicFormFields = overrideFields;
    } else {
      try {
        dynamicFormFields = loadStoredFormFields();
      } catch {}
    }
    // Filter out deleted dynamic fields before sending payload
    dynamicFormFields = dynamicFormFields.filter(f => f.isSystemDefault || !isDynamicFieldDeleted(f));

    const networkRelease = getNetworkRelease();
    const payload = {
      hospitals,
      credentials,
      deletedHospitalIds,
      deletedCredentialEmails,
      deletedDynamicFieldKeys,
      dynamicFormFields,
      networkRelease,
      updatedAt: Date.now()
    };

    if (typeof window !== 'undefined' && window.hospitalDesktop?.writeSharedDb) {
      await window.hospitalDesktop.writeSharedDb(payload);
    } else if (typeof window !== 'undefined') {
      try {
        await fetch('/api/shared-db', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
      } catch {}
    }

    // Push snapshot to Supabase Cloud so all laptops & portals stay synced
    await pushSharedSnapshotToSupabase(payload);
  } catch (err) {
    console.error('pushSharedDb error:', err);
  }
}

export function getLocalHospitals(): Tenant[] {
  const deletedIds = getDeletedHospitalIds();
  let list: Tenant[] = [];

  try {
    const raw = localStorage.getItem(LOCAL_HOSPITALS_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        list = parsed.filter(
          h => h && typeof h === 'object' && h.id &&
          !deletedIds.has(String(h.id).trim().toLowerCase()) &&
          !PURGE_MOCK_HOSPITAL_IDS.has(String(h.id).trim().toLowerCase())
        );
      }
    }
  } catch { }

  if (list.length === 0) {
    list = DEFAULT_LOCAL_HOSPITALS.filter(
      h => !deletedIds.has(String(h.id).trim().toLowerCase()) &&
      !PURGE_MOCK_HOSPITAL_IDS.has(String(h.id).trim().toLowerCase())
    );
  }

  try {
    localStorage.setItem(LOCAL_HOSPITALS_KEY, JSON.stringify(list));
    localStorage.setItem(LOCAL_HOSPITALS_INIT_KEY, 'true');
  } catch {}

  return list;
}

export function saveLocalHospitals(hospitals: Tenant[]): void {
  try {
    localStorage.setItem(LOCAL_HOSPITALS_KEY, JSON.stringify(hospitals));
  } catch { }
  pushSharedDb();
}

export function addLocalHospital(hospital: Partial<Tenant>): Tenant {
  const current = getLocalHospitals();
  const id = hospital.id || `hosp-${Date.now().toString(36)}`;
  const newTenant: Tenant = {
    id,
    name: hospital.name?.trim() || 'New Registered Hospital',
    type: hospital.type || 'hospital',
    logo: hospital.logo || '🏥',
    tagline: hospital.tagline || 'Autonomous Clinical Healthcare Facility',
    licenseNumber: hospital.licenseNumber || `REG-${Math.floor(1000 + Math.random() * 9000)}`,
    branches: hospital.branches || [{ id: `br-${id}`, name: 'Main Wing', city: 'Metropolis', beds: 0, activeDoctors: 0 }],
    currentBranchId: hospital.currentBranchId || `br-${id}`,
    abdmFacilityId: hospital.abdmFacilityId || `IN-${id.toUpperCase()}`,
    nabhAccredited: Boolean(hospital.nabhAccredited),
    themeColor: hospital.themeColor || '#1D3B23',
    subscriptionPlan: hospital.subscriptionPlan || 'Enterprise',
    status: hospital.status || 'Active',
    releaseChannel: hospital.releaseChannel || 'Production'
  };

  const filtered = current.filter(h => h.id !== newTenant.id && h.name.toLowerCase() !== newTenant.name.toLowerCase());
  filtered.push(newTenant);
  saveLocalHospitals(filtered);
  return newTenant;
}

export function updateLocalHospital(
  tenantId: string,
  updates: Partial<Tenant>,
  adminUpdates?: { email?: string; name?: string; password?: string }
): Tenant | null {
  const current = getLocalHospitals();
  const idx = current.findIndex(h => h.id === tenantId);
  if (idx === -1) return null;

  const existing = current[idx];
  const updatedBranches = updates.branches
    ? updates.branches
    : existing.branches;

  const updatedTenant: Tenant = {
    ...existing,
    ...updates,
    id: existing.id, // Immutable ID
    branches: updatedBranches
  };

  current[idx] = updatedTenant;
  saveLocalHospitals(current);

  // If Primary Administrator credentials need updating
  if (adminUpdates && (adminUpdates.email || adminUpdates.name || adminUpdates.password)) {
    const creds = getLocalCredentials();
    const adminCred = creds.find(c => c.tenantId === tenantId && c.role === 'admin');

    if (adminCred) {
      if (adminUpdates.name?.trim()) {
        adminCred.name = adminUpdates.name.trim();
      }
      if (adminUpdates.email?.trim()) {
        adminCred.email = adminUpdates.email.trim().toLowerCase();
      }
      if (adminUpdates.password?.trim()) {
        adminCred.plainPassword = adminUpdates.password.trim();
        adminCred.passwordHash = hashLocalPassword(adminUpdates.password.trim());
      }
      saveLocalCredentials(creds);
    } else if (adminUpdates.email?.trim()) {
      const newAdmin: LocalCredential = {
        email: adminUpdates.email.trim().toLowerCase(),
        name: adminUpdates.name?.trim() || `${updatedTenant.name} Administrator`,
        role: 'admin',
        tenantId,
        department: 'Hospital Administration & Governance',
        plainPassword: adminUpdates.password?.trim() || 'admin@123',
        passwordHash: hashLocalPassword(adminUpdates.password?.trim() || 'admin@123')
      };
      addLocalCredential(newAdmin);
    }
  }

  return updatedTenant;
}

export function addLocalCredential(cred: LocalCredential): void {
  unmarkCredentialAsDeleted(cred.email);
  const current = getLocalCredentials();
  const filtered = current.filter(c => c.email.toLowerCase() !== cred.email.toLowerCase());
  const rawSecret = cred.passwordHash || cred.plainPassword || '';
  const { plainPassword: _omit, ...rest } = cred;
  const toSave: LocalCredential = {
    ...rest,
    status: rest.status || 'Active',
    passwordHash: rawSecret.startsWith('v1$')
      ? rawSecret
      : hashLocalPassword(rawSecret)
  };
  filtered.push(toSave);
  saveLocalCredentials(filtered);
}

export function updateLocalCredential(
  email: string,
  updates: Partial<LocalCredential>
): boolean {
  const creds = getLocalCredentials();
  const idx = creds.findIndex(c => c.email.toLowerCase() === email.trim().toLowerCase());
  if (idx >= 0) {
    const { plainPassword: _omit, ...cleanUpdates } = updates;
    if (cleanUpdates.passwordHash && !cleanUpdates.passwordHash.startsWith('v1$')) {
      cleanUpdates.passwordHash = hashLocalPassword(cleanUpdates.passwordHash);
    }
    if (cleanUpdates.email) {
      cleanUpdates.email = cleanUpdates.email.trim().toLowerCase();
      unmarkCredentialAsDeleted(cleanUpdates.email);
    }
    creds[idx] = { ...creds[idx], ...cleanUpdates };
    delete creds[idx].plainPassword;
    saveLocalCredentials(creds);
    return true;
  }
  return false;
}

export function getHospitalCredentials(tenantId: string): LocalCredential[] {
  const all = getLocalCredentials();
  return all.filter(c => c.tenantId === tenantId);
}

export function deleteLocalCredential(email: string): void {
  markCredentialAsDeleted(email);
  const current = getLocalCredentials();
  const filtered = current.filter(c => c.email.toLowerCase() !== email.toLowerCase());
  saveLocalCredentials(filtered);
}

export function resetLocalUserPassword(email: string, newPassword: string): boolean {
  const creds = getLocalCredentials();
  const found = creds.find(c => c.email.toLowerCase() === email.trim().toLowerCase());
  if (found) {
    delete found.plainPassword;
    found.passwordHash = hashLocalPassword(newPassword);
    saveLocalCredentials(creds);
    return true;
  }
  return false;
}

export function authenticateLocalUser(
  email: string,
  pass: string,
  hospitalIdentifier?: string
): { success: boolean; user?: LocalCredential; error?: string } {
  const cleanEmail = email.trim().toLowerCase();
  const cleanPass = pass.trim();
  const creds = getLocalCredentials();
  const found = creds.find(c => c.email.toLowerCase() === cleanEmail);

  if (!found) {
    // Check if the user entered a hospital identifier that was deleted
    const deletedIds = getDeletedHospitalIds();
    if (hospitalIdentifier && deletedIds.has(hospitalIdentifier.trim().toLowerCase())) {
      return {
        success: false,
        error: 'This hospital account is no more. It has been permanently deleted by Platform Administration.'
      };
    }
    return {
      success: false,
      error: 'Account not registered or this hospital account is no more.'
    };
  }

  const isPasswordMatch = verifyLocalPassword(cleanPass, found.passwordHash || '', found.plainPassword);

  if (!isPasswordMatch) {
    if (found.tenantId) {
      recordSuspiciousActivity({
        tenantId: found.tenantId,
        actor: cleanEmail,
        severity: 'Medium',
        reason: `Failed login attempt with incorrect password for ${cleanEmail}`
      });
    }
    return { success: false, error: 'Incorrect password for this account.' };
  }

  // Enforce employee account status (No More / Suspended)
  if (found.status === 'No More') {
    if (found.tenantId) {
      recordSuspiciousActivity({
        tenantId: found.tenantId,
        actor: cleanEmail,
        severity: 'High',
        reason: `Blocked login attempt by former/inactive employee (${cleanEmail})`
      });
    }
    return {
      success: false,
      error: 'Access Denied: This employee is no longer with the hospital.'
    };
  }
  if (found.status === 'Suspended') {
    if (found.tenantId) {
      recordSuspiciousActivity({
        tenantId: found.tenantId,
        actor: cleanEmail,
        severity: 'High',
        reason: `Blocked login attempt on suspended employee account (${cleanEmail})`
      });
    }
    return {
      success: false,
      error: 'Access Suspended: This employee account has been suspended by Hospital Administration.'
    };
  }

  // Transparent security upgrade: upgrade legacy plaintext to salted hash & strip plainPassword
  if (!found.passwordHash.startsWith('v1$') || found.plainPassword) {
    delete found.plainPassword;
    if (!found.passwordHash.startsWith('v1$')) {
      found.passwordHash = hashLocalPassword(cleanPass);
    }
    saveLocalCredentials(creds);
  }

  // Check if hospital is deleted or suspended
  if (found.tenantId) {
    const deletedIds = getDeletedHospitalIds();
    const hospitals = getLocalHospitals();
    const hosp = hospitals.find(h => h.id === found.tenantId);
    if (deletedIds.has(found.tenantId.trim().toLowerCase()) || !hosp) {
      return {
        success: false,
        error: 'This hospital account is no more. It has been permanently deleted by Platform Administration.'
      };
    }
    if (String(hosp.status).toLowerCase() === 'suspended') {
      recordSuspiciousActivity({
        tenantId: hosp.id,
        actor: cleanEmail,
        severity: 'Critical',
        reason: `Attempted login to suspended hospital (${hosp.name}) by ${cleanEmail}`
      });
      return {
        success: false,
        error: `This hospital is suspended (${hosp.name}). All credentials are blocked by Platform Administration.`
      };
    }
  }

  // Validate hospital tenancy if specified
  if (hospitalIdentifier) {
    const cleanHosp = hospitalIdentifier.trim().toLowerCase();
    const hospitals = getLocalHospitals();
    const matchedHosp = hospitals.find(
      h => h.id.toLowerCase() === cleanHosp || h.name.toLowerCase() === cleanHosp
    );
    if (matchedHosp && found.tenantId && found.tenantId !== matchedHosp.id) {
      recordSuspiciousActivity({
        tenantId: matchedHosp.id,
        actor: cleanEmail,
        severity: 'Critical',
        reason: `Cross-hospital login attempt: ${cleanEmail} (belongs to ${found.tenantId}) tried accessing ${matchedHosp.name}`
      });
      return {
        success: false,
        error: `Access Denied: This credential belongs to another hospital facility.`
      };
    }
  }

  return { success: true, user: found };
}

export function updateHospitalStatus(tenantId: string, status: TenantAccountStatus): boolean {
  const hospitals = getLocalHospitals();
  const target = hospitals.find(h => h.id === tenantId);
  if (target) {
    target.status = status;
    saveLocalHospitals(hospitals);
    return true;
  }
  return false;
}

export function updateHospitalPlan(tenantId: string, plan: SubscriptionPlan): boolean {
  const hospitals = getLocalHospitals();
  const target = hospitals.find(h => h.id === tenantId);
  if (target) {
    target.subscriptionPlan = plan;
    saveLocalHospitals(hospitals);
    return true;
  }
  return false;
}

export function deleteLocalHospital(tenantId: string): void {
  const cleanId = tenantId.trim().toLowerCase();
  markHospitalAsDeleted(cleanId);

  // 1. Filter out of LOCAL_HOSPITALS_KEY
  let currentList: Tenant[] = [];
  try {
    const raw = localStorage.getItem(LOCAL_HOSPITALS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) currentList = parsed;
    }
  } catch {}

  const remaining = currentList.filter(h => h && String(h.id).trim().toLowerCase() !== cleanId);
  saveLocalHospitals(remaining);

  // Mark initialized so an empty list remains empty
  try {
    localStorage.setItem(LOCAL_HOSPITALS_INIT_KEY, 'true');
  } catch {}

  // 2. Filter out of legacy keys if present
  try {
    const legacy = localStorage.getItem('hospital_tenants');
    if (legacy) {
      const parsedLegacy = JSON.parse(legacy);
      if (Array.isArray(parsedLegacy)) {
        const cleanedLegacy = parsedLegacy.filter((h: any) => h && String(h.id).trim().toLowerCase() !== cleanId);
        localStorage.setItem('hospital_tenants', JSON.stringify(cleanedLegacy));
      }
    }
  } catch {}

  // 3. Delete all credentials associated with this hospital
  const creds = getLocalCredentials().filter(c => String(c.tenantId).trim().toLowerCase() !== cleanId);
  saveLocalCredentials(creds);

  // 4. Clean up any tenant-scoped storage keys
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.toLowerCase().includes(cleanId)) {
        toRemove.push(k);
      }
    }
    toRemove.forEach(k => localStorage.removeItem(k));
  } catch {}
}
