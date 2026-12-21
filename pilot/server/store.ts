// Where a learner's record lives. The server writes through one of these; drafts are kept in the
// same record but apart from submitted attempts.
import type { LearnerRecord } from "../engine/types.ts";

export interface Store {
  name: string;
  load(): Promise<LearnerRecord | null>;
  save(rec: LearnerRecord): Promise<void>;
  clear(): Promise<void>;
}

export function emptyRecord(releaseId: string): LearnerRecord {
  return {
    schema: 1, releaseId, profile: null, sessions: {}, activeSession: null, attempts: [], reflections: [], evidence: [],
    checkpoints: [], caseStudies: {}, bookmarks: [], notes: [], issues: [], drafts: {}, idempotency: {}, seenItems: []
  };
}

export class MemoryStore implements Store {
  name = "memory";
  private data: string | null = null;
  async load() { return this.data ? JSON.parse(this.data) as LearnerRecord : null; }
  async save(rec: LearnerRecord) { this.data = JSON.stringify(rec); }
  async clear() { this.data = null; }
}

/** One device's browser. May be missing or throw (private modes, sandboxed frames). */
export class LocalStore implements Store {
  name = "this device";
  private key: string;
  constructor(key = "aim-pilot:learner:v1") { this.key = key; }
  async load() {
    try { const s = localStorage.getItem(this.key); return s ? JSON.parse(s) as LearnerRecord : null; } catch { return null; }
  }
  async save(rec: LearnerRecord) {
    try { localStorage.setItem(this.key, JSON.stringify(rec)); } catch { /* storage full or unavailable: the session keeps running in memory */ }
  }
  async clear() { try { localStorage.removeItem(this.key); } catch { /* nothing stored */ } }
}
