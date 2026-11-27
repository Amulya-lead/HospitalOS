import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { 
  Patient, 
  StaffEmployee, 
  Bed, 
  PharmacyItem, 
  BillingInvoice, 
  Tenant, 
  SystemEventLog,
  Doctor,
  LabTestOrder,
  EquipmentExpense,
  HospitalMember,
  AuditLogEntry,
  UserRole,
  SubscriptionPlan,
  TenantAccountStatus,
  ReleaseChannel
} from '../types';

export const DEFAULT_SUPABASE_URL = 'https://wydwcfekefpptjcrfija.supabase.co';

export const getSupabaseConfig = () => {
  const metaEnv = (import.meta as any).env || {};
  const envUrl = metaEnv.VITE_SUPABASE_URL as string | undefined;
  const envKey = metaEnv.VITE_SUPABASE_ANON_KEY as string | undefined;

  const storedUrl = localStorage.getItem('hospital_supabase_url');
  const storedKey = localStorage.getItem('hospital_supabase_key');

  const url = storedUrl || envUrl || DEFAULT_SUPABASE_URL;
  const anonKey = storedKey || envKey || '';

  return { url, anonKey, isConfigured: Boolean(url && anonKey) };
};

export const setSupabaseAnonKey = (key: string, url?: string) => {
  if (key) {
    localStorage.setItem('hospital_supabase_key', key.trim());
  } else {
    localStorage.removeItem('hospital_supabase_key');
  }
  if (url) {
    localStorage.setItem('hospital_supabase_url', url.trim());
  }
};

let cachedClient: SupabaseClient | null = null;
let lastClientKey = '';

export const getSupabaseClient = (): SupabaseClient | null => {
  const { url, anonKey, isConfigured } = getSupabaseConfig();
  if (!isConfigured) return null;

  const currentSignature = `${url}:${anonKey}`;
  if (cachedClient && lastClientKey === currentSignature) {
    return cachedClient;
  }

  try {
    cachedClient = createClient(url, anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    });
    lastClientKey = currentSignature;
    return cachedClient;
  } catch (err) {
    console.error('Failed to initialize Supabase client:', err);
    return null;
  }
};

// ============================================================================
// Scalability & Performance Engine:
// 1. In-Memory TTL Cache (prevents duplicate network roundtrips)
// 2. Request Queue & Concurrency Limiter (prevents 429 / 503 Server Busy)
// 3. Non-blocking Background Sync (UI never gets stuck in the middle)
// ============================================================================

interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

const memoryCache = new Map<string, CacheEntry<any>>();
const inFlightRequests = new Map<string, Promise<any>>();
const MAX_CACHE_ENTRIES = 50; // Strict memory bound for multi-tenant usage
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes fresh cache (avoids repeat requests on tab navigation)
const CACHE_STALE_TTL_MS = 15 * 60 * 1000; // Up to 15 minutes Stale-While-Revalidate

function getFromCache<T>(key: string): { data: T; isStale: boolean } | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  const age = Date.now() - entry.timestamp;
  if (age > CACHE_STALE_TTL_MS) {
    memoryCache.delete(key);
    return null;
  }
  // LRU touch: move to end of Map
  memoryCache.delete(key);
  memoryCache.set(key, entry);
  return {
    data: entry.data,
    isStale: age > CACHE_TTL_MS
  };
}

function setInCache<T>(key: string, data: T): void {
  if (memoryCache.has(key)) {
    memoryCache.delete(key);
  } else if (memoryCache.size >= MAX_CACHE_ENTRIES) {
    // Evict oldest LRU entry to keep memory strictly bounded
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) {
      memoryCache.delete(oldestKey);
    }
  }
  memoryCache.set(key, { data, timestamp: Date.now() });
}

function invalidateCachePrefix(prefix: string): void {
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }
}

// Enterprise Write Buffer & Backpressure Queue (Max 2 concurrent, auto-retry with exponential backoff)
interface QueuedTask {
  fn: () => Promise<void>;
  retries: number;
  maxRetries: number;
}

class BackgroundSyncQueue {
  private queue: QueuedTask[] = [];
  private activeCount = 0;
  private readonly maxConcurrent = 2;

  enqueue(fn: () => Promise<void>, maxRetries = 3) {
    this.queue.push({ fn, retries: 0, maxRetries });
    this.processNext();
  }

  private async processNext() {
    if (this.activeCount >= this.maxConcurrent || this.queue.length === 0) {
      return;
    }

    const item = this.queue.shift();
    if (!item) return;

    this.activeCount++;
    try {
      await item.fn();
    } catch (err: any) {
      const isRateLimitOrNetwork = 
        err?.status === 429 || 
        err?.status === 503 || 
        err?.message?.includes('Failed to fetch') ||
        err?.message?.includes('network');

      if (isRateLimitOrNetwork && item.retries < item.maxRetries) {
        item.retries++;
        const backoffDelay = Math.min(1000 * Math.pow(2, item.retries), 6000) + Math.random() * 200;
        console.warn(`[SyncQueue] Backpressure retry in ${Math.round(backoffDelay)}ms (${item.retries}/${item.maxRetries})...`);
        setTimeout(() => {
          this.queue.push(item);
          this.processNext();
        }, backoffDelay);
      } else {
        console.warn('[SyncQueue] Gracefully absorbed sync error (local state preserved):', err?.message || err);
      }
    } finally {
      this.activeCount--;
      setTimeout(() => this.processNext(), 80);
    }
  }
}

const backgroundQueue = new BackgroundSyncQueue();

// Persistent Outbox Storage Key for Cross-Session & Offline Resilience
const PERSISTENT_OUTBOX_STORAGE_KEY = 'hospital_persistent_sync_outbox';

function loadPersistedOutbox(): Map<string, Map<string, any>> {
  const buffers = new Map<string, Map<string, any>>();
  try {
    if (typeof localStorage === 'undefined') return buffers;
    const raw = localStorage.getItem(PERSISTENT_OUTBOX_STORAGE_KEY);
    if (raw) {
      const parsed: Record<string, Record<string, any>> = JSON.parse(raw);
      for (const [table, rows] of Object.entries(parsed)) {
        const tableMap = new Map<string, any>();
        for (const [id, payload] of Object.entries(rows)) {
          tableMap.set(id, payload);
        }
        if (tableMap.size > 0) buffers.set(table, tableMap);
      }
    }
  } catch (err) {
    console.warn('[SyncOutbox] Failed to load persisted outbox:', err);
  }
  return buffers;
}

function persistOutboxBuffers(buffers: Map<string, Map<string, any>>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const serializable: Record<string, Record<string, any>> = {};
    for (const [table, tableMap] of buffers.entries()) {
      if (tableMap.size > 0) {
        serializable[table] = {};
        for (const [id, payload] of tableMap.entries()) {
          serializable[table][id] = payload;
        }
      }
    }
    localStorage.setItem(PERSISTENT_OUTBOX_STORAGE_KEY, JSON.stringify(serializable));
  } catch (err) {
    console.warn('[SyncOutbox] Failed to persist outbox:', err);
  }
}

function removeFromPersistedOutbox(table: string, ids: string[]): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(PERSISTENT_OUTBOX_STORAGE_KEY);
    if (!raw) return;
    const parsed: Record<string, Record<string, any>> = JSON.parse(raw);
    if (parsed[table]) {
      for (const id of ids) {
        delete parsed[table][id];
      }
      if (Object.keys(parsed[table]).length === 0) {
        delete parsed[table];
      }
      localStorage.setItem(PERSISTENT_OUTBOX_STORAGE_KEY, JSON.stringify(parsed));
    }
  } catch {}
}

// Enterprise Persistent Write Coalescing Engine:
// Survived restarts and crashes by saving mutations to persistent storage immediately.
class BatchWriteBuffer {
  private buffers: Map<string, Map<string, any>>;
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly flushDelayMs = 1500;
  private readonly maxBatchSize = 25;

