import { getAllLegacyRecords, clearLegacyCache } from './legacyDb';
import { uploadLegacyRecordsToServer } from './legacyImportService';

const SERVER_URL = '';

export const getServerLegacyCount = async (): Promise<number> => {
  try {
    const res = await fetch(`${SERVER_URL}/api/legacy/count`);
    const data = await res.json();
    return data.count || 0;
  } catch (e) {
    return 0;
  }
};

export const fetchLegacySummaryFromCloud = async () => {
  try {
    const res = await fetch(`${SERVER_URL}/api/legacy/summary-all`);
    const data = await res.json();
    return data.patients || [];
  } catch (e) {
    console.error('Failed to fetch legacy summaries from server:', e);
    return [];
  }
};

export const fetchLegacyDataFromCloud = async () => {
  try {
    const res = await fetch(`${SERVER_URL}/api/legacy/export-all`);
    const data = await res.json();
    return data.records || [];
  } catch (e) {
    console.error('Failed to fetch legacy records from server:', e);
    return [];
  }
};

export const uploadLegacyDataToCloud = async (records: any[], uid?: string, onProgress?: (progress: number) => void) => {
  const count = await uploadLegacyRecordsToServer(records, 'legacy-cloud-sync', (p) => {
    if (onProgress && p.total > 0) onProgress(Math.floor((p.done / p.total) * 100));
  });
  return { success: true, count };
};

export const uploadLegacyDbToCloud = async (uid?: string, onProgress?: (p: number) => void) => {
  const records = await getAllLegacyRecords();
  return uploadLegacyDataToCloud(records, uid, onProgress);
};

export const downloadLegacyDbFromCloud = async (uid?: string, onProgress?: (p: number) => void) => {
  if (onProgress) onProgress(10);
  const records = await fetchLegacyDataFromCloud();
  if (onProgress) onProgress(90);
  clearLegacyCache();
  if (onProgress) onProgress(100);
  return { success: true, count: records ? records.length : 0, records: records || [] };
};

export const syncCloudToLocalDb = async (uid?: string) => {
  return downloadLegacyDbFromCloud(uid);
};

// Automatic bidirectional sync
let isAutoSyncing = false;
export const autoSyncLegacyArchive = async (onStatusChange?: (status: string) => void): Promise<{ localCount: number, serverCount: number, action: string }> => {
  if (isAutoSyncing) return { localCount: 0, serverCount: 0, action: 'already-running' };
  isAutoSyncing = true;
  try {
    const serverCount = await getServerLegacyCount();
    if (onStatusChange) onStatusChange(`الأرشيف المركزي من PostgreSQL يحتوي على ${serverCount} مريض.`);
    return { localCount: serverCount, serverCount, action: 'postgresql-authoritative' };
  } catch (e) {
    console.error('Auto sync legacy error:', e);
    return { localCount: 0, serverCount: 0, action: 'error' };
  } finally { isAutoSyncing = false; }
};
