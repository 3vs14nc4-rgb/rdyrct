-- Categorias por módulo, com cor e ícone, para organizar todos os recursos.
CREATE TABLE categories (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  module TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#a63d22',
  icon TEXT NOT NULL DEFAULT '🏷️',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_categories_org_module ON categories(org_id, module);
CREATE UNIQUE INDEX idx_categories_org_module_name ON categories(org_id, module, lower(name));

ALTER TABLE links ADD COLUMN category_id TEXT REFERENCES categories(id) ON DELETE SET NULL;
ALTER TABLE domains ADD COLUMN category_id TEXT REFERENCES categories(id) ON DELETE SET NULL;
ALTER TABLE bio_pages ADD COLUMN category_id TEXT REFERENCES categories(id) ON DELETE SET NULL;
ALTER TABLE link_templates ADD COLUMN category_id TEXT REFERENCES categories(id) ON DELETE SET NULL;
ALTER TABLE org_members ADD COLUMN category_id TEXT REFERENCES categories(id) ON DELETE SET NULL;
ALTER TABLE invites ADD COLUMN category_id TEXT REFERENCES categories(id) ON DELETE SET NULL;
ALTER TABLE orgs ADD COLUMN pixel_category_id TEXT REFERENCES categories(id) ON DELETE SET NULL;
ALTER TABLE orgs ADD COLUMN webhook_category_id TEXT REFERENCES categories(id) ON DELETE SET NULL;