  constructor() {
    this.buffers = loadPersistedOutbox();
    // If pending mutations were recovered from previous run, trigger flush when network is available
    if (this.buffers.size > 0) {
      setTimeout(() => this.flushAll(), 3000);
    }
  }

  enqueueRow(table: string, rowId: string, payload: Record<string, any>) {
    let tableMap = this.buffers.get(table);
    if (!tableMap) {
      tableMap = new Map<string, any>();
      this.buffers.set(table, tableMap);
    }
    const enrichedPayload = {
      ...payload,
      idempotency_key: payload.idempotency_key || `${table}:${payload.tenant_id || 'unknown'}:${rowId}:${Date.now()}`
    };
    // Coalesce: latest payload overwrites older pending update for same ID
    tableMap.set(rowId, enrichedPayload);
    persistOutboxBuffers(this.buffers);

    if (tableMap.size >= this.maxBatchSize) {
      this.flushTable(table);
      return;
    }

    if (!this.timers.has(table)) {
      const timer = setTimeout(() => {
        this.timers.delete(table);
        this.flushTable(table);
      }, this.flushDelayMs);
      this.timers.set(table, timer);
    }
  }

  flushTable(table: string) {
    const existingTimer = this.timers.get(table);
    if (existingTimer) {
      clearTimeout(existingTimer);
      this.timers.delete(table);
    }

    const tableMap = this.buffers.get(table);
    if (!tableMap || tableMap.size === 0) return;

    const rows = Array.from(tableMap.values());
    tableMap.clear();
    persistOutboxBuffers(this.buffers);

    // Split into chunks of maxBatchSize and push through rate-smoothed queue
    for (let i = 0; i < rows.length; i += this.maxBatchSize) {
      const chunk = rows.slice(i, i + this.maxBatchSize);
      backgroundQueue.enqueue(async () => {
        const client = getSupabaseClient();
        if (!client) return;
        const { error } = await client.from(table).upsert(chunk);
        if (error) {
          // If error is Row Level Security violation (42501) or 401/403, do not loop infinitely
          if (error.code === '42501' || (error as any).status === 401 || (error as any).status === 403) {
            console.warn(`[Supabase RLS Policy Alert] Table "${table}" blocked mutation (Code ${error.code || '401/403'}: ${error.message}). Removing from outbox to prevent failing request loop. Execute supabase-fix-rls-and-mock-data.sql in Supabase SQL editor to grant permissions.`);
            removeFromPersistedOutbox(table, chunk.map(r => r.id));
            return;
          }
          // Re-insert uncommitted rows back into memory and persistent storage for transient network/server drops
          let reTable = this.buffers.get(table);
          if (!reTable) {
            reTable = new Map<string, any>();
            this.buffers.set(table, reTable);
          }
          chunk.forEach(r => reTable!.set(r.id, r));
          persistOutboxBuffers(this.buffers);
          throw error;
        }
        // Successfully synced: clear from persisted outbox
        removeFromPersistedOutbox(table, chunk.map(r => r.id));
      });
    }
  }

  flushAll() {
    for (const table of Array.from(this.buffers.keys())) {
      this.flushTable(table);
    }
  }

  getPendingCount(): number {
    let count = 0;
    for (const tableMap of this.buffers.values()) {
      count += tableMap.size;
    }
    return count;
  }
}

const batchWriter = new BatchWriteBuffer();

// Auto-flush persistent outbox when internet connectivity returns
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    console.info('[SyncQueue] Network connection detected. Flushing persistent outbox...');
    batchWriter.flushAll();
  });
}

export function getPendingOutboxCount(): number {
  return batchWriter.getPendingCount();
}

export interface DbQueryOptions {
  limit?: number;
  offset?: number;
  search?: string;
  status?: string;
}

