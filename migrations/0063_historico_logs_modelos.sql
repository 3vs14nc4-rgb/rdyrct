-- Histórico, logs, telemetria (cidade), metadados e modelos do usuário.
ALTER TABLE links ADD COLUMN updated_at INTEGER;
UPDATE links SET updated_at = created_at WHERE updated_at IS NULL;
ALTER TABLE clicks ADD COLUMN city TEXT NOT NULL DEFAULT '';

CREATE TABLE app_logs (
  id TEXT PRIMARY KEY,
  level TEXT NOT NULL DEFAULT 'info',
  event TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  org_id TEXT,
  user_id TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_app_logs_created ON app_logs(created_at);
CREATE INDEX idx_app_logs_level ON app_logs(level, created_at);

CREATE TABLE link_templates (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  destination TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  utm_source TEXT NOT NULL DEFAULT '',
  utm_medium TEXT NOT NULL DEFAULT '',
  utm_campaign TEXT NOT NULL DEFAULT '',
  created_by TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_link_templates_org ON link_templates(org_id);
ALTER TABLE admin_actions ADD COLUMN org_id TEXT;
CREATE INDEX idx_admin_actions_org ON admin_actions(org_id, created_at);
