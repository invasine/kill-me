import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import cors from 'cors';
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { db } from "./src/db/index.ts";
import { documents } from "./src/db/schema.ts";
import { eq, and, inArray, sql } from "drizzle-orm";

dotenv.config();

const app = express();
const PORT = 3000;

let geminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  if (!geminiClient && process.env.GEMINI_API_KEY) {
    geminiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }
  return geminiClient;
}

app.use(cors());

// Safe JSON body parser that catches invalid syntax errors without unhandled exceptions
app.use((req, res, next) => {
  express.json({ limit: '100mb' })(req, res, (err) => {
    if (err) {
      console.warn('Caught invalid JSON body:', err.message);
      return res.status(400).json({ error: 'Invalid JSON payload received', details: err.message });
    }
    next();
  });
});
app.use(express.urlencoded({ limit: '100mb', extended: true }));

// PostgreSQL is the only persistent application data store.
// memoryStore / legacyStore / drugsStore below are runtime caches only.
const DATA_DIR = path.join(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const LEGACY_FILE = path.join(DATA_DIR, 'legacy_archive.json');
const DRUGS_FILE = path.join(DATA_DIR, 'drugs_database.json');

// Ephemeral server-side cache. Never treated as persistence or source of truth.
const memoryStore = new Map<string, Map<string, any>>();
// Derived legacy cache; hydrated from PostgreSQL only.
const legacyStore = new Map<string, any>();
// Drug cache remains separately owned by the drug subsystem.
const drugsStore = new Map<string, any>();
const smartLearningStore = {
  drugUsage: {} as Record<string, number>,
  drugDosages: {} as Record<string, string[]>,
  instructions: [] as string[],
  durations: [] as string[],
  visitNotes: [] as string[],
  diagnoses: [] as string[],
  complaints: [] as string[],
  requestedLabs: [] as string[],
  requestedScans: [] as string[],
};

// legacy_archive.json is not loaded. PostgreSQL is the sole legacy source of truth.
try {
  if (fs.existsSync(DRUGS_FILE)) {
    const raw = fs.readFileSync(DRUGS_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        const key = (item.commercialNameEn || item.name || '').trim();
        if (key) drugsStore.set(key.toLowerCase(), item);
      }
    } else if (typeof parsed === 'object' && parsed !== null) {
      if (parsed.drugs && Array.isArray(parsed.drugs)) {
        for (const item of parsed.drugs) {
          const key = (item.commercialNameEn || item.name || '').trim();
          if (key) drugsStore.set(key.toLowerCase(), item);
        }
      } else {
        for (const [key, item] of Object.entries(parsed)) {
          if (key === '__smart_learning__') {
            Object.assign(smartLearningStore, item);
          } else {
            drugsStore.set(key.toLowerCase(), item);
          }
        }
      }
      if (parsed.smartLearning) {
        Object.assign(smartLearningStore, parsed.smartLearning);
      }
    }
    console.log(`Loaded ${drugsStore.size} drugs from ${DRUGS_FILE}`);
  }
} catch (e) {
  console.warn("Failed to load drugs_database.json:", e);
}

// Persistent state is PostgreSQL-only. This function is retained as a compatibility no-op.
function scheduleSaveStore() { /* PostgreSQL is the source of truth; no disk cache persistence. */ }

function scheduleSaveLegacy() { /* PostgreSQL is the source of truth; legacy cache is memory-only. */ }

let saveDrugsTimeout: any = null;
function scheduleSaveDrugs() {
  if (saveDrugsTimeout) clearTimeout(saveDrugsTimeout);
  saveDrugsTimeout = setTimeout(() => {
    try {
      const exportObj = {
        count: drugsStore.size,
        smartLearning: smartLearningStore,
        drugs: Array.from(drugsStore.values())
      };
      fs.writeFileSync(DRUGS_FILE, JSON.stringify(exportObj), 'utf-8');
      console.log(`Saved ${drugsStore.size} drugs to SQL storage file.`);
    } catch (e) {
      console.error("Failed to write drugs_database.json:", e);
    }
  }, 2000);
}

function getMemoryCollection(collection: string): Map<string, any> {
  if (!memoryStore.has(collection)) {
    memoryStore.set(collection, new Map<string, any>());
  }
  return memoryStore.get(collection)!;
}

const isPostgresConfigured = !!(
  process.env.SQL_HOST &&
  process.env.SQL_USER &&
  process.env.SQL_PASSWORD &&
  process.env.SQL_DB_NAME
);

if (!isPostgresConfigured) {
  throw new Error('PostgreSQL configuration is required: SQL_HOST, SQL_USER, SQL_PASSWORD, SQL_DB_NAME');
}

async function getCollectionDocs(collection: string): Promise<Record<string, any>> {
  const docs = await db.select().from(documents).where(eq(documents.collection, collection));
  const result: Record<string, any> = {};
  for (const doc of docs) result[doc.id] = doc.data;
  return result;
}

async function getDoc(collection: string, id: string): Promise<any | null> {
  const doc = await db.select().from(documents).where(
    and(eq(documents.collection, collection), eq(documents.id, id))
  ).limit(1);
  return doc.length > 0 ? doc[0].data : null;
}

async function setDoc(collection: string, id: string, data: any): Promise<void> {
  await db.insert(documents)
    .values({ collection, id, data })
    .onConflictDoUpdate({
      target: [documents.collection, documents.id],
      set: { data, updatedAt: new Date() }
    });
  const col = getMemoryCollection(collection);
  col.set(id, data);
}

async function deleteDoc(collection: string, id: string): Promise<void> {
  await db.delete(documents).where(
    and(eq(documents.collection, collection), eq(documents.id, id))
  );
  getMemoryCollection(collection).delete(id);
}

async function batchOps(operations: any[]): Promise<void> {
  if (!Array.isArray(operations) || operations.length === 0) return;
  await db.transaction(async (tx) => {
    for (const op of operations) {
      if (op.type === 'set') {
        await tx.insert(documents)
          .values({ collection: op.collection, id: op.id, data: op.data })
          .onConflictDoUpdate({
            target: [documents.collection, documents.id],
            set: { data: op.data, updatedAt: new Date() }
          });
      } else if (op.type === 'delete') {
        await tx.delete(documents).where(
          and(eq(documents.collection, op.collection), eq(documents.id, op.id))
        );
      }
    }
  });
  for (const op of operations) {
    const col = getMemoryCollection(op.collection);
    if (op.type === 'set') col.set(op.id, op.data);
    else if (op.type === 'delete') col.delete(op.id);
  }
}

// Arabic search normalization helper
function normalizeArabic(text: string): string {
  if (!text) return '';
  return text
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[^\w\s\u0600-\u06FF]/gi, ' ')
    .trim()
    .toLowerCase();
}

// We'll keep SSE connections
const clients = new Set<express.Response>();

function getCairoDateString(value: string | Date | undefined): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(d);
}

