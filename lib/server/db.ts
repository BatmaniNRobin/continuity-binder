import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { serverEnv } from "./env";
import { newBinderId } from "./security";

export interface BinderRow {
  id: string;
  version: number;
  ciphertext: string;
  wrappedKey: string;
  kdf: string;
  shareThreshold: number;
  shareCount: number;
  checkinIntervalDays: number;
  graceDays: number;
  ownerTokenHash: string;
  recoveryTokenHash: string;
  ownerNtfyTopic: string;
  state: "active" | "released";
  createdAt: number;
  updatedAt: number;
  lastCheckinAt: number;
  nextDueAt: number;
  lastReminderAt: number | null;
  releasedAt: number | null;
}

export interface ContactTopicRow {
  id: string;
  binderId: string;
  ntfyTopic: string;
  createdAt: number;
}

let database: DatabaseSync | undefined;

function databasePath(): string {
  const configured = serverEnv().databaseFile;
  if (path.isAbsolute(configured) || configured.includes("/") || configured.includes("\\") || configured.includes("..")) {
    throw new Error("DATABASE_FILE must be a simple file name stored under .data");
  }
  return path.join(process.cwd(), ".data", configured);
}

export function getDatabase(): DatabaseSync {
  if (database) return database;
  const file = databasePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  database = new DatabaseSync(file);
  database.exec("PRAGMA journal_mode = WAL");
  database.exec("PRAGMA foreign_keys = ON");
  migrate(database);
  return database;
}

