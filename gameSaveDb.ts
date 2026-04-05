/// <reference types="node" />
import { randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const migrationsDir = join(
  dirname(fileURLToPath(import.meta.url)),
  "db",
  "migrations",
);

export type GameSaveStorage = {
  getRaw(playerId: string, slotId: string): string | undefined;
  putRaw(playerId: string, slotId: string, json: string): void;
  deleteRaw(playerId: string, slotId: string): void;
};

export type DevSessionApi = {
  createToken(playerId: string): string;
  resolvePlayerId(token: string): string | undefined;
};

export type GameSaveBackend = {
  storage: GameSaveStorage;
  devSession: DevSessionApi;
};

function defaultDbPath(): string {
  const fromEnv = process.env.GAME_SAVES_DB_PATH?.trim();
  if (fromEnv) {
    return fromEnv;
  }
  return join(process.cwd(), ".data", "game-saves.sqlite");
}

function runMigrations(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL DEFAULT (datetime('now'))
    ) STRICT;
  `);

  const applied = new Set<string>();
  const rows = db
    .prepare("SELECT name FROM schema_migrations")
    .all() as { name: string }[];
  for (const r of rows) {
    applied.add(r.name);
  }

  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const name of files) {
    if (applied.has(name)) {
      continue;
    }
    const sql = readFileSync(join(migrationsDir, name), "utf8");
    db.exec("BEGIN IMMEDIATE;");
    try {
      db.exec(sql);
      db.prepare("INSERT INTO schema_migrations (name) VALUES (?)").run(name);
      db.exec("COMMIT;");
    } catch (e) {
      db.exec("ROLLBACK;");
      throw e;
    }
  }
}

let cachedBackend: GameSaveBackend | null = null;

/**
 * SQLite (dev): game_saves + dev_api_sessions, миграции из `db/migrations/*.sql`.
 */
export function getGameSaveBackend(): GameSaveBackend {
  if (cachedBackend) {
    return cachedBackend;
  }

  const path = defaultDbPath();
  mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  runMigrations(db);

  const sel = db.prepare(
    "SELECT payload_json FROM game_saves WHERE player_id = ? AND slot_id = ?",
  );
  const upsert = db.prepare(`
    INSERT INTO game_saves (player_id, slot_id, payload_json, updated_at)
    VALUES (?, ?, ?, datetime('now'))
    ON CONFLICT(player_id, slot_id) DO UPDATE SET
      payload_json = excluded.payload_json,
      updated_at = excluded.updated_at
  `);
  const del = db.prepare(
    "DELETE FROM game_saves WHERE player_id = ? AND slot_id = ?",
  );

  const insertSession = db.prepare(
    "INSERT INTO dev_api_sessions (token, player_id) VALUES (?, ?)",
  );
  const selSession = db.prepare(
    "SELECT player_id FROM dev_api_sessions WHERE token = ?",
  );

  const storage: GameSaveStorage = {
    getRaw(playerId, slotId) {
      const row = sel.get(playerId, slotId) as
        | { payload_json: string }
        | undefined;
      return row?.payload_json;
    },
    putRaw(playerId, slotId, json) {
      upsert.run(playerId, slotId, json);
    },
    deleteRaw(playerId, slotId) {
      del.run(playerId, slotId);
    },
  };

  const devSession: DevSessionApi = {
    createToken(playerId: string): string {
      const token = randomBytes(24).toString("base64url");
      insertSession.run(token, playerId);
      return token;
    },
    resolvePlayerId(token: string): string | undefined {
      const row = selSession.get(token) as { player_id: string } | undefined;
      return row?.player_id;
    },
  };

  cachedBackend = { storage, devSession };
  return cachedBackend;
}
