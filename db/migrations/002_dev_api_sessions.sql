-- Dev-only API sessions: opaque bearer token -> player_id (NEWAAAAA-13).
CREATE TABLE IF NOT EXISTS dev_api_sessions (
  token TEXT NOT NULL PRIMARY KEY,
  player_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
) STRICT;