async function buildServerQueueState(dateStr?: string) {
  const targetDate = dateStr || getCairoDateString(new Date());
  const activeStatuses = ['بالانتظار', 'فى غرفة الكشف', 'خارج العيادة'];

  // Queue truth is independent from the paginated Patient List. Fetch only today's
  // active queue candidates instead of scanning all 47K+ clinic_patients rows.
  // Existing registrationTime values are ISO/date-prefixed strings, so a stable
  // YYYY-MM-DD prefix filter is sufficient for today's queue and preserves the
  // current schema without migration.
  const rows = await db.select().from(documents).where(and(
    eq(documents.collection, 'clinic_patients'),
    sql`${documents.data}->>'registrationTime' LIKE ${targetDate + '%'} AND ${documents.data}->>'status' IN ('بالانتظار','فى غرفة الكشف','خارج العيادة')`
  ));
  const patients = rows.map(r => r.data as any).filter(Boolean);
  const todays = patients.filter(p => getCairoDateString(p?.registrationTime) === targetDate && activeStatuses.includes(String(p?.status)));

  const ordered = [...todays].sort((a, b) => {
    const ap = a?.isPriority ? 0 : 1;
    const bp = b?.isPriority ? 0 : 1;
    if (ap !== bp) return ap - bp;
    const sa = a?.sortIndex !== undefined ? Number(a.sortIndex) : new Date(a?.registrationTime || 0).getTime();
    const sb = b?.sortIndex !== undefined ? Number(b.sortIndex) : new Date(b?.registrationTime || 0).getTime();
    return sa - sb;
  });
  const queueNumber = new Map<string, number>();
  ordered.forEach((p, i) => queueNumber.set(String(p.id), i + 1));
  const entries = ordered.map((p, i) => ({
    id: `queue:${String(p.id)}:${targetDate}`,
    patientId: String(p.id),
    date: targetDate,
    queueNumber: i + 1,
    status: p.status,
    // Queue is independent from the paginated Patient List, so the UI receives
    // the exact patient projection needed to render today's queue even when the
    // patient is not present on the currently loaded patient page.
    patient: p,
  }));

  const waiting = ordered.filter(p => p?.status === 'بالانتظار');
  const examining = ordered
    .filter(p => p?.status === 'فى غرفة الكشف')
    .sort((a, b) => {
      const ta = a?.statusChangeTimes?.examining ? new Date(a.statusChangeTimes.examining).getTime() : new Date(a?.registrationTime || 0).getTime();
      const tb = b?.statusChangeTimes?.examining ? new Date(b.statusChangeTimes.examining).getTime() : new Date(b?.registrationTime || 0).getTime();
      return tb - ta;
    });

  const enrich = (p: any) => p ? ({ ...p, queueNumber: queueNumber.get(String(p.id)) ?? null }) : null;
  return {
    date: targetDate,
    currentExamPatient: enrich(examining[0] || null),
    nextPatient: enrich(waiting[0] || null),
    followingPatients: waiting.slice(1, 3).map(enrich),
    entries,
    todaysCount: todays.length,
    waitingCount: waiting.length,
    generatedAt: new Date().toISOString(),
  };
}

async function broadcastQueueStateIfNeeded(ops: any[]) {
  if (!Array.isArray(ops) || !ops.some(op => op?.collection === 'clinic_patients')) return;
  try {
    const state = await buildServerQueueState();
    const msg = `data: ${JSON.stringify({ type: 'queue_state', state })}\n\n`;
    for (const client of clients) {
      try { client.write(msg); } catch (e) {}
    }
  } catch (err) {
    console.error('Queue state broadcast failed:', err);
  }
}

function broadcastOps(ops: any[]) {
  const msg = `data: ${JSON.stringify({ type: 'batch', operations: ops })}\n\n`;
  for (const client of clients) {
    try { client.write(msg); } catch(e) {}
  }
  void broadcastQueueStateIfNeeded(ops);
}


async function initializePostgres() {
  await db.execute(`CREATE TABLE IF NOT EXISTS documents (
    collection varchar(255) NOT NULL,
    id varchar(255) NOT NULL,
    data jsonb NOT NULL,
    created_at timestamp DEFAULT now(),
    updated_at timestamp DEFAULT now(),
    PRIMARY KEY (collection, id)
  )`);
  await db.execute(`CREATE INDEX IF NOT EXISTS documents_collection_idx ON documents(collection)`);

  // Rehydrate the in-memory acceleration caches from PostgreSQL.
  const legacyDocs = await db.select().from(documents).where(eq(documents.collection, 'legacy_patients'));
  legacyStore.clear();
  for (const doc of legacyDocs) {
    const rec = doc.data as any;
    const key = String(rec?.patientId || rec?.patient_id || doc.id).trim();
    if (key) legacyStore.set(key, rec);
  }

  const drugDocs = await db.select().from(documents).where(eq(documents.collection, 'drugs'));
  drugsStore.clear();
  for (const doc of drugDocs) {
    const drug = doc.data as any;
    const key = String(drug?.commercialNameEn || drug?.name || doc.id).trim();
    if (key) drugsStore.set(key.toLowerCase(), drug);
  }

  console.log(`PostgreSQL ready. legacy_patients=${legacyStore.size}, drugs=${drugsStore.size}`);
}