function migrate(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS binders (
      id TEXT PRIMARY KEY,
      version INTEGER NOT NULL DEFAULT 1,
      ciphertext TEXT NOT NULL,
      wrapped_key TEXT NOT NULL,
      kdf TEXT NOT NULL,
      share_threshold INTEGER NOT NULL,
      share_count INTEGER NOT NULL,
      checkin_interval_days INTEGER NOT NULL,
      grace_days INTEGER NOT NULL,
      owner_token_hash TEXT NOT NULL UNIQUE,
      recovery_token_hash TEXT NOT NULL UNIQUE,
      owner_ntfy_topic TEXT NOT NULL,
      state TEXT NOT NULL CHECK (state IN ('active', 'released')),
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      last_checkin_at INTEGER NOT NULL,
      next_due_at INTEGER NOT NULL,
      last_reminder_at INTEGER,
      released_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS contact_topics (
      id TEXT PRIMARY KEY,
      binder_id TEXT NOT NULL REFERENCES binders(id) ON DELETE CASCADE,
      ntfy_topic TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS checkin_nonces (
      id TEXT PRIMARY KEY,
      binder_id TEXT NOT NULL REFERENCES binders(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      consumed_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      binder_id TEXT REFERENCES binders(id) ON DELETE CASCADE,
      event_type TEXT NOT NULL,
      detail TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_binders_state_due ON binders(state, next_due_at);
    CREATE INDEX IF NOT EXISTS idx_contact_topics_binder ON contact_topics(binder_id);
    CREATE INDEX IF NOT EXISTS idx_checkin_nonces_binder ON checkin_nonces(binder_id, consumed_at);
  `);
}

type RawRow = Record<string, unknown>;

function mapBinder(row: RawRow): BinderRow {
  return {
    id: String(row.id),
    version: Number(row.version),
    ciphertext: String(row.ciphertext),
    wrappedKey: String(row.wrapped_key),
    kdf: String(row.kdf),
    shareThreshold: Number(row.share_threshold),
    shareCount: Number(row.share_count),
    checkinIntervalDays: Number(row.checkin_interval_days),
    graceDays: Number(row.grace_days),
    ownerTokenHash: String(row.owner_token_hash),
    recoveryTokenHash: String(row.recovery_token_hash),
    ownerNtfyTopic: String(row.owner_ntfy_topic),
    state: row.state === "released" ? "released" : "active",
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    lastCheckinAt: Number(row.last_checkin_at),
    nextDueAt: Number(row.next_due_at),
    lastReminderAt: row.last_reminder_at === null || row.last_reminder_at === undefined ? null : Number(row.last_reminder_at),
    releasedAt: row.released_at === null || row.released_at === undefined ? null : Number(row.released_at)
  };
}

function mapContact(row: RawRow): ContactTopicRow {
  return {
    id: String(row.id),
    binderId: String(row.binder_id),
    ntfyTopic: String(row.ntfy_topic),
    createdAt: Number(row.created_at)
  };
}

export function createBinderRecord(input: {
  ciphertext: string;
  wrappedKey: string;
  kdf: string;
  shareThreshold: number;
  shareCount: number;
  checkinIntervalDays: number;
  graceDays: number;
  ownerTokenHash: string;
  recoveryTokenHash: string;
  ownerNtfyTopic: string;
  contactNtfyTopics: string[];
  now: number;
}): BinderRow {
  const db = getDatabase();
  const id = newBinderId();
  const dueAt = input.now + input.checkinIntervalDays * 24 * 60 * 60 * 1000;
  db.prepare(
    `INSERT INTO binders (
      id, ciphertext, wrapped_key, kdf, share_threshold, share_count,
      checkin_interval_days, grace_days, owner_token_hash, recovery_token_hash,
      owner_ntfy_topic, state, created_at, updated_at, last_checkin_at, next_due_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?)`
  ).run(
    id,
    input.ciphertext,
    input.wrappedKey,
    input.kdf,
    input.shareThreshold,
    input.shareCount,
    input.checkinIntervalDays,
    input.graceDays,
    input.ownerTokenHash,
    input.recoveryTokenHash,
    input.ownerNtfyTopic,
    input.now,
    input.now,
    input.now,
    dueAt
  );
  const insertContact = db.prepare("INSERT INTO contact_topics (id, binder_id, ntfy_topic, created_at) VALUES (?, ?, ?, ?)");
  for (const topic of input.contactNtfyTopics) {
    insertContact.run(newBinderId(), id, topic, input.now);
  }
  insertEvent(id, "binder_created", { shareCount: input.shareCount, shareThreshold: input.shareThreshold }, input.now);
  return getBinderById(id)!;
}

export function getBinderById(id: string): BinderRow | null {
  const row = getDatabase().prepare("SELECT * FROM binders WHERE id = ?").get(id) as RawRow | undefined;
  return row ? mapBinder(row) : null;
}

export function listActiveBinders(): BinderRow[] {
  const rows = getDatabase().prepare("SELECT * FROM binders WHERE state = 'active'").all() as RawRow[];
  return rows.map(mapBinder);
}

export function listContactTopics(binderId: string): ContactTopicRow[] {
  const rows = getDatabase().prepare("SELECT * FROM contact_topics WHERE binder_id = ? ORDER BY created_at ASC").all(binderId) as RawRow[];
  return rows.map(mapContact);
}

export function updateBinderCiphertext(binderId: string, ciphertext: string, now: number): void {
  getDatabase().prepare("UPDATE binders SET ciphertext = ?, updated_at = ? WHERE id = ?").run(ciphertext, now, binderId);
  insertEvent(binderId, "ciphertext_updated", {}, now);
}

export function recordCheckin(binderId: string, now: number, nextDueAt: number): void {
  const db = getDatabase();
  db.prepare(
    "UPDATE binders SET last_checkin_at = ?, next_due_at = ?, last_reminder_at = NULL, updated_at = ? WHERE id = ? AND state = 'active'"
  ).run(now, nextDueAt, now, binderId);
  db.prepare("UPDATE checkin_nonces SET consumed_at = ? WHERE binder_id = ? AND consumed_at IS NULL").run(now, binderId);
  insertEvent(binderId, "checkin_recorded", {}, now);
}

export function insertCheckinNonce(binderId: string, tokenHash: string, now: number, expiresAt: number): void {
  getDatabase()
    .prepare("INSERT INTO checkin_nonces (id, binder_id, token_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?)")
    .run(newBinderId(), binderId, tokenHash, now, expiresAt);
}

export function consumeMatchingNonce(binderId: string, tokenHash: string, now: number): boolean {
  const result = getDatabase()
    .prepare(
      "UPDATE checkin_nonces SET consumed_at = ? WHERE binder_id = ? AND token_hash = ? AND consumed_at IS NULL AND expires_at >= ?"
    )
    .run(now, binderId, tokenHash, now);
  return Number(result.changes) > 0;
}

export function markOwnerReminderSent(binderId: string, now: number): void {
  getDatabase().prepare("UPDATE binders SET last_reminder_at = ?, updated_at = ? WHERE id = ?").run(now, now, binderId);
  insertEvent(binderId, "owner_reminder_sent", {}, now);
}

export function markReleased(binderId: string, now: number): void {
  getDatabase().prepare("UPDATE binders SET state = 'released', released_at = ?, updated_at = ? WHERE id = ?").run(now, now, binderId);
  insertEvent(binderId, "recovery_released", {}, now);
}

export function insertEvent(binderId: string | null, eventType: string, detail: Record<string, unknown>, now = Date.now()): void {
  getDatabase()
    .prepare("INSERT INTO events (binder_id, event_type, detail, created_at) VALUES (?, ?, ?, ?)")
    .run(binderId, eventType, JSON.stringify(detail), now);
}
