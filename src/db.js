import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { DEFAULTS } from "./validate.js";

export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const LOGIN_LIMIT = 8;

const CONTENT_COLUMNS = [
  ["brand", DEFAULTS.brand],
  ["headline", DEFAULTS.headline],
  ["intro", DEFAULTS.intro],
  ["disclosure", DEFAULTS.disclosure],
  ["footer", DEFAULTS.footer],
];

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  brand TEXT NOT NULL,
  headline TEXT NOT NULL,
  intro TEXT NOT NULL,
  button_text TEXT NOT NULL,
  destination_url TEXT NOT NULL,
  disclosure TEXT NOT NULL,
  footer TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  csrf TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  state_json TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS login_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ip TEXT NOT NULL,
  attempted_at INTEGER NOT NULL
) STRICT;

CREATE INDEX IF NOT EXISTS idx_login_attempts_ip
  ON login_attempts (ip, attempted_at);
`;

export function openDatabase(dbPath) {
  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL");
  db.exec("PRAGMA busy_timeout = 5000");
  db.exec(SCHEMA);

  const columns = new Set(db.prepare("PRAGMA table_info(settings)").all().map((column) => column.name));
  for (const [name, fallback] of CONTENT_COLUMNS) {
    if (columns.has(name)) continue;
    db.exec(`ALTER TABLE settings ADD COLUMN ${name} TEXT NOT NULL DEFAULT ''`);
    db.prepare(`UPDATE settings SET ${name} = ? WHERE id = 1`).run(fallback);
  }

  const existing = db.prepare("SELECT id FROM settings WHERE id = 1").get();
  if (!existing) {
    db.prepare(
      `INSERT INTO settings (
        id, brand, headline, intro, button_text, destination_url, disclosure, footer, updated_at
      ) VALUES (1, ?, ?, ?, ?, '', ?, ?, ?)`,
    ).run(
      DEFAULTS.brand,
      DEFAULTS.headline,
      DEFAULTS.intro,
      DEFAULTS.buttonText,
      DEFAULTS.disclosure,
      DEFAULTS.footer,
      new Date().toISOString(),
    );
  }

  return db;
}

export function getSettings(db) {
  const row = db.prepare(
    `SELECT brand, headline, intro, button_text, destination_url, disclosure, footer, updated_at
     FROM settings WHERE id = 1`,
  ).get();
  if (!row) throw new Error("Settings are missing.");
  return {
    brand: row.brand,
    headline: row.headline,
    intro: row.intro,
    buttonText: row.button_text,
    destinationUrl: row.destination_url,
    disclosure: row.disclosure,
    footer: row.footer,
    updatedAt: row.updated_at,
  };
}

export function saveSettings(db, content) {
  db.prepare(
    `UPDATE settings SET
      brand = ?,
      headline = ?,
      intro = ?,
      button_text = ?,
      destination_url = ?,
      disclosure = ?,
      footer = ?,
      updated_at = ?
     WHERE id = 1`,
  ).run(
    content.brand,
    content.headline,
    content.intro,
    content.buttonText,
    content.destinationUrl,
    content.disclosure,
    content.footer,
    new Date().toISOString(),
  );
}

export function createSession(db) {
  const id = randomBytes(32).toString("base64url");
  const csrf = randomBytes(32).toString("base64url");
  const expiresAt = Date.now() + SESSION_TTL_MS;
  db.prepare(
    "INSERT INTO sessions (id, csrf, expires_at, state_json) VALUES (?, ?, ?, ?)",
  ).run(id, csrf, expiresAt, "{}");
  return { id, csrf, expiresAt, state: {} };
}

export function getSession(db, id) {
  if (typeof id !== "string" || !/^[A-Za-z0-9_-]{20,128}$/.test(id)) return null;
  const row = db.prepare(
    "SELECT id, csrf, expires_at, state_json FROM sessions WHERE id = ?",
  ).get(id);
  if (!row) return null;
  if (Number(row.expires_at) <= Date.now()) {
    db.prepare("DELETE FROM sessions WHERE id = ?").run(id);
    return null;
  }

  let state = {};
  try {
    const parsed = JSON.parse(row.state_json || "{}");
    if (parsed && typeof parsed === "object") state = parsed;
  } catch {
    state = {};
  }

  return { id: row.id, csrf: row.csrf, expiresAt: Number(row.expires_at), state };
}

export function updateSessionState(db, id, state) {
  db.prepare("UPDATE sessions SET state_json = ? WHERE id = ?").run(JSON.stringify(state), id);
}

export function deleteSession(db, id) {
  if (typeof id !== "string") return;
  db.prepare("DELETE FROM sessions WHERE id = ?").run(id);
}

export function countRecentAttempts(db, ip, since) {
  const row = db.prepare(
    "SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ? AND attempted_at > ?",
  ).get(ip, since);
  return Number(row?.n || 0);
}

export function recordAttempt(db, ip, at) {
  db.prepare("INSERT INTO login_attempts (ip, attempted_at) VALUES (?, ?)").run(ip, at);
}

export function clearAttempts(db, ip) {
  db.prepare("DELETE FROM login_attempts WHERE ip = ?").run(ip);
}

export function prune(db) {
  const now = Date.now();
  db.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
  db.prepare("DELETE FROM login_attempts WHERE attempted_at <= ?").run(now - 24 * 60 * 60 * 1000);
}