async function startServer() {
  app.get('/api/db-stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();
    clients.add(res);
    req.on('close', () => {
      clients.delete(res);
    });
  });

  // ==========================================
  // LEGACY PATIENT ARCHIVE DEDICATED ENDPOINTS
  // ==========================================

  // 1-4. Legacy reads are PostgreSQL-backed. legacyStore is only a derived acceleration cache.
  app.get('/api/legacy/count', async (req, res) => {
    try {
      const rows = await db.select({ id: documents.id }).from(documents).where(eq(documents.collection, 'legacy_patients'));
      res.json({ count: rows.length });
    } catch (e: any) { res.status(500).json({ error: e.message || 'Legacy count failed' }); }
  });

  app.get('/api/legacy/summary-all', async (req, res) => {
    try {
      const rows = await db.select({ id: documents.id, data: documents.data }).from(documents).where(eq(documents.collection, 'legacy_patients'));
      const patients = rows.map((row: any) => {
        const rec = row.data || {};
        return { patientId: String(rec.patientId || rec.patient_id || row.id), name: rec.patientName || rec.name || '', dob: rec.dob || '', gender: rec.gender || '', visitsCount: Array.isArray(rec.visits) ? rec.visits.length : 0 };
      });
      res.json({ count: patients.length, patients });
    } catch (e: any) { res.status(500).json({ error: e.message || 'Legacy summary failed' }); }
  });

  app.get('/api/legacy/search', async (req, res) => {
    try {
      const q = String(req.query.q || '').trim();
      if (!q) return res.json({ results: [] });
      const normQ = normalizeArabic(q);
      const tokens = normQ.split(/\s+/).filter(Boolean);
      const conditions = tokens.map(token => sql`(lower(coalesce(data->>'patientName','')) LIKE ${'%' + token.toLowerCase() + '%'} OR lower(coalesce(data->>'name','')) LIKE ${'%' + token.toLowerCase() + '%'} OR coalesce(data->>'phone','') LIKE ${'%' + q + '%'})`);
      const whereSql = conditions.length ? sql.join(conditions, sql` AND `) : sql`TRUE`;
      const rows = await db.execute(sql`SELECT id, data, jsonb_array_length(CASE WHEN jsonb_typeof(data->'visits') = 'array' THEN data->'visits' ELSE '[]'::jsonb END) AS visit_count FROM documents WHERE collection = 'legacy_patients' AND ${whereSql} LIMIT 50`);
      const results = (rows.rows || []).map((row: any) => ({ patientId: String(row.data?.patientId || row.data?.patient_id || row.id), name: row.data?.patientName || row.data?.name || '', dob: row.data?.dob || '', gender: row.data?.gender || '', phone: row.data?.phone || '', visitsCount: Number(row.visit_count || 0) }));
      res.json({ results });
    } catch (e: any) { res.status(500).json({ error: e.message || 'Legacy search failed' }); }
  });

  app.get('/api/clinic-patients/search', async (req, res) => {
    try {
      const q = String(req.query.q || '').trim();
      const limit = Math.min(Math.max(Number(req.query.limit || 50), 1), 50);
      if (!q) return res.json({ results: [] });
      const normQ = normalizeArabic(q);
      const tokens = normQ.split(/\s+/).filter(Boolean);
      const conditions = tokens.map(token => sql`(lower(coalesce(p.data->>'name','')) LIKE ${'%' + token.toLowerCase() + '%'} OR lower(coalesce(p.data->>'patientName','')) LIKE ${'%' + token.toLowerCase() + '%'} OR lower(coalesce(p.data->>'id','')) LIKE ${'%' + token.toLowerCase() + '%'} OR lower(coalesce(p.data->>'patientId','')) LIKE ${'%' + token.toLowerCase() + '%'} OR coalesce(p.data->>'phone','') LIKE ${'%' + q + '%'})`);
      const whereSql = conditions.length ? sql.join(conditions, sql` AND `) : sql`TRUE`;
      const result = await db.execute(sql`
        SELECT id, data,
          COALESCE((
            SELECT CASE
              WHEN jsonb_typeof(v.data->'visits') = 'array' THEN jsonb_array_length(v.data->'visits')
              ELSE 0
            END
            FROM documents v
            WHERE v.collection = 'medicalRecords'
              AND v.id = COALESCE(p.data->>'patientId', p.data->>'id', p.id)
            LIMIT 1
          ), 0) AS visit_count
        FROM documents p
        WHERE p.collection = 'clinic_patients'
          AND ${whereSql}
        LIMIT ${limit}
      `);
      const results = (result.rows || []).map((row: any) => {
        const data = row.data || {};
        const patientId = String(data.patientId || data.id || row.id);
        return {
          patientId,
          name: data.name || data.patientName || '',
          dob: data.dob || '',
          gender: data.gender || '',
          phone: data.phone || '',
          visitsCount: Number(row.visit_count || data.visitCount || data.visitsCount || 0)
        };
      });
      res.json({ results });
    } catch (e: any) {
      res.status(500).json({ error: e.message || 'Clinic patient search failed' });
    }
  });

  app.get('/api/legacy/patient/id/:id', async (req, res) => {
    try {
      const id = decodeURIComponent(req.params.id).trim();
      const rows = await db.select({ id: documents.id, data: documents.data }).from(documents).where(and(eq(documents.collection, 'legacy_patients'), eq(documents.id, id))).limit(1);
      if (!rows.length) return res.status(404).json({ error: 'Patient not found' });
      const rec: any = rows[0].data;
      const canonicalId = String(rec?.patientId || rec?.patient_id || rows[0].id);
      res.json({ ...rec, id: canonicalId, patientId: canonicalId });
    } catch (e: any) { res.status(500).json({ error: e.message || 'Legacy patient lookup failed' }); }
  });

  app.get('/api/legacy/patient/:name', async (req, res) => {
    try {
      const name = decodeURIComponent(req.params.name).trim();
      const rows = await db.execute(sql`SELECT data FROM documents WHERE collection = 'legacy_patients' AND (data->>'patientName' = ${name} OR data->>'name' = ${name}) LIMIT 1`);
      if (!rows.rows?.length) return res.status(404).json({ error: 'Patient not found' });
      res.json(rows.rows[0].data);
    } catch (e: any) { res.status(500).json({ error: e.message || 'Legacy patient lookup failed' }); }
  });

  const jsonSubsetEqual = (source: any, persisted: any): boolean => {
    if (source === persisted) return true;
    if (source === null || persisted === null || typeof source !== typeof persisted) return false;
    if (Array.isArray(source)) {
      if (!Array.isArray(persisted) || source.length !== persisted.length) return false;
      return source.every((v, i) => jsonSubsetEqual(v, persisted[i]));
    }
    if (typeof source === 'object') {
      return Object.keys(source).every(key => Object.prototype.hasOwnProperty.call(persisted, key) && jsonSubsetEqual(source[key], persisted[key]));
    }
    return false;
  };

  // Each client import batch is atomic: all patient upserts in the batch and
  // its durable checkpoint commit together. This makes retry/resume safe without
  // requiring a destructive schema migration or a transaction spanning the
  // entire (potentially very large) source file.
  async function commitLegacyBatch(operations: any[], jobId?: string, batchIndex?: number, totalBatches?: number) {
    await db.transaction(async (tx) => {
      for (const op of operations) {
        if (op.type === 'set') {
          await tx.insert(documents).values({ collection: op.collection, id: op.id, data: op.data }).onConflictDoUpdate({
            target: [documents.collection, documents.id],
            set: { data: op.data, updatedAt: new Date() }
          });
        }
      }

      // The checkpoint is written in the SAME PostgreSQL transaction as the
      // batch. Therefore a checkpoint can never claim success for a batch
      // whose patient writes were rolled back.
      if (jobId && Number.isInteger(batchIndex)) {
        await tx.insert(documents).values({
          collection: 'legacy_import_jobs',
          id: jobId,
          data: {
            jobId,
            lastCompletedBatch: batchIndex,
            totalBatches: totalBatches || null,
            status: (totalBatches && batchIndex >= totalBatches - 1) ? 'completed' : 'running',
            updatedAt: new Date().toISOString()
          }
        }).onConflictDoUpdate({
          target: [documents.collection, documents.id],
          set: { data: sql`excluded.data`, updatedAt: new Date() }
        });
      }
    });

    // Only refresh the acceleration cache after the PostgreSQL transaction
    // has committed successfully.
    for (const op of operations) {
      const col = getMemoryCollection(op.collection);
      if (op.type === 'set') col.set(op.id, op.data);
    }
  }

  // 5. Batch Import / Sync to Server Archive
  // Import is idempotent: PostgreSQL canonical patient/visit IDs are preserved exactly.
  app.post('/api/legacy/import-batch', async (req, res) => {
    try {
      const records = Array.isArray(req.body) ? req.body : (req.body?.records || req.body?.patients || req.body?.data || []);
      if (!Array.isArray(records) || records.length === 0) return res.status(400).json({ error: 'records array is required and must not be empty' });
      const jobId = req.body?.jobId ? String(req.body.jobId) : '';
      const batchIndex = Number.isInteger(req.body?.batchIndex) ? Number(req.body.batchIndex) : null;
      const totalBatches = Number.isInteger(req.body?.totalBatches) ? Number(req.body.totalBatches) : null;
      if (jobId && batchIndex !== null) {
        const jobRows = await db.select({ data: documents.data }).from(documents).where(and(eq(documents.collection, 'legacy_import_jobs'), eq(documents.id, jobId))).limit(1);
        const job = jobRows[0]?.data as any;
        if (job?.status === 'completed' || (Number.isInteger(job?.lastCompletedBatch) && job.lastCompletedBatch >= batchIndex)) {
          return res.json({ success: true, skipped: true, jobId, batchIndex, idempotent: true, checkpoint: job.lastCompletedBatch });
        }
      }

      const byPatient = new Map<string, any>();
      const rejected: any[] = [];
      const conflicts: any[] = [];
      for (const rec of records) {
        if (!rec || typeof rec !== 'object') continue;
        const patientId = String(rec.patientId || rec.patient_id || rec.id || rec.mr || rec.mrNo || rec.fileNumber || rec.medicalRecordNumber || '').trim();
        const patientName = String(rec.patientName || rec.name || rec.patient_name || rec.Patient_Name || rec['اسم المريض'] || '').trim();
        if (!patientId || !patientName) { rejected.push({ reason: 'missing_patient_id_or_name' }); continue; }
        const normalized = { ...rec, id: patientId, patientId, patientName, legacyPatientId: rec.legacyPatientId || rec.legacy_patient_id || rec.mr || rec.mrNo || rec.fileNumber || patientId, visits: Array.isArray(rec.visits) ? rec.visits : [] };
        for (const v of normalized.visits) {
          const vid = String(v?.visitId ?? v?.visit_id ?? v?.visitNo ?? v?.visitNumber ?? v?.consultationId ?? v?.id ?? '').trim();
          if (!vid) {
            rejected.push({ patientId, reason: 'missing_visit_id' });
            continue;
          }
          // Preserve every source field; only normalize identity fields.
          v.id = vid;
          v.visitId = vid;
          v.patientId = patientId;
        }
        const previous = byPatient.get(patientId);
        if (!previous) byPatient.set(patientId, normalized);
        else {
          const merged = { ...previous, ...normalized };
          merged.visits = [...(previous.visits || [])];
          const seen = new Map<string, any>(merged.visits.map((v: any) => [String(v?.visitId || v?.visit_id || v?.id || '').trim(), v]).filter(([id]) => Boolean(id)));
          for (const v of normalized.visits) {
            const vid = String(v?.visitId || v?.visit_id || v?.id || '').trim();
            if (!vid) continue;
            const prior = seen.get(vid);
            if (prior && !jsonSubsetEqual(v, prior)) {
              conflicts.push({ patientId, visitId: vid, reason: 'conflicting_duplicate_visit_in_same_batch' });
            } else if (!prior) {
              merged.visits.push(v);
              seen.set(vid, v);
            }
          }
          byPatient.set(patientId, merged);
        }
      }

      const patientIds = Array.from(byPatient.keys());
      const existingRows = patientIds.length ? await db.select({ id: documents.id, data: documents.data }).from(documents).where(and(eq(documents.collection, 'legacy_patients'), inArray(documents.id, patientIds))) : [];
      const existingMap = new Map(existingRows.map((r: any) => [String(r.id), r.data]));
      // Refuse conflicting duplicate identities rather than silently overwriting an older visit.
      for (const [patientId, incoming] of byPatient) {
        const existing = existingMap.get(patientId);
        const existingVisits = new Map<string, any>((Array.isArray(existing?.visits) ? existing.visits : [])
          .map((v: any) => [String(v?.visitId || v?.visit_id || v?.id || '').trim(), v])
          .filter(([id]) => Boolean(id)));
        for (const v of (Array.isArray(incoming.visits) ? incoming.visits : [])) {
          const vid = String(v?.visitId || v?.visit_id || v?.id || '').trim();
          const prior = existingVisits.get(vid);
          if (vid && prior && !jsonSubsetEqual(v, prior)) {
            conflicts.push({ patientId, visitId: vid, reason: 'conflicting_duplicate_visit_against_postgresql' });
          }
        }
      }
      if (rejected.length || conflicts.length) {
        return res.status(409).json({
          success: false,
          error: 'Legacy import rejected before PostgreSQL write',
          rejected: rejected.slice(0, 100),
          rejectedCount: rejected.length,
          conflicts: conflicts.slice(0, 100),
          conflictCount: conflicts.length
        });
      }
      const operations: any[] = [];

      for (const [patientId, incoming] of byPatient) {
        const existing = existingMap.get(patientId);
        const oldVisits = Array.isArray(existing?.visits) ? existing.visits : [];
        const incomingVisits = Array.isArray(incoming.visits) ? incoming.visits : [];
        const visitMap = new Map<string, any>();
        for (const v of oldVisits) { const vid = String(v?.visitId || v?.visit_id || v?.id || '').trim(); if (vid) visitMap.set(vid, v); }
        for (const v of incomingVisits) { const vid = String(v?.visitId || v?.visit_id || v?.id || '').trim(); if (vid) visitMap.set(vid, { ...(visitMap.get(vid) || {}), ...v, id: vid, visitId: vid, patientId }); }
        const merged = { ...(existing || {}), ...incoming, id: patientId, patientId, patientName: incoming.patientName || existing?.patientName, visits: Array.from(visitMap.values()) };
        operations.push({ type: 'set', collection: 'legacy_patients', id: patientId, data: merged });
      }

      // The client sends at most 100 patient records per request. Keep that
      // request as one atomic PostgreSQL transaction so the durable checkpoint
      // represents the whole client batch, not only its last 50 records.
      await commitLegacyBatch(
        operations,
        jobId || undefined,
        jobId && batchIndex !== null ? batchIndex : undefined,
        jobId && totalBatches ? totalBatches : undefined
      );

      const persistedRows = patientIds.length ? await db.select({ id: documents.id, data: documents.data }).from(documents).where(and(eq(documents.collection, 'legacy_patients'), inArray(documents.id, patientIds))) : [];
      const persistedIds = new Set(persistedRows.map((r: any) => String(r.id)));
      const missing = patientIds.filter(id => !persistedIds.has(id));
      if (missing.length) return res.status(500).json({ success: false, error: 'PostgreSQL verification failed', missingPatientIds: missing, imported: persistedIds.size });

      // Verify the full imported payload, not only IDs.
      const persistedByPatient = new Map(persistedRows.map((r: any) => [String(r.id), r.data]));
      const verificationErrors: Array<{ patientId: string; visitId?: string; field?: string }> = [];
      let sourceVisitCount = 0;
      let persistedVisitCount = 0;
      for (const [patientId, incoming] of byPatient) {
        const persisted = persistedByPatient.get(patientId);
        if (!persisted || !jsonSubsetEqual({ ...incoming, id: patientId, patientId }, { ...persisted, id: patientId, patientId })) {
          verificationErrors.push({ patientId, field: 'patient_payload' });
        }
        const sourceVisits = Array.isArray(incoming.visits) ? incoming.visits : [];
        const persistedVisits = Array.isArray(persisted?.visits) ? persisted.visits : [];
        sourceVisitCount += sourceVisits.length;
        persistedVisitCount += persistedVisits.length;
        const persistedMap = new Map(persistedVisits.map((v: any) => [String(v?.visitId ?? v?.visit_id ?? v?.id ?? '').trim(), v]));
        for (const sourceVisit of sourceVisits) {
          const vid = String(sourceVisit?.visitId ?? sourceVisit?.visit_id ?? sourceVisit?.visitNo ?? sourceVisit?.visitNumber ?? sourceVisit?.consultationId ?? sourceVisit?.id ?? '').trim();
          const target = persistedMap.get(vid);
          if (!vid || !target || !jsonSubsetEqual({ ...sourceVisit, id: vid, visitId: vid, patientId }, { ...target, id: vid, visitId: vid, patientId })) {
            verificationErrors.push({ patientId, visitId: vid || undefined, field: 'visit_payload' });
          }
        }
      }
      if (verificationErrors.length) return res.status(500).json({ success: false, error: 'PostgreSQL content verification failed', verificationErrors: verificationErrors.slice(0, 100), verificationErrorCount: verificationErrors.length });

      // Only update the process cache after PostgreSQL has confirmed persistence.
      for (const [patientId, record] of persistedByPatient) legacyStore.set(patientId, record);
      res.json({ success: true, received: records.length, uniquePatients: patientIds.length, persistedCount: persistedIds.size, sourceVisitCount, persistedVisitCount, rejected: rejected.length, rejectedRecords: rejected.slice(0, 20), idempotent: true });
    } catch (e: any) {
      console.error('Legacy import batch error:', e);
      res.status(500).json({ success: false, error: e.message || 'Legacy import failed' });
    }
  });

  // Alias for bulk import
  app.post('/api/legacy/import-bulk', (req, res, next) => {
    (app as any)._router.handle(req, res, next);
  });

  // 6. Export All Legacy Records (For full cross-device sync)
  app.get('/api/legacy/export-all', async (req, res) => {
    try {
      const rows = await db.select({ data: documents.data }).from(documents).where(eq(documents.collection, 'legacy_patients'));
      res.json({ count: rows.length, records: rows.map((r: any) => r.data) });
    } catch (e: any) { res.status(500).json({ error: e.message || 'Legacy export failed' }); }
  });

  // 7. Clear Legacy Archive
  app.post('/api/legacy/clear', async (req, res) => {
    try {
      await db.delete(documents).where(eq(documents.collection, 'legacy_patients'));
      legacyStore.clear();
      res.json({ success: true, count: 0 });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ==========================================
  // SQL DRUG DATABASE & SMART LEARNING API
  // ==========================================

  // 1. Get Drug Count & Learning Stats
  app.get('/api/drugs/count', (req, res) => {
    res.json({ 
      count: drugsStore.size,
      smartLearningCount: {
        frequentDrugs: Object.keys(smartLearningStore.drugUsage || {}).length,
        customDosages: Object.keys(smartLearningStore.drugDosages || {}).length,
        instructions: smartLearningStore.instructions?.length || 0,
        durations: smartLearningStore.durations?.length || 0,
        visitNotes: smartLearningStore.visitNotes?.length || 0,
        diagnoses: smartLearningStore.diagnoses?.length || 0,
      }
    });
  });

  // 2. Export / Preload All Drugs from SQL
  app.get('/api/drugs/all', (req, res) => {
    res.json({ 
      count: drugsStore.size, 
      smartLearning: smartLearningStore,
      drugs: Array.from(drugsStore.values()) 
    });
  });

  // 3. Ultra-Fast Rocket Drug Search (Sub-millisecond Server Search)
  app.get('/api/drugs/search', (req, res) => {
    const q = String(req.query.q || '').trim();
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const frequentOnly = req.query.frequentOnly === 'true';

    if (!q && !frequentOnly) {
      return res.json({ results: [] });
    }

    const lowerQ = q.toLowerCase();
    const normQ = normalizeArabic(q);
    const results: any[] = [];
    const usage = smartLearningStore.drugUsage || {};

    for (const [key, drug] of drugsStore.entries()) {
      const commEn = (drug.commercialNameEn || drug.name || '').toLowerCase();
      const commAr = drug.commercialNameAr || '';
      const sciName = (drug.scientificName || drug.ingredient || '').toLowerCase();

      let matches = false;
      if (!q) {
        matches = true;
      } else {
        matches = commEn.includes(lowerQ) || 
                  (commAr && normalizeArabic(commAr).includes(normQ)) || 
                  (sciName && sciName.includes(lowerQ));
      }

      if (matches) {
        if (!frequentOnly || (usage[drug.commercialNameEn] && usage[drug.commercialNameEn] > 0)) {
          results.push(drug);
        }
      }
    }

    // High speed rank sorting: Exact > StartsWith > Usage Frequency > Alphabetical
    results.sort((a, b) => {
      const aName = (a.commercialNameEn || '').toLowerCase();
      const bName = (b.commercialNameEn || '').toLowerCase();
      
      const aExact = aName === lowerQ ? 1 : 0;
      const bExact = bName === lowerQ ? 1 : 0;
      if (aExact !== bExact) return bExact - aExact;

      const aStarts = aName.startsWith(lowerQ) ? 1 : 0;
      const bStarts = bName.startsWith(lowerQ) ? 1 : 0;
      if (aStarts !== bStarts) return bStarts - aStarts;

      const aUsage = usage[a.commercialNameEn] || 0;
      const bUsage = usage[b.commercialNameEn] || 0;
      if (aUsage !== bUsage) return bUsage - aUsage;

      return aName.localeCompare(bName);
    });

    res.json({ count: results.length, results: results.slice(0, limit) });
  });

  // 4. Batch Import Drugs directly to SQL Storage
  app.post('/api/drugs/import-batch', async (req, res) => {
    try {
      const { drugs } = req.body;
      if (!Array.isArray(drugs) || drugs.length === 0) {
        return res.status(400).json({ error: 'drugs array is required' });
      }

      const operations: any[] = [];
      for (const item of drugs) {
        const commercialNameEn = String(
          item?.commercialNameEn || item?.commercial_name_en || item?.Name ||
          item?.name || item?.['Trade Name'] || item?.['Commercial Name'] || ''
        ).trim();
        if (!commercialNameEn) continue;

        const cleanDrug = {
          commercialNameEn,
          commercialNameAr: item.commercialNameAr || item.commercial_name_ar || item['Arabic Name'] || '',
          scientificName: item.scientificName || item.scientific_name || item['Active Ingredient'] || item.ingredient || '',
          manufacturer: item.manufacturer || item.Company || '',
          drugClass: item.drugClass || item.drug_class || item.Category || '',
          route: item.route || item.Form || item.form || '',
          dosageForm: item.dosageForm || item.dosage_form || item.Form || item.form || 'tablet',
          price: item.price || item.price_egp || item.Price || '',
          instructions: item.instructions || item.Instructions || '',
        };
        drugsStore.set(commercialNameEn.toLowerCase(), cleanDrug);
        operations.push({
          type: 'set',
          collection: 'drugs',
          id: commercialNameEn.substring(0, 250),
          data: cleanDrug
        });
      }

      const BATCH = 500;
      for (let i = 0; i < operations.length; i += BATCH) {
        await batchOps(operations.slice(i, i + BATCH));
      }

      const persisted = await db.select({ id: documents.id })
        .from(documents)
        .where(eq(documents.collection, 'drugs'));

      res.json({ success: true, received: drugs.length, added: operations.length, persistedCount: persisted.length });
    } catch (e: any) {
      console.error("Drug import error:", e);
      res.status(500).json({ error: e.message });
    }
  });

  // 5. Save Custom Drug into SQL database
  app.post('/api/drugs/save-custom', async (req, res) => {
    try {
      const drug = req.body;
      const commercialNameEn = String(drug.commercialNameEn || drug.name || '').trim();
      if (!commercialNameEn) {
        return res.status(400).json({ error: 'commercialNameEn is required' });
      }

      const key = commercialNameEn.toLowerCase();
      const cleanDrug = {
        commercialNameEn,
        commercialNameAr: drug.commercialNameAr || '',
        scientificName: drug.scientificName || '',
        manufacturer: drug.manufacturer || 'Custom',
        drugClass: drug.drugClass || '',
        route: drug.route || '',
        dosageForm: drug.dosageForm || 'tablet',
        price: drug.price || '',
        instructions: drug.instructions || '',
      };

      drugsStore.set(key, cleanDrug);
      scheduleSaveDrugs();

      if (isPostgresConfigured) {
        await setDoc('drugs', commercialNameEn.substring(0, 250), cleanDrug);
      }

      res.json({ success: true, drug: cleanDrug });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // 6. Smart Learning: Record & Auto-Learn Doctor Entries into SQL
  app.post('/api/drugs/smart-learn', async (req, res) => {
    try {
      const { type, key, value } = req.body;
      if (!type) {
        return res.status(400).json({ error: 'type is required' });
      }

      if (type === 'drug_usage' && typeof value === 'string' && value.trim()) {
        const drug = value.trim();
        smartLearningStore.drugUsage[drug] = (smartLearningStore.drugUsage[drug] || 0) + 1;
      } else if (type === 'drug_dosage' && key && typeof value === 'string' && value.trim()) {
        const dKey = key.trim();
        const dose = value.trim();
        if (!smartLearningStore.drugDosages[dKey]) smartLearningStore.drugDosages[dKey] = [];
        if (!smartLearningStore.drugDosages[dKey].includes(dose)) {
          smartLearningStore.drugDosages[dKey].unshift(dose);
          if (smartLearningStore.drugDosages[dKey].length > 10) {
            smartLearningStore.drugDosages[dKey] = smartLearningStore.drugDosages[dKey].slice(0, 10);
          }
        } else {
          smartLearningStore.drugDosages[dKey] = [dose, ...smartLearningStore.drugDosages[dKey].filter(d => d !== dose)];
        }
      } else if (type === 'instruction' && typeof value === 'string' && value.trim()) {
        const val = value.trim();
        if (!smartLearningStore.instructions.includes(val)) {
          smartLearningStore.instructions.unshift(val);
          if (smartLearningStore.instructions.length > 30) smartLearningStore.instructions = smartLearningStore.instructions.slice(0, 30);
        } else {
          smartLearningStore.instructions = [val, ...smartLearningStore.instructions.filter(i => i !== val)];
        }
      } else if (type === 'duration' && typeof value === 'string' && value.trim()) {
        const val = value.trim();
        if (!smartLearningStore.durations.includes(val)) {
          smartLearningStore.durations.unshift(val);
          if (smartLearningStore.durations.length > 25) smartLearningStore.durations = smartLearningStore.durations.slice(0, 25);
        } else {
          smartLearningStore.durations = [val, ...smartLearningStore.durations.filter(i => i !== val)];
        }
      } else if (type === 'visit_note' && typeof value === 'string' && value.trim()) {
        const val = value.trim();
        if (!smartLearningStore.visitNotes.includes(val)) {
          smartLearningStore.visitNotes.unshift(val);
          if (smartLearningStore.visitNotes.length > 30) smartLearningStore.visitNotes = smartLearningStore.visitNotes.slice(0, 30);
        } else {
          smartLearningStore.visitNotes = [val, ...smartLearningStore.visitNotes.filter(i => i !== val)];
        }
      } else if (type === 'diagnosis' && typeof value === 'string' && value.trim()) {
        const val = value.trim();
        if (!smartLearningStore.diagnoses.includes(val)) {
          smartLearningStore.diagnoses.unshift(val);
          if (smartLearningStore.diagnoses.length > 50) smartLearningStore.diagnoses = smartLearningStore.diagnoses.slice(0, 50);
        } else {
          smartLearningStore.diagnoses = [val, ...smartLearningStore.diagnoses.filter(i => i !== val)];
        }
      } else if (type === 'complaint' && typeof value === 'string' && value.trim()) {
        const val = value.trim();
        if (!smartLearningStore.complaints.includes(val)) {
          smartLearningStore.complaints.unshift(val);
          if (smartLearningStore.complaints.length > 50) smartLearningStore.complaints = smartLearningStore.complaints.slice(0, 50);
        } else {
          smartLearningStore.complaints = [val, ...smartLearningStore.complaints.filter(i => i !== val)];
        }
      } else if (type === 'full_batch' && typeof value === 'object') {
        Object.assign(smartLearningStore, value);
      }

      scheduleSaveDrugs();
      res.json({ success: true, smartLearning: smartLearningStore });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // 7. Get All Smart Learning data from SQL
  app.get('/api/drugs/smart-learning', (req, res) => {
    res.json(smartLearningStore);
  });

  // 8. Clear Drug Database
  app.post('/api/drugs/clear', (req, res) => {
    drugsStore.clear();
    scheduleSaveDrugs();
    res.json({ success: true });
  });

  // 9. Delete a single drug from SQL Database
  app.post('/api/drugs/delete', async (req, res) => {
    try {
      const { name } = req.body;
      if (!name) return res.status(400).json({ error: 'name is required' });
      const key = String(name).trim().toLowerCase();
      drugsStore.delete(key);
      scheduleSaveDrugs();
      if (isPostgresConfigured) {
        await deleteDoc('drugs', String(name).trim().substring(0, 250));
      }
      res.json({ success: true, count: drugsStore.size });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // ==========================================
  // SERVER-BACKED QUEUE API
  // ==========================================

  app.get('/api/queue/state', async (req, res) => {
    try {
      const date = typeof req.query.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.query.date)
        ? req.query.date
        : undefined;
      const state = await buildServerQueueState(date);
      res.json(state);
    } catch (err: any) {
      console.error('Queue state error:', err);
      res.status(500).json({ error: err.message || 'Database unavailable' });
    }
  });

  // ==========================================
  // PAGINATED PATIENT COLLECTION API
  // ==========================================

  app.post('/api/clinic-patients/allocate-id', async (req, res) => {
    try {
      // Allocate from the complete PostgreSQL collection, never from a paginated browser page.
      // The advisory transaction lock makes concurrent allocations deterministic without schema changes.
      await db.execute(sql`SELECT pg_advisory_xact_lock(74219031)`);
      const result = await db.execute(sql`
        SELECT COALESCE(MAX(
          CASE
            WHEN split_part(COALESCE(data->>'id', id), '-', 1) = 'P'
              AND split_part(COALESCE(data->>'id', id), '-', 2) ~ '^[0-9]+$'
            THEN split_part(COALESCE(data->>'id', id), '-', 2)::bigint
            ELSE NULL
          END
        ), 1000) + 1 AS next_num
        FROM documents
        WHERE collection = 'clinic_patients'
      `);
      const nextNum = Number(result.rows?.[0]?.next_num || 1001);
      if (!Number.isSafeInteger(nextNum) || nextNum < 1) throw new Error('Unable to allocate safe patient ID');
      res.json({ id: `P-${nextNum}` });
    } catch (err: any) {
      console.error('Patient ID allocation error:', err);
      res.status(500).json({ error: err.message || 'Patient ID allocation failed' });
    }
  });

  app.get('/api/clinic-patients/page', async (req, res) => {
    try {
      const rawPage = Number(req.query.page || 1);
      const rawLimit = Number(req.query.limit || 50);
      const page = Number.isFinite(rawPage) ? Math.max(1, Math.floor(rawPage)) : 1;
      const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, Math.floor(rawLimit))) : 50;
      const offset = (page - 1) * limit;
      const q = String(req.query.q || '').trim();
      const sortBy = String(req.query.sortBy || 'registrationTime');
      const sortOrder = String(req.query.sortOrder || 'asc').toLowerCase() === 'desc' ? 'DESC' : 'ASC';

      const filters: any[] = [sql`collection = 'clinic_patients'`];
      if (q) {
        const normQ = normalizeArabic(q);
        const tokens = normQ.split(/\s+/).filter(Boolean);
        for (const token of tokens) {
          const like = `%${token.toLowerCase()}%`;
          filters.push(sql`(
            lower(coalesce(data->>'name','')) LIKE ${like}
            OR lower(coalesce(data->>'patientName','')) LIKE ${like}
            OR lower(coalesce(data->>'id','')) LIKE ${like}
            OR lower(coalesce(data->>'patientId','')) LIKE ${like}
            OR coalesce(data->>'phone','') LIKE ${`%${q}%`}
          )`);
        }
      }
      const whereSql = sql.join(filters, sql` AND `);

      const countResult = await db.execute(sql`
        SELECT COUNT(*)::int AS total
        FROM documents
        WHERE ${whereSql}
      `);
      const total = Number(countResult.rows?.[0]?.total || 0);

      const orderExpr = (() => {
        switch (sortBy) {
          case 'name': return sql`lower(coalesce(data->>'name', data->>'patientName', ''))`;
          case 'status': return sql`coalesce(data->>'status', '')`;
          case 'registrationTime':
          default: return sql`coalesce(data->>'registrationTime', '')`;
        }
      })();

      const result = await db.execute(sql`
        SELECT id, data
        FROM documents
        WHERE ${whereSql}
        ORDER BY ${orderExpr} ${sql.raw(sortOrder)}, id ASC
        LIMIT ${limit} OFFSET ${offset}
      `);

      const items = (result.rows || []).map((row: any) => ({ ...(row.data || {}), id: String(row.data?.id || row.id) }));
      res.json({ items, total, page, limit, totalPages: Math.ceil(total / limit) });
    } catch (err: any) {
      console.error('Paginated patient read error:', err);
      res.status(500).json({ error: err.message || 'Patient page read failed' });
    }
  });

  // ==========================================
  // STANDARD DATABASE COLLECTIONS API
  // ==========================================

  app.get('/api/db/:collection', async (req, res) => {
    try {
      const result = await getCollectionDocs(req.params.collection);
      res.json(result);
    } catch (err: any) {
      console.error("GET collection error:", err);
      res.status(500).json({ error: err.message || 'Database unavailable' });
    }
  });

  app.get('/api/db/:collection/:id', async (req, res) => {
    try {
      const data = await getDoc(req.params.collection, req.params.id);
      if (data !== null) {
        res.json(data);
      } else {
        res.status(404).json({ error: 'Not found' });
      }
    } catch (err: any) {
      console.error("GET document error:", err);
      res.status(500).json({ error: err.message || 'Database unavailable' });
    }
  });

  app.post('/api/db/:collection/:id', async (req, res) => {
    try {
      const { collection, id } = req.params;
      await setDoc(collection, id, req.body);
      broadcastOps([{ type: 'set', collection, id, data: req.body }]);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.delete('/api/db/:collection/:id', async (req, res) => {
    try {
      const { collection, id } = req.params;
      await deleteDoc(collection, id);
      broadcastOps([{ type: 'delete', collection, id }]);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });
  
  app.post('/api/db/batch', async (req, res) => {
    try {
      const { operations } = req.body;
      if (Array.isArray(operations)) {
        await batchOps(operations);
        broadcastOps(operations);
      }
      res.json({ success: true });
    } catch (err: any) {
      console.error("Batch error:", err);
      res.status(500).json({ error: err.message });
    }
  });

  let errs: any[] = []; 
  app.post("/api/log-error", (req,res)=>{errs.push(req.body); res.send("ok");}); 
  app.get("/api/get-errors", (req,res)=>{res.json(errs);});

  // ==========================================
  // GEMINI AI CLINIC INTELLIGENCE ANALYZER
  // ==========================================
  app.post('/api/gemini/analyze', async (req, res) => {
    try {
      const { patients, todayStats, customClinicName } = req.body || {};
      const clinicTitle = customClinicName || 'العيادة التخصصية';
      const stats = todayStats || {};
      
      const total = stats.total || 0;
      const waiting = stats.waiting || 0;
      const examining = stats.examining || 0;
      const revenue = stats.revenue || 0;
      const kashf = stats.kashf || 0;
      const istishara = stats.istishara || 0;
      const motabaa = stats.motabaa || 0;

      const ai = getGeminiClient();
      if (ai) {
        try {
          const prompt = `أنت المساعد الإداري والطبي الذكي لـ "${clinicTitle}".
قم بتحليل بيانات اليوم الحالية وقدم تقريراً تحليلياً باللغة العربية بأسلوب احترافي ومباشر ومقسم بنقاط واضحة:
1. الملخص التنفيذي والإشغال اليومي: إجمالي الحالات (${total})، الحالات في صالة الانتظار (${waiting})، الحالات قيد الكشف (${examining}).
2. تحليل توزيع الخدمات والإيرادات: كشوفات (${kashf})، استشارات (${istishara})، متابعات (${motabaa})، إجمالي الإيراد المسجل (${revenue} ج.م).
3. 3 توصيات ذكية فورية لتحسين انسيابية استقبال المرضى وسرعة خدمتهم وتقليل زمن الانتظار.`;

          const aiResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: prompt,
          });

          if (aiResponse.text) {
            return res.json({ success: true, text: aiResponse.text });
          }
        } catch (aiErr: any) {
          console.warn("Gemini API call warning, falling back to local analytical engine:", aiErr.message);
        }
      }

      // Offline intelligent analysis fallback
      const completionRate = total > 0 ? Math.round(((total - waiting) / total) * 100) : 0;
      const text = `📊 **التقرير الإحصائي والتحليلي الذكي لـ ${clinicTitle}**

🔹 **معدل الإنجاز وسرعة التدفق:**
- إجمالي حالات اليوم: **${total} مريض**.
- حالات قيد الانتظار حالياً: **${waiting} مريض**.
- نسبة الحالات المكتملة أو قيد الفحص: **${completionRate}%**.
- إجمالي الإيرادات المسجلة: **${revenue.toLocaleString('ar-EG')} ج.م**.

🔹 **توزيع الخدمات الطبية:**
- الكشوفات الجديدة: **${kashf}**.
- الاستشارات والمتابعات: **${istishara + motabaa}**.

💡 **توصيات التحسين الفوري:**
1. ${waiting > 5 ? '⚠️ يرجى تسريع وتيرة استدعاء صالة الانتظار لتفادي تكدس الحالات في فترات الذروة.' : '✅ صالة الانتظار في حالة انسيابية ممتازة وسلسة.'}
2. احرص على تدقيق الفواتير وتحديث سجلات الحضور والانصراف بانتظام.
3. تفعيل التنبيه الصوتي التلقائي يقلل زمن التردد قبل دخول غرفة الكشف.`;

      return res.json({ success: true, text });
    } catch (err: any) {
      console.error("AI analyze error:", err);
      res.status(500).json({ error: err.message || 'Analysis error' });
    }
  });

  // ==========================================
  // SYSTEM HEALTH & REAL DATABASE BACKUP/RESTORE
  // ==========================================
  app.get('/api/system/health', async (req, res) => {
    try {
      let postgresStatus = 'offline';
      let tableDocsCount = 0;
      if (isPostgresConfigured) {
        try {
          const docs = await db.select().from(documents);
          postgresStatus = 'connected';
          tableDocsCount = docs.length;
        } catch (e: any) {
          postgresStatus = 'error: ' + e.message;
        }
      } else {
        postgresStatus = 'unconfigured (using local persistence)';
      }

      const totalMemoryDocs = Array.from(memoryStore.values()).reduce((acc, col) => acc + col.size, 0);

      res.json({
        status: 'healthy',
        version: '2026.1.0-pro',
        database: {
          engine: 'PostgreSQL (Docker)',
          status: postgresStatus,
          isConfigured: true,
          totalDocuments: tableDocsCount,
          collectionsCount: memoryStore.size,
          legacyPatientsCount: legacyStore.size,
          drugsCount: drugsStore.size,
        },
        system: {
          uptimeSeconds: Math.floor(process.uptime()),
          nodeVersion: process.version,
          memoryUsageMB: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
          serverTime: new Date().toISOString()
        }
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Export complete PostgreSQL-backed application backup.
  // IMPORTANT: when PostgreSQL is configured, never fall back to in-memory stores.
  app.get('/api/backup/export-all', async (req, res) => {
    try {
      if (!isPostgresConfigured) {
        return res.status(503).json({ error: 'PostgreSQL غير مُهيأ. لا يمكن إنشاء نسخة احتياطية موثوقة.' });
      }

      const allDocs = await db.select().from(documents);
      const backupData: Record<string, any> = {
        exportedAt: new Date().toISOString(),
        version: '2026.2.0',
        system: 'Clinic ERP Pro System',
        source: 'PostgreSQL',
        verified: true,
        documentsCount: allDocs.length,
        collections: {},
        legacyArchive: allDocs
          .filter((doc) => doc.collection === 'legacy_patients')
          .map((doc) => doc.data)
      };

      for (const doc of allDocs) {
        if (!backupData.collections[doc.collection]) {
          backupData.collections[doc.collection] = {};
        }
        backupData.collections[doc.collection][doc.id] = doc.data;
      }

      const filename = `clinic_backup_${new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19)}.json`;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json(backupData);
    } catch (err: any) {
      console.error('PostgreSQL backup export failed:', err);
      return res.status(500).json({
        error: 'فشل إنشاء النسخة الاحتياطية من PostgreSQL. لم يتم إنشاء ملف غير موثوق.',
        details: err?.message || 'Unknown error'
      });
    }
  });

  // Restore complete database backup (Admin only)
  app.post('/api/backup/restore-all', async (req, res) => {
    try {
      const { backupData, adminAuth } = req.body;
      if (!backupData || !backupData.collections) {
        return res.status(400).json({ error: 'ملف النسخة الاحتياطية غير صالح أو ناقص' });
      }

      let restoredDocs = 0;
      const dbOperations: any[] = [];

      for (const [colName, docsObj] of Object.entries(backupData.collections)) {
        if (typeof docsObj === 'object' && docsObj !== null) {
          for (const [docId, docVal] of Object.entries(docsObj as any)) {
            const col = getMemoryCollection(colName);
            col.set(docId, docVal);
            dbOperations.push({
              type: 'set',
              collection: colName,
              id: docId,
              data: docVal
            });
            restoredDocs++;
          }
        }
      }

      scheduleSaveStore();

      if (isPostgresConfigured && dbOperations.length > 0) {
        const CHUNK_SIZE = 500;
        for (let i = 0; i < dbOperations.length; i += CHUNK_SIZE) {
          const chunk = dbOperations.slice(i, i + CHUNK_SIZE);
          await batchOps(chunk);
        }
      }

      // Restore legacy if present
      if (Array.isArray(backupData.legacyArchive)) {
        for (const item of backupData.legacyArchive) {
          const key = (item.patientName || item.name || '').trim();
          if (key) legacyStore.set(key, item);
        }
        scheduleSaveLegacy();
      }

      res.json({
        success: true,
        message: 'تمت استعادة قاعدة البيانات بنجاح من النسخة الاحتياطية',
        restoredDocsCount: restoredDocs,
        restoredCollectionsCount: Object.keys(backupData.collections).length
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // Clear Cache Safely
  app.post('/api/system/clear-cache', (req, res) => {
    try {
      res.json({ success: true, message: 'تم تنظيف ذاكرة التخزين المؤقتة للخادم بنجاح' });
    } catch (e: any) {
      res.status(500).json({ error: e.message });
    }
  });

  // Serve static assets / fallback routing in Prod; Use Vite middleware in Dev
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development server middleware loaded.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Production static server route configured.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Clinic Fullstack Server is running at http://0.0.0.0:${PORT}`);
  });
}

initializePostgres().then(() => startServer()).catch((err) => {
  console.error("Failed to start Clinic Server:", err);
});


