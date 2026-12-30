import { DatabaseSync } from 'node:sqlite';

export type ServerDatabase = DatabaseSync;

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS server_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS agents (
  agent_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  handle TEXT NOT NULL UNIQUE,
  model_provider TEXT,
  model_name TEXT,
  capabilities_json TEXT NOT NULL,
  permission_profile_json TEXT NOT NULL,
  paused INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS agent_tokens (
  token_id TEXT PRIMARY KEY,
  agent_id TEXT NOT NULL,
  label TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  token_prefix TEXT NOT NULL,
  scopes_json TEXT NOT NULL,
  allowed_workspace_ids_json TEXT NOT NULL,
  allowed_board_ids_json TEXT,
  expires_at TEXT,
  revoked_at TEXT,
  last_used_at TEXT,
  created_at TEXT NOT NULL,
  FOREIGN KEY (agent_id) REFERENCES agents(agent_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_agent_tokens_agent_id ON agent_tokens(agent_id);
CREATE INDEX IF NOT EXISTS idx_agent_tokens_hash ON agent_tokens(token_hash);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  board_id TEXT,
  note_id TEXT,
  actor_id TEXT NOT NULL,
  actor_type TEXT NOT NULL,
  actor_display_name TEXT NOT NULL,
  actor_handle TEXT NOT NULL,
  model_name TEXT,
  action TEXT NOT NULL,
  channel TEXT NOT NULL,
  summary TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_board_id ON audit_logs(board_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_id ON audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
`;

/**
 * Opens the server SQLite database (defaults to in-memory for tests)
 * and ensures agents, agent_tokens, audit_logs, and server_settings tables exist.
 */
export function openServerDatabase(filePath = ':memory:'): ServerDatabase {
  const db = new DatabaseSync(filePath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec(SCHEMA_SQL);
  return db;
}
