/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface DesktopUpdateStatusPayload {
  status: 'idle' | 'checking' | 'available' | 'not-available' | 'downloading' | 'downloaded' | 'error' | 'dev-mode';
  version?: string;
  progress?: number;
  message?: string;
}

interface HospitalDesktopBridge {
  isDesktop: boolean;
  platform: string;
  appVersion: string;
  versions: {
    electron?: string;
    chrome?: string;
    node?: string;
  };
  checkForUpdates?: () => Promise<DesktopUpdateStatusPayload>;
  downloadUpdate?: () => Promise<void>;
  quitAndInstall?: () => Promise<void>;
  setReleaseChannel?: (channel: string) => Promise<void>;
  readSharedDb?: () => Promise<{ hospitals?: any[]; credentials?: any[]; deletedHospitalIds?: string[] } | null>;
  writeSharedDb?: (data: { hospitals?: any[]; credentials?: any[]; deletedHospitalIds?: string[] }) => Promise<boolean>;
  sqliteOpenTenant?: (tenantId: string) => Promise<{ tenantId: string; reopened: boolean }>;
  sqlitePutRecords?: (tenantId: string, collection: string, records: any[]) => Promise<{ count: number }>;
  sqliteGetRecords?: (tenantId: string, collection: string, limit?: number, offset?: number) => Promise<any[]>;
  sqliteEnqueueOutbox?: (payload: {
    tenantId: string;
    userId: string;
    tableName: string;
    recordId: string;
    operation?: string;
    payload: Record<string, any>;
    idempotencyKey?: string;
  }) => Promise<{ idempotencyKey: string }>;
  sqliteGetOutboxBatch?: (tenantId: string, limit?: number) => Promise<any[]>;
  sqliteMarkOutboxSynced?: (tenantId: string, keys: string[]) => Promise<void>;
  sqliteCloseTenant?: (purgeCache?: boolean) => Promise<void>;
  onUpdateStatus?: (listener: (payload: DesktopUpdateStatusPayload) => void) => () => void;
}

interface Window {
  hospitalDesktop?: HospitalDesktopBridge;
}

