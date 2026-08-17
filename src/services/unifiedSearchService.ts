import type { SearchResult } from '../domain/entities';
import { searchPatients as searchClinicPatients } from './patientService';
import { searchLegacyPatients } from './legacyDb';
import { cacheGet, cacheSet } from './cacheService';

export interface UnifiedPatientSearchResult extends SearchResult {
  isLegacy?: boolean;
}

export async function searchPatientsUnified(
  query: string,
  limit = 50,
  signal?: AbortSignal,
): Promise<UnifiedPatientSearchResult[]> {
  const trimmed = String(query || '').trim();
  if (!trimmed) return [];

  const safeLimit = Math.max(1, Math.min(50, Number(limit) || 50));
  const cacheKey = `${trimmed.toLocaleLowerCase('ar-EG')}::${safeLimit}`;
  if (!signal?.aborted) {
    const cached = cacheGet<UnifiedPatientSearchResult[]>('search', cacheKey);
    if (cached) return cached;
  }
  const results = await Promise.allSettled([
    searchClinicPatients(trimmed, safeLimit, signal),
    searchLegacyPatients(trimmed, signal),
  ]);

  if (signal?.aborted) return [];

  const merged: UnifiedPatientSearchResult[] = [];
  const seen = new Set<string>();

  const append = (items: SearchResult[], isLegacy: boolean) => {
    for (const item of items || []) {
      const patientId = String(item?.patientId || '').trim();
      if (!patientId || seen.has(patientId)) continue;
      seen.add(patientId);
      merged.push({ ...item, isLegacy });
      if (merged.length >= safeLimit) return;
    }
  };

  const clinic = results[0].status === 'fulfilled' ? results[0].value : [];
  const legacy = results[1].status === 'fulfilled' ? results[1].value : [];

  append(clinic, false);
  append(legacy, true);

  const finalResults = merged.slice(0, safeLimit);
  if (!signal?.aborted) cacheSet('search', cacheKey, finalResults, 5_000);
  return finalResults;
}

export default searchPatientsUnified;
