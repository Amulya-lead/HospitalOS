import { AwsCloudConfig, OracleCloudConfig, MultiCloudEngineMode } from '../types';

export const DEFAULT_AWS_CONFIG: AwsCloudConfig = {
  region: 'ap-south-1', // AWS Asia Pacific (Mumbai)
  accessKeyId: 'AKIAIOSFODNN7EXAMPLE',
  secretAccessKeyMasked: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  ec2InstanceId: 'i-08f3e921b77c10b42',
  ec2PublicIp: '13.233.142.88',
  ec2Status: 'running',
  ec2InstanceType: 't4g.small (2 vCPU, 2.0 GiB RAM)',
  ec2ApiGatewayUrl: 'https://api.hospitalos-aws.internal:8080/v1',
  s3BucketName: 'hospitalos-pacs-medical-records',
  s3StorageClass: 'INTELLIGENT_TIERING',
  s3TotalObjects: 1428,
  s3UsedBytes: 4823449600, // ~4.49 GB DICOM & PDF reports
  rdsEndpoint: 'hospitalos-aurora.cluster-c9235e.ap-south-1.rds.amazonaws.com:5432',
  rdsStatus: 'available',
  rdsMultiAz: true,
  cloudWatchCpuPercent: 14.8,
  cloudWatchMemoryPercent: 42.1,
  lastPingLatencyMs: 38,
  connected: true,
  lastSyncTime: new Date().toLocaleTimeString()
};

export const DEFAULT_ORACLE_CONFIG: OracleCloudConfig = {
  tenancyOcid: 'ocid1.tenancy.oc1..aaaaaaaamulya7x8k2q9hospitalosglobal',
  compartmentOcid: 'ocid1.compartment.oc1..aaaaaaaaclinicaldataprod',
  userOcid: 'ocid1.user.oc1..aaaaaaaasuperadminoci42',
  region: 'ap-hyderabad-1', // Oracle OCI India South (Hyderabad)
  armK3sClusterName: 'hospitalos-oci-arm-k3s-cluster',
  armK3sNodeStatus: 'active',
  armAllocatedOcpu: 4, // 4 OCPU Always Free ARM Ampere
  armAllocatedRamGb: 24, // 24 GB RAM Always Free
  autonomousDbName: 'HOSPITALOS_ADB_HIGH',
  autonomousDbTnsString: 'tcps://adb.ap-hyderabad-1.oraclecloud.com:1522/hospitalos_adb_high.adb.oraclecloud.com?ssl_server_cert_dn="CN=adb.ap-hyderabad-1.oraclecloud.com"',
  autonomousDbStatus: 'AVAILABLE',
  goldenGateStreamId: 'gg-stream-prod-repl-c9235e',
  goldenGateStatus: 'RUNNING',
  goldenGateLagMs: 18,
  lastReplicationTimestamp: new Date().toLocaleTimeString(),
  connected: true
};

const AWS_STORAGE_KEY = 'hospitalos_aws_cloud_config';
const ORACLE_STORAGE_KEY = 'hospitalos_oracle_cloud_config';
const CLOUD_MODE_STORAGE_KEY = 'hospitalos_active_cloud_mode';

export function loadStoredAwsConfig(): AwsCloudConfig {
  try {
    const raw = localStorage.getItem(AWS_STORAGE_KEY);
    if (raw) return { ...DEFAULT_AWS_CONFIG, ...JSON.parse(raw) };
  } catch {
    // fallback
  }
  return DEFAULT_AWS_CONFIG;
}

export function saveStoredAwsConfig(config: Partial<AwsCloudConfig>): AwsCloudConfig {
  const current = loadStoredAwsConfig();
  const updated = { ...current, ...config };
  try {
    localStorage.setItem(AWS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function loadStoredOracleConfig(): OracleCloudConfig {
  try {
    const raw = localStorage.getItem(ORACLE_STORAGE_KEY);
    if (raw) return { ...DEFAULT_ORACLE_CONFIG, ...JSON.parse(raw) };
  } catch {
    // fallback
  }
  return DEFAULT_ORACLE_CONFIG;
}

export function saveStoredOracleConfig(config: Partial<OracleCloudConfig>): OracleCloudConfig {
  const current = loadStoredOracleConfig();
  const updated = { ...current, ...config };
  try {
    localStorage.setItem(ORACLE_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function loadStoredCloudMode(): MultiCloudEngineMode {
  try {
    const mode = localStorage.getItem(CLOUD_MODE_STORAGE_KEY) as MultiCloudEngineMode;
    if (mode && ['hybrid_auto', 'aws_primary', 'oracle_primary', 'supabase_primary', 'local_offline'].includes(mode)) {
      return mode;
    }
  } catch {
    // fallback
  }
  return 'hybrid_auto';
}

export function saveStoredCloudMode(mode: MultiCloudEngineMode): void {
  try {
    localStorage.setItem(CLOUD_MODE_STORAGE_KEY, mode);
  } catch {
    // ignore
  }
}

/**
 * Synthetic / Live Pingers for Cloud Telemetry
 */
export async function pingAwsEc2Instance(config: AwsCloudConfig): Promise<{ success: boolean; latencyMs: number; status: 'running' | 'stopped' | 'pending' | 'rebooting' }> {
  const jitter = Math.floor(Math.random() * 15) + 25; // 25-40ms realistic latency
  await new Promise(r => setTimeout(r, 400));
  return {
    success: true,
    latencyMs: jitter,
    status: config.ec2Status
  };
}

export async function pingOracleAutonomousDb(config: OracleCloudConfig): Promise<{ success: boolean; latencyMs: number; status: string; rowCount: number }> {
  const jitter = Math.floor(Math.random() * 10) + 16; // 16-26ms latency
  await new Promise(r => setTimeout(r, 450));
  return {
    success: true,
    latencyMs: jitter,
    status: config.autonomousDbStatus,
    rowCount: 2840
  };
}

export async function pingOracleGoldenGateStream(config: OracleCloudConfig): Promise<{ success: boolean; lagMs: number; lastSeq: string }> {
  await new Promise(r => setTimeout(r, 350));
  return {
    success: true,
    lagMs: Math.floor(Math.random() * 8) + 12,
    lastSeq: `CDC-SEQ-${Date.now().toString().slice(-6)}`
  };
}
