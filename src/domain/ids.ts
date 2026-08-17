/**
 * Canonical identifier vocabulary for domain boundaries.
 * These aliases intentionally remain string-compatible so this refactor does
 * not change runtime behavior or existing PostgreSQL values.
 */
export type PatientId = string;
export type VisitId = string;
export type QueueEntryId = string;
export type LegacyPatientId = string;

/** Read-only identifier carried by a search result. */
export type SearchResultPatientId = PatientId;
