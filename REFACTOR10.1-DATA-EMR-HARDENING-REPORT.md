# REF-10.1 — DATA / EMR HARDENING

Reference baseline: `doctor-hosni-clinic-REFACTOR9.3-CLEAN-GITHUB.zip`

## Implemented

1. Removed full MedicalRecord collection reads from the frontend data-access contract.
   - Removed `getAllMedicalRecords`.
   - Removed `getRecentMedicalRecords`.
   - Removed client-side `searchMedicalRecords` that loaded the entire `medicalRecords` collection and filtered it in React.
   - Removed corresponding Visit Service wrappers.

2. Removed `emrRecordsMap` as an application-level state/database.
   - EMR now keeps only `currentRecord` for the selected patient.
   - Removed the EMR -> App map bridge (`onEmrRecordsLoaded` / `initialRecordsMap`).
   - Search/patient lists no longer read from EMR state.
   - Real-time EMR updates replace only the active selected record.

3. Hardened paginated Patient List mutations.
   - New patient registration no longer performs `setPatients([newPatient, ...patients])`.
   - The patient is persisted first; the server-driven patient-page listener remains the source of truth.
   - The current page is not treated as the full patient collection.

4. Removed the obsolete full patient listener from the Patient Service / dbService contract.

## Database

No schema changes.
No DELETE/TRUNCATE/DROP/ALTER/RESET.
No ID changes.

## Validation

- TypeScript/TSX transpile syntax check: PASS.
- Forbidden full-read / EMR-map references scan: PASS.
- Full `npm run build`: NOT RUN because dependencies are not installed in the provided clean package and the environment could not complete `npm ci`/`npm install`.

## Important note

The generic server endpoint `/api/db/:collection` remains for backward compatibility. This phase removes the frontend full-collection MedicalRecord and Patient listener paths that were responsible for accidental bulk loading. A later dedicated API-hardening phase can retire generic collection access after all consumers are migrated.
