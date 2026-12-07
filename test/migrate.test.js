import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";
import { getSettings, openDatabase } from "../src/db.js";
import { DEFAULTS } from "../src/validate.js";

test("an older database receives the editable page text", () => {
  const dir = mkdtempSync(join(tmpdir(), "mtc-old-"));
  const dbPath = join(dir, "old.db");
  const created = new DatabaseSync(dbPath);
  created.exec(`
    CREATE TABLE settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      button_text TEXT NOT NULL,
      destination_url TEXT NOT NULL,
      updated_at TEXT NOT NULL
    ) STRICT
  `);
  created.prepare(
    "INSERT INTO settings (id, button_text, destination_url, updated_at) VALUES (1, ?, ?, ?)",
  ).run("GO NOW", "https://example.com/keep", new Date().toISOString());
  created.close();

  const db = openDatabase(dbPath);
  try {
    const settings = getSettings(db);
    assert.equal(settings.buttonText, "GO NOW");
    assert.equal(settings.destinationUrl, "https://example.com/keep");
    assert.equal(settings.brand, DEFAULTS.brand);
    assert.equal(settings.headline, DEFAULTS.headline);
    assert.equal(settings.intro, DEFAULTS.intro);
    assert.equal(settings.disclosure, DEFAULTS.disclosure);
    assert.equal(settings.footer, DEFAULTS.footer);
  } finally {
    db.close();
  }
});
