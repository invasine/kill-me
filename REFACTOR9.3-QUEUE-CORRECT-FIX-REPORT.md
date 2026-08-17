# REF-9.3 — QUEUE CORRECT FIX REPORT

## Status
Implemented on the REF-9.3 queue-visibility baseline only.

## Root causes fixed

1. **Waiting Room / Queue panel used the paginated Patient List instead of server Queue state.**
   - `selectedDatePatients` was derived from the current patient page + archive.
   - After REF-9.1 pagination, queue-only patients could exist in the server queue but not in the current page.
   - Result: the main patient grid could show a queue patient while the Waiting Room panel showed zero.

2. **Queue-only patients could not be moved into the examination room.**
   - `handleUpdateStatus()` previously looked only in `patients` and `archivedPatients`.
   - A queue patient outside the current page therefore produced no action.
   - The handler now resolves the patient from `serverQueueState.entries` when needed.

3. **New Patient IDs were allocated from the current paginated page.**
   - The previous `Math.max(...patients) + 1` logic only examined the 50 loaded patients.
   - This was unsafe after pagination and could produce duplicate IDs.
   - A server-side allocator now computes the next `P-<number>` from the complete PostgreSQL `clinic_patients` collection under a PostgreSQL advisory transaction lock.

## Corrected architecture

```text
Patient List
→ paginated Patient API
→ current page only

Today's Queue
→ /api/queue/state
→ today's active queue entries only
→ Waiting Room / Queue UI
```

Queue patients are merged into the visible queue/table only by canonical `patientId`.

## Changes

### `src/App.tsx`
- Queue-side lists now use the authoritative `serverQueueState.entries` projection for the selected/current queue date.
- Queue-only patients remain actionable even when not present in the current paginated patient page.
- `handleUpdateStatus()` resolves queue-only patients by `patientId`.
- Queue-only status changes update the queue projection optimistically while PostgreSQL + SSE remain the source of truth.
- New patient creation now requests a server-allocated patient ID instead of calculating an ID from the current page.
- Legacy auto-sync uses the canonical new patient ID rather than a name-derived ID.

### `src/dbService.ts`
- Added `allocateNextPatientId()` calling the server-side allocator.

### `src/services/patientService.ts`
- Exposed `allocateNextPatientId()` through Patient Service.

### `server.ts`
- Added `POST /api/clinic-patients/allocate-id`.
- Allocation scans the complete PostgreSQL patient collection, not the browser page.
- PostgreSQL advisory transaction lock prevents concurrent duplicate allocation without schema changes.

## Database safety

- No DROP
- No TRUNCATE
- No DELETE
- No ALTER TABLE
- No migration
- No Docker volume reset
- No existing Patient IDs changed
- No existing Visit IDs changed

## Verification

### Syntax/transpile checks
PASS:
- `src/App.tsx`
- `src/dbService.ts`
- `src/services/patientService.ts`
- `server.ts`

### Full project type-check / build
Not verified in this environment because project dependencies (`react`, `vite`, etc.) are not installed in the extracted source tree.

A project-wide `tsc --noEmit` was attempted; it is blocked primarily by missing external dependencies and contains pre-existing unrelated type errors. The modified files transpile successfully.

## Required runtime test

1. Register a new patient.
2. Confirm the patient appears in the main table.
3. Confirm the same patient appears in the Waiting Room panel.
4. Wait for the SSE patient/queue refresh.
5. Confirm the patient remains in the queue.
6. Press `كشف` / `دخول الكشف`.
7. Confirm the patient changes to `فى غرفة الكشف` and remains visible.
8. Repeat with another patient outside the current patient page.
9. Create patients concurrently from two browser sessions and confirm IDs remain unique.

## Final status
**READY FOR DOCKER RUNTIME TEST**

Do not start REF-9.4 or REF-10 until the runtime queue test above passes.