// Execute read requests with Stale-While-Revalidate (SWR) caching & in-flight deduplication
async function executeCachedFetch<T>(
  cacheKey: string,
  fetcher: () => Promise<T | null>
): Promise<T | null> {
  const cached = getFromCache<T>(cacheKey);
  
  if (cached !== null) {
    if (cached.isStale && !inFlightRequests.has(cacheKey)) {
      const refreshPromise = (async () => {
        try {
          const freshData = await fetcher();
          if (freshData !== null) {
            setInCache(cacheKey, freshData);
          }
        } catch {
          // Keep cached data on transient network failure
        } finally {
          inFlightRequests.delete(cacheKey);
        }
      })();
      inFlightRequests.set(cacheKey, refreshPromise);
    }
    return cached.data;
  }

  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey) as Promise<T | null>;
  }

  const promise = (async () => {
    try {
      const result = await fetcher();
      if (result !== null) {
        setInCache(cacheKey, result);
      }
      return result;
    } catch (err) {
      console.warn(`Query failed for ${cacheKey} (fallback to local data):`, err);
      return null;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, promise);
  return promise;
}

// ============================================================================
// Connectivity Test
// ============================================================================
export const testSupabaseConnection = async (): Promise<{ success: boolean; message: string }> => {
  const client = getSupabaseClient();
  if (!client) {
    return { 
      success: false, 
      message: 'Supabase anon public key is missing. Add your anon key to connect.' 
    };
  }

  try {
    const { error } = await client.from('tenants').select('id').limit(1);
    if (error) {
      return { 
        success: false, 
        message: `Connected to Supabase, but query returned: ${error.message}` 
      };
    }
    return { success: true, message: 'Connected to Supabase database (wydwcfekefpptjcrfija)!' };
  } catch (err: any) {
    return { success: false, message: `Connection error: ${err?.message || 'Network unreachable'}` };
  }
};

// ============================================================================
// High-Performance Data Handlers (Scoped, Cached & Non-Blocking)
// ============================================================================

const LEGACY_MOCK_DB_IDS: Record<string, string[]> = {
  tenants: ['hosp-default', 'hosp-lifecare', 'hosp-metrocare', 'hosp-apollo'],
  staff: Array.from({ length: 20 }, (_, i) => `EMP-${1001 + i}`),
  beds: ['BED-101', 'BED-102'],
  pharmacy_items: ['MED-101', 'MED-102', 'MED-103', 'MED-104', 'MED-105'],
  invoices: ['INV-1001', 'INV-1002'],
  patients: ['PT-5508', 'PT-5509', 'PT-5510', 'PT-4576'],
  lab_tests: ['LAB-101', 'LAB-102', 'LAB-103'],
  system_events: ['EVT-1']
};

const LEGACY_MOCK_ID_SETS: Record<string, Set<string>> = Object.fromEntries(
  Object.entries(LEGACY_MOCK_DB_IDS).map(([table, ids]) => [table, new Set(ids)])
);

export const purgeLegacyMockRowsFromDb = async (): Promise<void> => {
  try {
    const mockPurged = localStorage.getItem('hospital_db_mock_purged_v1') === 'true';
    const invoicesPurged = localStorage.getItem('hospital_db_invoices_purged_v1') === 'true';
    if (mockPurged && invoicesPurged) return;

    const client = getSupabaseClient();
    if (!client) return;

    const tasks: PromiseLike<any>[] = [];
    if (!mockPurged) {
      for (const [table, ids] of Object.entries(LEGACY_MOCK_DB_IDS)) {
        tasks.push(client.from(table).delete().in('id', ids));
      }
    }
    if (!invoicesPurged) {
      tasks.push(client.from('invoices').delete().neq('id', ''));
    }

    await Promise.all(tasks);
    memoryCache.clear();
    localStorage.removeItem('hospital_sync_ts_tenants');
    localStorage.setItem('hospital_db_mock_purged_v1', 'true');
    localStorage.setItem('hospital_db_invoices_purged_v1', 'true');
  } catch (err) {
    console.warn('Could not purge legacy mock rows from Supabase:', err);
  }
};

export const mapRowToPatient = (row: any): Patient => ({
  id: row.id,
  abhaId: row.abha_id || '',
  abhaAddress: row.abha_address || '',
  name: row.name,
  age: Number(row.age) || 0,
  gender: row.gender || 'Other',
  bloodGroup: row.blood_group || '',
  phone: row.phone || '',
  email: row.email || '',
  emergencyContact: row.emergency_contact || { name: '', relationship: '', phone: '' },
  allergies: Array.isArray(row.allergies) ? row.allergies : [],
  chronicConditions: Array.isArray(row.chronic_conditions) ? row.chronic_conditions : [],
  status: row.status || 'Outpatient',
  assignedDoctorId: row.assigned_doctor_id || '',
  assignedDoctorName: row.assigned_doctor_name || '',
  assignedBed: row.assigned_bed || '',
  ward: row.ward || '',
  vitals: row.vitals || {
    temperature: '98.6 °F',
    bloodPressure: '120/80 mmHg',
    pulseRate: 72,
    spO2: 99,
    respiratoryRate: 16,
    bmi: '22.4',
    recordedAt: 'Registration'
  },
  registrationDate: row.registration_date || '',
  recentDiagnosis: row.recent_diagnosis || '',
  insuranceProvider: row.insurance_provider || '',
  insurancePolicyNo: row.insurance_policy_no || '',
  totalBilled: Number(row.total_billed) || 0,
  pendingBalance: Number(row.pending_balance) || 0,
  admissionDate: row.admission_date || row.vitals?.admissionDate || '',
  lastBed: row.last_bed || row.vitals?.lastBed || '',
  lastWard: row.last_ward || row.vitals?.lastWard || '',
  dischargeDate: row.discharge_date || row.vitals?.dischargeDate || '',
  dischargeSummary: row.discharge_summary || row.vitals?.dischargeSummary || '',
  transferHistory: Array.isArray(row.transfer_history) ? row.transfer_history : (Array.isArray(row.vitals?.transferHistory) ? row.vitals.transferHistory : [])
});

// --- Patients ---
export const fetchPatientsFromDb = async (tenantId?: string, options?: DbQueryOptions): Promise<Patient[] | null> => {
  const optSuffix = options ? `_${options.limit || 500}_${options.offset || 0}_${options.search || ''}_${options.status || ''}` : '';
  const cacheKey = `patients_${tenantId || 'all'}${optSuffix}`;

  return executeCachedFetch(cacheKey, async () => {
    const client = getSupabaseClient();
    if (!client) return null;

    let query = client
      .from('patients')
      .select('id,abha_id,abha_address,name,age,gender,blood_group,phone,email,emergency_contact,allergies,chronic_conditions,status,assigned_doctor_id,assigned_doctor_name,assigned_bed,ward,vitals,registration_date,recent_diagnosis,insurance_provider,insurance_policy_no,total_billed,pending_balance')
      .order('created_at', { ascending: false });

    if (tenantId && tenantId !== 'all') {
      query = query.eq('tenant_id', tenantId);
    }

    if (options?.status) {
      query = query.eq('status', options.status);
    }

    if (options?.search) {
      const term = `%${options.search.trim()}%`;
      query = query.or(`name.ilike.${term},phone.ilike.${term},abha_id.ilike.${term}`);
    }

    const limit = options?.limit ?? 500;
    if (options?.offset !== undefined && options.offset > 0) {
      query = query.range(options.offset, options.offset + limit - 1);
    } else {
      query = query.limit(limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    if (!data) return [];

    const mockSet = LEGACY_MOCK_ID_SETS.patients;
    return data.filter((row: any) => !mockSet.has(row.id)).map(mapRowToPatient);
  });
};

export const fetchPatientsCount = async (tenantId?: string): Promise<number> => {
  const client = getSupabaseClient();
  if (!client) return 0;
  let query = client.from('patients').select('id', { count: 'exact', head: true });
  if (tenantId && tenantId !== 'all') {
    query = query.eq('tenant_id', tenantId);
  }
  const { count, error } = await query;
  if (error) return 0;
  return count || 0;
};

export const upsertPatientInDb = (patient: Patient, tenantId = 'hosp-default') => {
  invalidateCachePrefix('patients_');

  batchWriter.enqueueRow('patients', patient.id, {
    id: patient.id,
    tenant_id: tenantId,
    abha_id: patient.abhaId,
    abha_address: patient.abhaAddress,
    name: patient.name,
    age: patient.age,
    gender: patient.gender,
    blood_group: patient.bloodGroup,
    phone: patient.phone,
    email: patient.email,
    emergency_contact: patient.emergencyContact,
    allergies: patient.allergies,
    chronic_conditions: patient.chronicConditions,
    status: patient.status,
    assigned_doctor_id: patient.assignedDoctorId,
    assigned_doctor_name: patient.assignedDoctorName,
    assigned_bed: patient.assignedBed || '',
    ward: patient.ward || '',
    vitals: {
      ...patient.vitals,
      ...(patient.admissionDate ? { admissionDate: patient.admissionDate } : {}),
      ...(patient.lastBed ? { lastBed: patient.lastBed } : {}),
      ...(patient.lastWard ? { lastWard: patient.lastWard } : {}),
      ...(patient.dischargeDate ? { dischargeDate: patient.dischargeDate } : {}),
      ...(patient.dischargeSummary ? { dischargeSummary: patient.dischargeSummary } : {}),
      ...(patient.transferHistory ? { transferHistory: patient.transferHistory } : {})
    },
    registration_date: patient.registrationDate,
    recent_diagnosis: patient.status === 'Discharged' && patient.dischargeSummary
      ? patient.dischargeSummary
      : patient.recentDiagnosis,
    insurance_provider: patient.insuranceProvider,
    insurance_policy_no: patient.insurancePolicyNo,
    total_billed: patient.totalBilled,
    pending_balance: patient.pendingBalance
  });
};

export const deletePatientInDb = (patientId: string, tenantId: string) => {
  if (!tenantId) return;
  invalidateCachePrefix('patients_');
  backgroundQueue.enqueue(async () => {
    const client = getSupabaseClient();
    if (!client) return;
    await client.from('patients').delete().eq('id', patientId).eq('tenant_id', tenantId);
  });
};

// --- Staff ---
export const fetchStaffFromDb = async (tenantId?: string, options?: DbQueryOptions): Promise<StaffEmployee[] | null> => {
  const optSuffix = options ? `_${options.limit || 500}_${options.offset || 0}_${options.search || ''}` : '';
  const cacheKey = `staff_${tenantId || 'all'}${optSuffix}`;

  return executeCachedFetch(cacheKey, async () => {
    const client = getSupabaseClient();
    if (!client) return null;

    let query = client
      .from('staff')
      .select('id,name,designation,department,role,phone,email,joining_date,shift,attendance_status,base_salary,incentives,bonuses,deductions,salary_status,last_disbursed_date,bonus_reason,deduction_reason')
      .order('created_at', { ascending: false });

    if (tenantId && tenantId !== 'all') {
      query = query.eq('tenant_id', tenantId);
    }

    if (options?.search) {
      const term = `%${options.search.trim()}%`;
      query = query.or(`name.ilike.${term},department.ilike.${term},role.ilike.${term}`);
    }

    const limit = options?.limit ?? 500;
    if (options?.offset !== undefined && options.offset > 0) {
      query = query.range(options.offset, options.offset + limit - 1);
    } else {
      query = query.limit(limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    if (!data) return [];

    const mockSet = LEGACY_MOCK_ID_SETS.staff;
    return data.filter((row: any) => !mockSet.has(row.id)).map((row: any): StaffEmployee => ({
      id: row.id,
      name: row.name,
      designation: row.designation,
      department: row.department,
      role: row.role,
      phone: row.phone || '',
      email: row.email || '',
      joiningDate: row.joining_date || '',
      shift: row.shift || 'Morning (08:00 - 16:00)',
      attendanceStatus: row.attendance_status || 'Present',
      baseSalary: Number(row.base_salary) || 0,
      incentives: Number(row.incentives) || 0,
      bonuses: Number(row.bonuses) || 0,
      deductions: Number(row.deductions) || 0,
      salaryStatus: row.salary_status || 'Pending',
      lastDisbursedDate: row.last_disbursed_date || '',
      bonusReason: row.bonus_reason || '',
      deductionReason: row.deduction_reason || ''
    }));
  });
};

export const upsertStaffInDb = (staff: StaffEmployee, tenantId = 'hosp-default') => {
  invalidateCachePrefix('staff_');

  batchWriter.enqueueRow('staff', staff.id, {
    id: staff.id,
    tenant_id: tenantId,
    name: staff.name,
    designation: staff.designation,
    department: staff.department,
    role: staff.role,
    phone: staff.phone,
    email: staff.email,
    joining_date: staff.joiningDate,
    shift: staff.shift,
    attendance_status: staff.attendanceStatus,
    base_salary: staff.baseSalary,
    incentives: staff.incentives,
    bonuses: staff.bonuses,
    deductions: staff.deductions,
    salary_status: staff.salaryStatus,
    last_disbursed_date: staff.lastDisbursedDate,
    bonus_reason: staff.bonusReason,
    deduction_reason: staff.deductionReason
  });
};

export const deleteStaffInDb = (staffId: string, tenantId: string) => {
  if (!tenantId) return;
  invalidateCachePrefix('staff_');
  backgroundQueue.enqueue(async () => {
    const client = getSupabaseClient();
    if (!client) return;
    await client.from('staff').delete().eq('id', staffId).eq('tenant_id', tenantId);
  });
};

// --- Beds ---
export const fetchBedsFromDb = async (tenantId?: string, options?: DbQueryOptions): Promise<Bed[] | null> => {
  const optSuffix = options ? `_${options.limit || 500}_${options.offset || 0}_${options.status || ''}` : '';
  const cacheKey = `beds_${tenantId || 'all'}${optSuffix}`;

  return executeCachedFetch(cacheKey, async () => {
    const client = getSupabaseClient();
    if (!client) return null;

    let query = client
      .from('beds')
      .select('id,bed_number,ward_type,floor,status,patient_id,patient_name,admitted_at,oxygen_equipped,ventilator_equipped,daily_rate')
      .order('bed_number', { ascending: true });

    if (tenantId && tenantId !== 'all') {
      query = query.eq('tenant_id', tenantId);
    }

    if (options?.status) {
      query = query.eq('status', options.status);
    }

    const limit = options?.limit ?? 500;
    if (options?.offset !== undefined && options.offset > 0) {
      query = query.range(options.offset, options.offset + limit - 1);
    } else {
      query = query.limit(limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    if (!data) return [];

    const mockSet = LEGACY_MOCK_ID_SETS.beds;
    return data.filter((row: any) => !mockSet.has(row.id)).map((row: any): Bed => ({
      id: row.id,
      bedNumber: row.bed_number,
      wardType: row.ward_type,
      floor: row.floor || 'Floor 1',
      status: row.status,
      patientId: row.patient_id || undefined,
      patientName: row.patient_name || undefined,
      admittedAt: row.admitted_at || undefined,
      oxygenEquipped: Boolean(row.oxygen_equipped),
      ventilatorEquipped: Boolean(row.ventilator_equipped),
      dailyRate: Number(row.daily_rate) || 1500
    }));
  });
};

export const upsertBedInDb = (bed: Bed, tenantId = 'hosp-default') => {
  invalidateCachePrefix('beds_');

  batchWriter.enqueueRow('beds', bed.id, {
    id: bed.id,
    tenant_id: tenantId,
    bed_number: bed.bedNumber,
    ward_type: bed.wardType,
    floor: bed.floor,
    status: bed.status,
    patient_id: bed.patientId || null,
    patient_name: bed.patientName || null,
    admitted_at: bed.admittedAt || null,
    oxygen_equipped: bed.oxygenEquipped,
    ventilator_equipped: bed.ventilatorEquipped,
    daily_rate: bed.dailyRate
  });
};

export const deleteBedInDb = (bedId: string, tenantId: string) => {
  if (!tenantId) return;
  invalidateCachePrefix('beds_');
  backgroundQueue.enqueue(async () => {
    const client = getSupabaseClient();
    if (!client) return;
    await client.from('beds').delete().eq('id', bedId).eq('tenant_id', tenantId);
  });
};

// --- Pharmacy ---
export const fetchPharmacyFromDb = async (tenantId?: string, options?: DbQueryOptions): Promise<PharmacyItem[] | null> => {
  const optSuffix = options ? `_${options.limit || 500}_${options.offset || 0}_${options.search || ''}` : '';
  const cacheKey = `pharmacy_${tenantId || 'all'}${optSuffix}`;

  return executeCachedFetch(cacheKey, async () => {
    const client = getSupabaseClient();
    if (!client) return null;

    let query = client
      .from('pharmacy_items')
      .select('id,name,generic_name,category,batch_no,stock_qty,reorder_level,unit_price,mrp,expiry_date,supplier,rack_location,requires_prescription')
      .order('name', { ascending: true });

    if (tenantId && tenantId !== 'all') {
      query = query.eq('tenant_id', tenantId);
    }

    if (options?.search) {
      const term = `%${options.search.trim()}%`;
      query = query.or(`name.ilike.${term},generic_name.ilike.${term},batch_no.ilike.${term}`);
    }

    const limit = options?.limit ?? 500;
    if (options?.offset !== undefined && options.offset > 0) {
      query = query.range(options.offset, options.offset + limit - 1);
    } else {
      query = query.limit(limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    if (!data) return [];

    const mockSet = LEGACY_MOCK_ID_SETS.pharmacy_items;
    return data.filter((row: any) => !mockSet.has(row.id)).map((row: any): PharmacyItem => ({
      id: row.id,
      name: row.name,
      genericName: row.generic_name || '',
      category: row.category,
      batchNo: row.batch_no || '',
      stockQty: Number(row.stock_qty) || 0,
      reorderLevel: Number(row.reorder_level) || 10,
      unitPrice: Number(row.unit_price) || 0,
      mrp: Number(row.mrp) || 0,
      expiryDate: row.expiry_date || '',
      supplier: row.supplier || '',
      rackLocation: row.rack_location || '',
      requiresPrescription: Boolean(row.requires_prescription)
    }));
  });
};

export const upsertPharmacyInDb = (item: PharmacyItem, tenantId = 'hosp-default') => {
  invalidateCachePrefix('pharmacy_');
  batchWriter.enqueueRow('pharmacy_items', item.id, {
    id: item.id,
    tenant_id: tenantId,
    name: item.name,
    generic_name: item.genericName,
    category: item.category,
    batch_no: item.batchNo,
    stock_qty: item.stockQty,
    reorder_level: item.reorderLevel,
    unit_price: item.unitPrice,
    mrp: item.mrp,
    expiry_date: item.expiryDate,
    supplier: item.supplier,
    rack_location: item.rackLocation,
    requires_prescription: item.requiresPrescription
  });
};

export const deletePharmacyInDb = (itemId: string, tenantId: string) => {
  if (!tenantId) return;
  invalidateCachePrefix('pharmacy_');
  backgroundQueue.enqueue(async () => {
    const client = getSupabaseClient();
    if (!client) return;
    await client.from('pharmacy_items').delete().eq('id', itemId).eq('tenant_id', tenantId);
  });
};

// --- Invoices ---
export const fetchInvoicesFromDb = async (tenantId?: string, options?: DbQueryOptions): Promise<BillingInvoice[] | null> => {
  const optSuffix = options ? `_${options.limit || 500}_${options.offset || 0}_${options.search || ''}` : '';
  const cacheKey = `invoices_${tenantId || 'all'}${optSuffix}`;

  return executeCachedFetch(cacheKey, async () => {
    const client = getSupabaseClient();
    if (!client) return null;

    let query = client
      .from('invoices')
      .select('id,patient_id,patient_name,abha_id,invoice_date,type,items,subtotal,tax_amount,discount,total_amount,paid_amount,payment_method,status,insurance_claim_status,transaction_ref')
      .order('created_at', { ascending: false });

    if (tenantId && tenantId !== 'all') {
      query = query.eq('tenant_id', tenantId);
    }

    if (options?.search) {
      const term = `%${options.search.trim()}%`;
      query = query.or(`patient_name.ilike.${term},id.ilike.${term}`);
    }

    const limit = options?.limit ?? 500;
    if (options?.offset !== undefined && options.offset > 0) {
      query = query.range(options.offset, options.offset + limit - 1);
    } else {
      query = query.limit(limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    if (!data) return [];

    const mockSet = LEGACY_MOCK_ID_SETS.invoices;
    return data.filter((row: any) => !mockSet.has(row.id)).map((row: any): BillingInvoice => ({
      id: row.id,
      patientId: row.patient_id,
      patientName: row.patient_name,
      abhaId: row.abha_id || '',
      invoiceDate: row.invoice_date,
      type: row.type,
      items: Array.isArray(row.items) ? row.items : [],
      subtotal: Number(row.subtotal) || 0,
      taxAmount: Number(row.tax_amount) || 0,
      discount: Number(row.discount) || 0,
      totalAmount: Number(row.total_amount) || 0,
      paidAmount: Number(row.paid_amount) || 0,
      paymentMethod: row.payment_method,
      status: row.status,
      insuranceClaimStatus: row.insurance_claim_status || undefined,
      transactionRef: row.transaction_ref || undefined
    }));
  });
};

export const upsertInvoiceInDb = (invoice: BillingInvoice, tenantId = 'hosp-default') => {
  invalidateCachePrefix('invoices_');

  batchWriter.enqueueRow('invoices', invoice.id, {
    id: invoice.id,
    tenant_id: tenantId,
    patient_id: invoice.patientId,
    patient_name: invoice.patientName,
    abha_id: invoice.abhaId,
    invoice_date: invoice.invoiceDate,
    type: invoice.type,
    items: invoice.items,
    subtotal: invoice.subtotal,
    tax_amount: invoice.taxAmount,
    discount: invoice.discount,
    total_amount: invoice.totalAmount,
    paid_amount: invoice.paidAmount,
    payment_method: invoice.paymentMethod,
    status: invoice.status,
    insurance_claim_status: invoice.insuranceClaimStatus || null,
    transaction_ref: invoice.transactionRef || null
  });
};

export const deleteInvoiceInDb = (invoiceId: string, tenantId: string) => {
  if (!tenantId) return;
  invalidateCachePrefix('invoices_');
  backgroundQueue.enqueue(async () => {
    const client = getSupabaseClient();
    if (!client) return;
    await client.from('invoices').delete().eq('id', invoiceId).eq('tenant_id', tenantId);
  });
};

export const clearAllInvoicesInDb = (tenantId: string) => {
  if (!tenantId) return;
  invalidateCachePrefix('invoices_');
  backgroundQueue.enqueue(async () => {
    const client = getSupabaseClient();
    if (!client) return;
    await client.from('invoices').delete().eq('tenant_id', tenantId);
  });
};

// --- Tenants ---
export const fetchTenantsFromDb = async (): Promise<Tenant[] | null> => {
  return executeCachedFetch('tenants_all', async () => {
    const client = getSupabaseClient();
    if (!client) return null;

    const { data, error } = await client
      .from('tenants')
      .select('id,name,type,logo,tagline,license_number,abdm_facility_id,nabh_accredited,theme_color,branches,subscription_plan,status,release_channel')
      .order('created_at', { ascending: true })
      .limit(1000);

    if (error) throw error;
    if (!data || data.length === 0) return [];

    const mockSet = LEGACY_MOCK_ID_SETS.tenants;
    return data.filter((row: any) => !mockSet.has(row.id)).map((row: any): Tenant => ({
      id: row.id,
      name: row.name,
      type: row.type || 'hospital',
      logo: row.logo || '',
      tagline: row.tagline || '',
      licenseNumber: row.license_number || '',
      abdmFacilityId: row.abdm_facility_id || '',
      nabhAccredited: Boolean(row.nabh_accredited),
      themeColor: row.theme_color || '#39786B',
      branches: Array.isArray(row.branches) ? row.branches : [],
      currentBranchId: row.branches?.[0]?.id || 'branch-main',
      subscriptionPlan: (row.subscription_plan as SubscriptionPlan) || 'Pro',
      status: (row.status as TenantAccountStatus) || 'Active',
      releaseChannel: (row.release_channel as ReleaseChannel) || 'Production'
    }));
  });
};

export const upsertTenantInDb = (tenant: Tenant) => {
  memoryCache.delete('tenants_all');
  batchWriter.enqueueRow('tenants', tenant.id, {
    id: tenant.id,
    name: tenant.name,
    type: tenant.type,
    logo: tenant.logo,
    tagline: tenant.tagline,
    license_number: tenant.licenseNumber,
    abdm_facility_id: tenant.abdmFacilityId,
    nabh_accredited: tenant.nabhAccredited,
    theme_color: tenant.themeColor,
    branches: tenant.branches,
    subscription_plan: tenant.subscriptionPlan || 'Pro',
    status: tenant.status || 'Active',
    release_channel: tenant.releaseChannel || 'Production'
  });
};

export const upsertTenantImmediatelyInDb = async (tenant: Tenant): Promise<{ error?: string }> => {
  memoryCache.delete('tenants_all');
  const client = getSupabaseClient();
  if (!client) return { error: 'Supabase not configured' };
  const { error } = await client.from('tenants').upsert({
    id: tenant.id,
    name: tenant.name,
    type: tenant.type,
    logo: tenant.logo,
    tagline: tenant.tagline,
    license_number: tenant.licenseNumber,
    abdm_facility_id: tenant.abdmFacilityId,
    nabh_accredited: tenant.nabhAccredited,
    theme_color: tenant.themeColor,
    branches: tenant.branches,
    subscription_plan: tenant.subscriptionPlan || 'Pro',
    status: tenant.status || 'Active',
    release_channel: tenant.releaseChannel || 'Production'
  });
  return { error: error?.message };
};

export const deleteTenantFromDb = (tenantId: string) => {
  memoryCache.delete('tenants_all');
  backgroundQueue.enqueue(async () => {
    const client = getSupabaseClient();
    if (!client) return;
    await client.from('tenants').delete().eq('id', tenantId);
  });
};

// --- System Events (High-Signal Audit Persistence Only to Minimize DB Storage & Requests) ---
export const recordSystemEventInDb = (event: SystemEventLog, tenantId = 'hosp-default') => {
  const isHighSignalAudit = 
    event.severity === 'critical' || 
    event.severity === 'warning' || 
    event.module === 'SECURITY' || 
    event.module === 'BILLING';

  // Skip routine UI info notifications from remote DB writes to conserve Supabase free-tier storage & request quota
  if (!isHighSignalAudit) return;

  backgroundQueue.enqueue(async () => {
    const client = getSupabaseClient();
    if (!client) return;

    await client.from('system_events').insert({
      id: event.id,
      tenant_id: tenantId,
      module: event.module,
      title: event.title,
      description: event.description,
      severity: event.severity,
      actor: event.actor,
      patient_id: event.patientId || null,
      timestamp: event.timestamp
    });
  });
};

// --- Lab Tests ---
export const fetchLabTestsFromDb = async (tenantId?: string, options?: DbQueryOptions): Promise<LabTestOrder[] | null> => {
  const optSuffix = options ? `_${options.limit || 500}_${options.offset || 0}_${options.search || ''}` : '';
  const cacheKey = `lab_tests_${tenantId || 'all'}${optSuffix}`;
  return executeCachedFetch(cacheKey, async () => {
    const client = getSupabaseClient();
    if (!client) return null;

    let query = client
      .from('lab_tests')
      .select('id,barcode,patient_id,patient_name,patient_age,patient_gender,test_name,category,ordered_by_doctor,ordered_at,sample_type,status,technician_name,parameters,critical_alert,doctor_approved_at,approved_by,cost')
      .order('created_at', { ascending: false });

    if (tenantId && tenantId !== 'all') {
      query = query.eq('tenant_id', tenantId);
    }

    if (options?.search) {
      const term = `%${options.search.trim()}%`;
      query = query.or(`test_name.ilike.${term},patient_name.ilike.${term},barcode.ilike.${term}`);
    }

    const limit = options?.limit ?? 500;
    if (options?.offset !== undefined && options.offset > 0) {
      query = query.range(options.offset, options.offset + limit - 1);
    } else {
      query = query.limit(limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    if (!data) return [];

    const mockSet = LEGACY_MOCK_ID_SETS.lab_tests;
    return data.filter((row: any) => !mockSet.has(row.id)).map((row: any): LabTestOrder => ({
      id: row.id,
      barcode: row.barcode || '',
      patientId: row.patient_id,
      patientName: row.patient_name,
      patientAge: Number(row.patient_age) || 0,
      patientGender: row.patient_gender || '',
      testName: row.test_name,
      category: row.category || 'Hematology',
      orderedByDoctor: row.ordered_by_doctor || '',
      orderedAt: row.ordered_at || '',
      sampleType: row.sample_type || '',
      status: row.status || 'Ordered',
      technicianName: row.technician_name || '',
      parameters: Array.isArray(row.parameters) ? row.parameters : [],
      criticalAlert: Boolean(row.critical_alert),
      doctorApprovedAt: row.doctor_approved_at || undefined,
      approvedBy: row.approved_by || undefined,
      cost: Number(row.cost) || 0
    }));
  });
};

export const upsertLabTestInDb = (test: LabTestOrder, tenantId: string) => {
  if (!tenantId) return;
  invalidateCachePrefix('lab_tests_');
  batchWriter.enqueueRow('lab_tests', test.id, {
    id: test.id,
    tenant_id: tenantId,
    barcode: test.barcode,
    patient_id: test.patientId,
    patient_name: test.patientName,
    patient_age: test.patientAge,
    patient_gender: test.patientGender,
    test_name: test.testName,
    category: test.category,
    ordered_by_doctor: test.orderedByDoctor,
    ordered_at: test.orderedAt,
    sample_type: test.sampleType,
    status: test.status,
    technician_name: test.technicianName || '',
    parameters: test.parameters,
    critical_alert: test.criticalAlert,
    doctor_approved_at: test.doctorApprovedAt || null,
    approved_by: test.approvedBy || null,
    cost: test.cost
  });
};

// --- Equipment Expenses ---
export const fetchEquipmentExpensesFromDb = async (tenantId?: string, options?: DbQueryOptions): Promise<EquipmentExpense[] | null> => {
  const optSuffix = options ? `_${options.limit || 500}_${options.offset || 0}` : '';
  const cacheKey = `equipment_${tenantId || 'all'}${optSuffix}`;
  return executeCachedFetch(cacheKey, async () => {
    const client = getSupabaseClient();
    if (!client) return null;

    let query = client
      .from('equipment_expenses')
      .select('id,equipment_name,category,department,vendor,quantity,amount,purchase_date,payment_method,status,notes')
      .order('created_at', { ascending: false });

    if (tenantId && tenantId !== 'all') {
      query = query.eq('tenant_id', tenantId);
    }

    const limit = options?.limit ?? 500;
    if (options?.offset !== undefined && options.offset > 0) {
      query = query.range(options.offset, options.offset + limit - 1);
    } else {
      query = query.limit(limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    if (!data) return [];

    return data.map((row: any): EquipmentExpense => ({
      id: row.id,
      equipmentName: row.equipment_name,
      category: row.category || 'Diagnostic',
      department: row.department || 'General Medicine',
      vendor: row.vendor || '',
      quantity: Number(row.quantity) || 1,
      amount: Number(row.amount) || 0,
      purchaseDate: row.purchase_date || '',
      paymentMethod: row.payment_method || 'Bank Transfer',
      status: row.status || 'Paid',
      notes: row.notes || ''
    }));
  });
};

export const upsertEquipmentExpenseInDb = (expense: EquipmentExpense, tenantId: string) => {
  if (!tenantId) return;
  invalidateCachePrefix('equipment_');
  batchWriter.enqueueRow('equipment_expenses', expense.id, {
    id: expense.id,
    tenant_id: tenantId,
    equipment_name: expense.equipmentName,
    category: expense.category,
    department: expense.department,
    vendor: expense.vendor,
    quantity: expense.quantity,
    amount: expense.amount,
    purchase_date: expense.purchaseDate,
    payment_method: expense.paymentMethod,
    status: expense.status,
    notes: expense.notes || ''
  });
};

export const deleteEquipmentExpenseInDb = (expenseId: string, tenantId: string) => {
  if (!tenantId) return;
  invalidateCachePrefix('equipment_');
  backgroundQueue.enqueue(async () => {
    const client = getSupabaseClient();
    if (!client) return;
    await client.from('equipment_expenses').delete().eq('id', expenseId).eq('tenant_id', tenantId);
  });
};

// --- Hospital Memberships (RBAC) ---
export const fetchHospitalMembersFromDb = async (tenantId?: string): Promise<HospitalMember[] | null> => {
  const client = getSupabaseClient();
  if (!client) return null;

  let query = client
    .from('hospital_members')
    .select('id,tenant_id,user_id,email,role,is_active,created_at')
    .order('created_at', { ascending: false });

  if (tenantId && tenantId !== 'all') {
    query = query.eq('tenant_id', tenantId);
  }

  const { data, error } = await query;
  if (error) return null;
  return (data || []).map((row: any): HospitalMember => ({
    id: row.id,
    tenantId: row.tenant_id,
    userId: row.user_id,
    email: row.email || '',
    role: row.role as UserRole,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at
  }));
};

export const upsertHospitalMemberInDb = async (member: {
  tenantId: string;
  userId: string;
  email: string;
  role: UserRole;
  isActive?: boolean;
}): Promise<{ error?: string }> => {
  const client = getSupabaseClient();
  if (!client) return { error: 'Supabase client not configured.' };
  const { error } = await client.from('hospital_members').upsert(
    {
      tenant_id: member.tenantId,
      user_id: member.userId,
      email: member.email,
      role: member.role,
      is_active: member.isActive ?? true
    },
    { onConflict: 'tenant_id,user_id' }
  );
  return error ? { error: error.message } : {};
};

export const removeHospitalMemberInDb = async (memberId: string, tenantId: string): Promise<void> => {
  const client = getSupabaseClient();
  if (!client || !tenantId) return;
  await client.from('hospital_members').delete().eq('id', memberId).eq('tenant_id', tenantId);
};

export const provisionHospitalStaffCredentials = async (params: {
  email: string;
  password: string;
  tenantId: string;
  role: UserRole;
}): Promise<{ userId?: string; emailConfirmationRequired?: boolean; error?: string }> => {
  const { url, anonKey, isConfigured } = getSupabaseConfig();
  if (!isConfigured) {
    return { error: 'Supabase is not configured.' };
  }

  // Use a non-persisting secondary client so Super Admin stays signed in
  const secondaryClient = createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  });

  const { data, error } = await secondaryClient.auth.signUp({
    email: params.email.trim(),
    password: params.password
  });

  if (error) {
    return { error: error.message };
  }

  const createdUserId = data.user?.id;
  if (!createdUserId) {
    return { error: 'User account was not returned by Supabase Auth.' };
  }

  const memberRes = await upsertHospitalMemberInDb({
    tenantId: params.tenantId,
    userId: createdUserId,
    email: params.email.trim(),
    role: params.role,
    isActive: true
  });

  if (memberRes.error) {
    return { error: `Auth user created (${createdUserId}), but hospital_members insert failed: ${memberRes.error}` };
  }

  return {
    userId: createdUserId,
    emailConfirmationRequired: !data.session
  };
};

// --- Immutable Audit Logs ---
export const recordAuditLogInDb = (entry: {
  tenantId: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  resourceTable: string;
  resourceId?: string;
  metadata?: Record<string, any>;
}) => {
  if (!entry.tenantId) return;
  backgroundQueue.enqueue(async () => {
    const client = getSupabaseClient();
    if (!client) return;
    const { data: userRes } = await client.auth.getUser();
    const userId = userRes?.user?.id;
    if (!userId) return; // RLS requires authenticated actor_user_id = auth.uid()

    await client.from('audit_logs').insert({
      tenant_id: entry.tenantId,
      actor_user_id: userId,
      actor_email: entry.actorEmail || userRes.user?.email || '',
      actor_role: entry.actorRole,
      action: entry.action,
      resource_table: entry.resourceTable,
      resource_id: entry.resourceId || null,
      metadata: entry.metadata || {}
    });
  });
};

export const fetchAuditLogsFromDb = async (tenantId?: string, options?: DbQueryOptions): Promise<AuditLogEntry[] | null> => {
  const client = getSupabaseClient();
  if (!client) return null;
  let query = client
    .from('audit_logs')
    .select('id,tenant_id,actor_user_id,actor_email,actor_role,action,resource_table,resource_id,metadata,created_at')
    .order('created_at', { ascending: false });

  if (tenantId && tenantId !== 'all') {
    query = query.eq('tenant_id', tenantId);
  }

  const limit = options?.limit ?? 500;
  if (options?.offset !== undefined && options.offset > 0) {
    query = query.range(options.offset, options.offset + limit - 1);
  } else {
    query = query.limit(limit);
  }

  const { data, error } = await query;
  if (error) return null;
  return (data || []).map((row: any): AuditLogEntry => ({
    id: row.id,
    tenantId: row.tenant_id,
    actorUserId: row.actor_user_id,
    actorEmail: row.actor_email || '',
    actorRole: row.actor_role || '',
    action: row.action,
    resourceTable: row.resource_table,
    resourceId: row.resource_id || undefined,
    metadata: row.metadata || {},
    createdAt: row.created_at
  }));
};

// --- Supabase Auth, MFA & Verified Session Context ---
export interface SupabaseSessionContext {
  authenticated: boolean;
  userId?: string;
  email?: string;
  isSuperAdmin: boolean;
  memberships: HospitalMember[];
  mfaRequired: boolean;
  mfaFactorId?: string;
}

export const clearSupabaseMemoryCache = () => {
  memoryCache.clear();
  inFlightRequests.clear();
};

export const getSupabaseSessionContext = async (): Promise<SupabaseSessionContext> => {
  const client = getSupabaseClient();
  if (!client) {
    return { authenticated: false, isSuperAdmin: false, memberships: [], mfaRequired: false };
  }

  const { data: sessionData } = await client.auth.getSession();
  const user = sessionData?.session?.user;
  if (!user) {
    return { authenticated: false, isSuperAdmin: false, memberships: [], mfaRequired: false };
  }

  let mfaRequired = false;
  let mfaFactorId: string | undefined;
  try {
    const { data: aal } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal && aal.nextLevel === 'aal2' && aal.currentLevel !== 'aal2') {
      const { data: factors } = await client.auth.mfa.listFactors();
      const totpFactor = factors?.totp?.find(f => f.status === 'verified');
      if (totpFactor) {
        mfaRequired = true;
        mfaFactorId = totpFactor.id;
      }
    }
  } catch {
    // MFA API optional if not enrolled
  }

  const [{ data: adminRow }, { data: memberRows }] = await Promise.all([
    client.from('platform_admins').select('user_id').eq('user_id', user.id).maybeSingle(),
    client
      .from('hospital_members')
      .select('id,tenant_id,user_id,email,role,is_active,created_at')
      .eq('user_id', user.id)
      .eq('is_active', true)
  ]);

  const memberships: HospitalMember[] = (memberRows || []).map((row: any) => ({
    id: row.id,
    tenantId: row.tenant_id,
    userId: row.user_id,
    email: row.email || user.email || '',
    role: row.role as UserRole,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at
  }));

  return {
    authenticated: true,
    userId: user.id,
    email: user.email || '',
    isSuperAdmin: Boolean(adminRow?.user_id),
    memberships,
    mfaRequired,
    mfaFactorId
  };
};

export const signInWithSupabasePassword = async (
  email: string,
  password: string
): Promise<{ success: boolean; error?: string; context?: SupabaseSessionContext }> => {
  const client = getSupabaseClient();
  if (!client) {
    return { success: false, error: 'Supabase is not configured. Add VITE_SUPABASE_ANON_KEY first.' };
  }

  const { error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password
  });

  if (error) {
    return { success: false, error: error.message };
  }

  clearSupabaseMemoryCache();
  const context = await getSupabaseSessionContext();
  return { success: true, context };
};

export const verifySupabaseMfaTotp = async (
  factorId: string,
  code: string
): Promise<{ success: boolean; error?: string; context?: SupabaseSessionContext }> => {
  const client = getSupabaseClient();
  if (!client) return { success: false, error: 'Supabase client not configured.' };

  const { data: challenge, error: chErr } = await client.auth.mfa.challenge({ factorId });
  if (chErr || !challenge) {
    return { success: false, error: chErr?.message || 'Unable to start MFA challenge.' };
  }

  const { error: verErr } = await client.auth.mfa.verify({
    factorId,
    challengeId: challenge.id,
    code: code.trim()
  });

  if (verErr) {
    return { success: false, error: verErr.message };
  }

  const context = await getSupabaseSessionContext();
  return { success: true, context };
};

export const signOutSupabase = async (): Promise<void> => {
  const client = getSupabaseClient();
  clearSupabaseMemoryCache();
  if (!client) return;
  await client.auth.signOut();
};

// ============================================================================
// Multi-Computer Realtime & Synchronization Engine
// Ensures changes made on Computer A (Doctor PC, Reception PC, Nurse Station)
// instantly synchronize to Computer B & Computer C across the hospital network.
// ============================================================================

export interface RealtimeSyncEvent {
  table: string;
  eventType: 'INSERT' | 'UPDATE' | 'DELETE';
  newRecord: any;
  oldRecord: any;
  timestamp: number;
}

/**
 * Subscribe to Supabase Realtime Postgres Changes for the current hospital tenant.
 * When ANY computer in the hospital inserts, updates, or deletes records,
 * this listener fires on all other connected computers within ~500ms.
 */
export const subscribeToTenantRealtime = (
  tenantId: string,
  onSyncEvent: (event: RealtimeSyncEvent) => void
): (() => void) => {
  const client = getSupabaseClient();
  if (!client || !tenantId) return () => {};

  const channelName = `hospital_realtime_${tenantId}`;
  
  try {
    const channel = client
      .channel(channelName)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          filter: `tenant_id=eq.${tenantId}`
        },
        (payload) => {
          console.log(`[Realtime Sync] ${payload.eventType} event on table "${payload.table}" received from peer computer:`, payload);
          // Invalidate cache for this table to prevent stale reads
          invalidateCachePrefix(`${payload.table}_`);

          onSyncEvent({
            table: payload.table,
            eventType: payload.eventType as 'INSERT' | 'UPDATE' | 'DELETE',
            newRecord: payload.new,
            oldRecord: payload.old,
            timestamp: Date.now()
          });
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log(`[Realtime Sync] ✓ Connected to hospital sync channel for "${tenantId}". Multi-computer updates active.`);
        } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR') {
          console.warn(`[Realtime Sync] Channel ${channelName} status: ${status}. Fallback polling will maintain sync.`);
        }
      });

    return () => {
      try {
        client.removeChannel(channel);
      } catch (e) {
        console.warn('[Realtime Sync] Error removing channel:', e);
      }
    };
  } catch (err) {
    console.warn('[Realtime Sync] Unable to establish realtime subscription:', err);
    return () => {};
  }
};

// --- Nurse Shift Handover Cloud Sync ---
export interface DbHandoverNote {
  id: string;
  patientName: string;
  bedNumber: string;
  ward?: string;
  shift: string;
  outgoingNurse: string;
  incomingNurse?: string;
  currentCondition: string;
  medicalBackground?: string;
  vitalsAndObservations: string;
  instructionsForNextShift: string;
  timestamp: string;
}

export const fetchHandoverNotesFromDb = async (tenantId = 'hosp-default', options?: DbQueryOptions): Promise<DbHandoverNote[] | null> => {
  const optSuffix = options ? `_${options.limit || 500}_${options.offset || 0}` : '';
  const cacheKey = `handover_notes_${tenantId}${optSuffix}`;
  return executeCachedFetch(cacheKey, async () => {
    const client = getSupabaseClient();
    if (!client) return null;

    let query = client
      .from('nurse_handover_notes')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('timestamp', { ascending: false });

    const limit = options?.limit ?? 500;
    if (options?.offset !== undefined && options.offset > 0) {
      query = query.range(options.offset, options.offset + limit - 1);
    } else {
      query = query.limit(limit);
    }

    const { data, error } = await query;
    if (error) {
      // Table may not exist yet in existing database, fallback gracefully
      return null;
    }
    if (!data) return [];

    return data.map((row: any): DbHandoverNote => ({
      id: row.id,
      patientName: row.patient_name,
      bedNumber: row.bed_number,
      ward: row.ward || '',
      shift: row.shift,
      outgoingNurse: row.outgoing_nurse,
      incomingNurse: row.incoming_nurse || '',
      currentCondition: row.current_condition,
      medicalBackground: row.medical_background || '',
      vitalsAndObservations: row.vitals_and_observations,
      instructionsForNextShift: row.instructions_for_next_shift,
      timestamp: row.timestamp
    }));
  });
};

export const upsertHandoverNoteInDb = (note: DbHandoverNote, tenantId = 'hosp-default') => {
  invalidateCachePrefix('handover_notes_');
  batchWriter.enqueueRow('nurse_handover_notes', note.id, {
    id: note.id,
    tenant_id: tenantId,
    patient_name: note.patientName,
    bed_number: note.bedNumber,
    ward: note.ward || '',
    shift: note.shift,
    outgoing_nurse: note.outgoingNurse,
    incoming_nurse: note.incomingNurse || '',
    current_condition: note.currentCondition,
    medical_background: note.medicalBackground || '',
    vitals_and_observations: note.vitalsAndObservations,
    instructions_for_next_shift: note.instructionsForNextShift,
    timestamp: note.timestamp
  });
};

// --- Nurse Medication Schedule Cloud Sync ---
export interface DbMedicationItem {
  id: string;
  patientId: string;
  patientName: string;
  bedNumber: string;
  medicineName: string;
  dosage: string;
  route?: string;
  timeSlot: string;
  status: 'Scheduled' | 'Given' | 'Delayed' | 'Refused';
  administeredBy?: string;
  administeredAt?: string;
  notes?: string;
}

export const fetchMedicationSchedulesFromDb = async (tenantId = 'hosp-default', options?: DbQueryOptions): Promise<DbMedicationItem[] | null> => {
  const optSuffix = options ? `_${options.limit || 500}_${options.offset || 0}` : '';
  const cacheKey = `medication_schedules_${tenantId}${optSuffix}`;
  return executeCachedFetch(cacheKey, async () => {
    const client = getSupabaseClient();
    if (!client) return null;

    let query = client
      .from('nurse_medication_schedules')
      .select('*')
      .eq('tenant_id', tenantId)
      .order('created_at', { ascending: false });

    const limit = options?.limit ?? 500;
    if (options?.offset !== undefined && options.offset > 0) {
      query = query.range(options.offset, options.offset + limit - 1);
    } else {
      query = query.limit(limit);
    }

    const { data, error } = await query;
    if (error) {
      return null;
    }
    if (!data) return [];

    return data.map((row: any): DbMedicationItem => ({
      id: row.id,
      patientId: row.patient_id,
      patientName: row.patient_name,
      bedNumber: row.bed_number,
      medicineName: row.medicine_name,
      dosage: row.dosage,
      route: row.route || 'Oral Tablet',
      timeSlot: row.time_slot,
      status: row.status,
      administeredBy: row.administered_by || undefined,
      administeredAt: row.administered_at || undefined,
      notes: row.notes || undefined
    }));
  });
};

export const upsertMedicationScheduleInDb = (item: DbMedicationItem, tenantId = 'hosp-default') => {
  invalidateCachePrefix('medication_schedules_');
  batchWriter.enqueueRow('nurse_medication_schedules', item.id, {
    id: item.id,
    tenant_id: tenantId,
    patient_id: item.patientId,
    patient_name: item.patientName,
    bed_number: item.bedNumber,
    medicine_name: item.medicineName,
    dosage: item.dosage,
    route: item.route || 'Oral Tablet',
    time_slot: item.timeSlot,
    status: item.status,
    administered_by: item.administeredBy || null,
    administered_at: item.administeredAt || null,
    notes: item.notes || null
  });
};

// --- Cross-Laptop Platform Shared DB Sync (Hospitals, Credentials, Dynamic Forms, OTA Release) ---
const SHARED_SNAPSHOT_ID = 'hospitalos_shared_db_v1';
const SHARED_SNAPSHOT_TENANT = 'PLATFORM_SHARED_DB';

export const pushSharedSnapshotToSupabase = async (payload: any): Promise<boolean> => {
  try {
    const client = getSupabaseClient();
    if (!client) return false;
    // Never upload plaintext passwords to cloud system_events
    const sanitizedPayload = {
      ...payload,
      credentials: Array.isArray(payload?.credentials)
        ? payload.credentials.map(({ plainPassword: _omit, ...rest }: any) => rest)
        : []
    };
    const { error } = await client.from('system_events').upsert({
      id: SHARED_SNAPSHOT_ID,
      tenant_id: SHARED_SNAPSHOT_TENANT,
      module: 'SECURITY',
      title: 'Platform Shared State Snapshot',
      description: JSON.stringify(sanitizedPayload),
      severity: 'info',
      actor: 'Platform Sync',
      timestamp: new Date().toISOString()
    });
    return !error;
  } catch {
    return false;
  }
};

export const fetchSharedSnapshotFromSupabase = async (): Promise<any | null> => {
  try {
    const client = getSupabaseClient();
    if (!client) return null;
    const { data, error } = await client
      .from('system_events')
      .select('description')
      .eq('id', SHARED_SNAPSHOT_ID)
      .maybeSingle();
    if (error || !data?.description) return null;
    return JSON.parse(data.description);
  } catch {
    return null;
  }
};


