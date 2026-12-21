// Where the app is running decides how it grades and where it saves.
//
// - Published as a Claude artifact: typed answers and explanations are graded by Claude through the
//   page's `sample` capability (on the viewer's own Claude account, after they allow it), and the
//   learner record is kept privately per person in the artifact's `db` (data/users/<id>/), with a
//   copy on this device.
// - Anywhere else (a static host, the dev server, an installed PWA): records stay on this device,
//   and with no evaluator configured, typed answers fall back to pattern grading or the learner's
//   own mapping, and explanations wait as pending. Nothing is ever invented in place of a grade.
import type { Evaluator, EvaluatorRequest, EvaluatorResult } from "../engine/evaluator.ts";
import type { LearnerRecord } from "../engine/types.ts";
import { LocalStore, type Store } from "../server/store.ts";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Use = (name: string) => Promise<any>;
const w = globalThis as any;
const use: Use | null = typeof w.claude?.use === "function" ? (name: string) => w.claude.use(name) : null;

export const inArtifact = !!use;

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("timeout")), ms);
    p.then(v => { clearTimeout(t); resolve(v); }, e => { clearTimeout(t); reject(e); });
  });
}

const OFF = ["not_granted", "sampling_disabled", "not_declared", "capability_disabled", "capability_removed"];

/** Grades through the artifact runtime's Claude. Memoryless calls: the rules, the reviewed
 * material, the learner's (fenced, escaped) words and the reply format all travel in one prompt. */
export class SampleEvaluator implements Evaluator {
  name = "Claude";
  private fn: any = null;
  private state: "waiting" | "ready" | "absent" | "declined" = "waiting";
  private listeners = new Set<() => void>();

  constructor() {
    if (!use) { this.state = "absent"; return; }
    use("sample").then(s => { this.fn = s; this.set(s ? "ready" : "absent"); }, () => this.set("absent"));
  }
  private set(s: SampleEvaluator["state"]) { this.state = s; this.listeners.forEach(f => f()); }
  onChange(f: () => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  get status() { return this.state; }

  async available() { return this.state === "ready"; }

  async evaluate(req: EvaluatorRequest): Promise<EvaluatorResult> {
    if (this.state !== "ready" || !this.fn) return { ok: false, reason: "unavailable" };
    const input = [
      req.system,
      req.prompt,
      "Reply with only one JSON object, no other text, matching this JSON Schema:",
      JSON.stringify(req.schema)
    ].join("\n\n");
    try {
      const value = await this.fn.json(input, { modelTier: "default" });
      return { ok: true, value, model: "Claude (artifact runtime, default tier)" };
    } catch (e: any) {
      const code = String(e?.code ?? "upstream_error");
      if (OFF.includes(code)) { this.set("declined"); return { ok: false, reason: code === "not_granted" ? "not_granted" : "unavailable", detail: code }; }
      if (code === "rate_limited") return { ok: false, reason: "rate_limited", detail: code };
      if (code === "refused") return { ok: false, reason: "refused", detail: code };
      return { ok: false, reason: "error", detail: code };
    }
  }
}

/** The latest moment a record shows activity, to pick the newer of two copies. */
function stamp(r: LearnerRecord | null): number {
  if (!r) return -1;
  let t = r.profile ? Date.parse(r.profile.createdAt) : 0;
  for (const s of Object.values(r.sessions)) t = Math.max(t, Date.parse(s.updatedAt));
  for (const a of r.attempts) t = Math.max(t, Date.parse(a.at));
  for (const x of r.reflections) t = Math.max(t, Date.parse(x.at));
  for (const d of Object.values(r.drafts)) t = Math.max(t, Date.parse(d.at));
  return t;
}

/** One private document per person in the artifact's db, mirrored on this device. Writes never
 * hold up the learner: the device copy is written first, the account copy follows in order. */
export class AccountStore implements Store {
  name = "your Claude account";
  synced: boolean | null = null;
  private local: LocalStore;
  private doc: any;
  private pending: LearnerRecord | null = null;
  private writing = false;
  private listeners = new Set<() => void>();

  constructor(doc: any, userKey: string) {
    this.doc = doc;
    this.local = new LocalStore(`aim-pilot:learner:v1:${userKey}`);
  }
  onChange(f: () => void) { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  private mark(ok: boolean) { if (this.synced !== ok) { this.synced = ok; this.listeners.forEach(f => f()); } }

  async load() {
    const local = await this.local.load();
    try {
      const snap = await withTimeout<any>(this.doc.get(), 10_000);
      const data = snap?.exists ? snap.data() : null;
      const remote: LearnerRecord | null = data && typeof data.json === "string" ? JSON.parse(data.json) : null;
      this.mark(true);
      return stamp(local) > stamp(remote) ? local : remote;
    } catch {
      this.mark(false);
      return local;
    }
  }

  async save(rec: LearnerRecord) {
    await this.local.save(rec);
    this.pending = rec;
    if (!this.writing) void this.flush();
  }

  private async flush() {
    this.writing = true;
    try {
      while (this.pending) {
        const r = this.pending;
        this.pending = null;
        try {
          await this.doc.set({ schema: 1, json: JSON.stringify(r), savedAt: new Date().toISOString() });
          this.mark(true);
        } catch {
          this.mark(false);
        }
      }
    } finally {
      this.writing = false;
    }
  }

  async clear() {
    this.pending = null;
    await this.local.clear();
    try { await this.doc.delete(); } catch { /* nothing stored, or offline: the device copy is gone */ }
  }
}

export interface Runtime {
  where: "artifact" | "standalone";
  store: Store;
  evaluator: SampleEvaluator | null;
}

/** Picks the store and evaluator. In an artifact, waits a few seconds for the account store. */
export async function startRuntime(): Promise<Runtime> {
  if (!use) return { where: "standalone", store: new LocalStore(), evaluator: null };
  const evaluator = new SampleEvaluator();
  try {
    const [db, user] = await withTimeout(Promise.all([use("db"), use("user")]), 8_000);
    const id = db && user ? await user.id() : null;
    if (db && id) return { where: "artifact", store: new AccountStore(db.doc(`data/users/${id}/learner`), String(id)), evaluator };
  } catch { /* signed out, not granted, or slow: this device only */ }
  return { where: "artifact", store: new LocalStore(), evaluator };
}

/** Offline app shell, outside artifact frames only (they refuse service workers). */
export function registerServiceWorker() {
  try {
    if (inArtifact || !("serviceWorker" in navigator)) return;
    if (location.protocol !== "https:" && location.hostname !== "localhost") return;
    navigator.serviceWorker.register("./sw.js").catch(() => undefined);
  } catch { /* not allowed here */ }
}
