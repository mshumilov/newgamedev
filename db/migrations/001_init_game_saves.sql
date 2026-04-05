-- Game saves: JSON payload keyed by (player_id, slot_id). Portable SQL for future Postgres.
CREATE TABLE IF NOT EXISTS game_saves (
  player_id TEXT NOT NULL,
  slot_id TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (player_id, slot_id)
) STRICT;
