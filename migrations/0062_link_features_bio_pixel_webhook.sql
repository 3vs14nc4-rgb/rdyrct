-- Recursos 1.0.1: senha/validade/limite, prévia social, destino por
-- aparelho/país, teste A/B, saúde do destino, pixel, webhook e link-na-bio.
ALTER TABLE links ADD COLUMN password_hash TEXT;
ALTER TABLE links ADD COLUMN expires_at INTEGER;
ALTER TABLE links ADD COLUMN click_limit INTEGER;
ALTER TABLE links ADD COLUMN og_title TEXT NOT NULL DEFAULT '';
ALTER TABLE links ADD COLUMN og_description TEXT NOT NULL DEFAULT '';
ALTER TABLE links ADD COLUMN og_image TEXT NOT NULL DEFAULT '';
ALTER TABLE links ADD COLUMN android_url TEXT NOT NULL DEFAULT '';
ALTER TABLE links ADD COLUMN ios_url TEXT NOT NULL DEFAULT '';
ALTER TABLE links ADD COLUMN country_rules TEXT NOT NULL DEFAULT '';
ALTER TABLE links ADD COLUMN ab_url TEXT NOT NULL DEFAULT '';
ALTER TABLE links ADD COLUMN ab_split INTEGER NOT NULL DEFAULT 50;
ALTER TABLE links ADD COLUMN health_status TEXT NOT NULL DEFAULT '';
ALTER TABLE links ADD COLUMN health_checked_at INTEGER;

ALTER TABLE orgs ADD COLUMN meta_pixel_id TEXT NOT NULL DEFAULT '';
ALTER TABLE orgs ADD COLUMN google_tag_id TEXT NOT NULL DEFAULT '';
ALTER TABLE orgs ADD COLUMN webhook_url TEXT NOT NULL DEFAULT '';
ALTER TABLE orgs ADD COLUMN webhook_secret TEXT NOT NULL DEFAULT '';

ALTER TABLE clicks ADD COLUMN variant TEXT NOT NULL DEFAULT '';

CREATE TABLE bio_pages (
  id TEXT PRIMARY KEY,
  org_id TEXT NOT NULL REFERENCES orgs(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  theme TEXT NOT NULL DEFAULT 'primire',
  items_json TEXT NOT NULL DEFAULT '[]',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_bio_pages_org ON bio_pages(org_id);
CREATE INDEX idx_links_health ON links(health_checked_at);
