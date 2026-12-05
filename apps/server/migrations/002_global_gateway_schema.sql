-- 《小马快跑》PRD v3.0 · 全球最小化同步网关区 Schema
-- 仅存储脱敏公开明信片、无私信轻关系、阵营聚合总步数与合规控制开关
-- 严禁写入手机号、微信 OpenID、体重、心率、精确 GPS 经纬度

CREATE TABLE IF NOT EXISTS global_postcards (
  postcard_id VARCHAR(64) PRIMARY KEY,
  author_uid_hash VARCHAR(128) NOT NULL,
  author_nickname VARCHAR(64) NOT NULL,
  region_code VARCHAR(16) NOT NULL CHECK (region_code IN ('CN', 'GLOBAL')),
  flag_code VARCHAR(16) NOT NULL,
  city_name VARCHAR(64) NOT NULL,
  pony_skin_snapshot JSONB NOT NULL,
  steps_count INTEGER NOT NULL CHECK (steps_count >= 0),
  image_url TEXT NOT NULL,
  caption_template_id VARCHAR(32) NOT NULL DEFAULT 'cap_commute',
  audit_status_cn VARCHAR(16) NOT NULL DEFAULT 'pending' CHECK (audit_status_cn IN ('pending', 'approved', 'rejected')),
  audit_status_global VARCHAR(16) NOT NULL DEFAULT 'approved' CHECK (audit_status_global IN ('pending', 'approved', 'rejected')),
  sticker_counts_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  grass_count INTEGER NOT NULL DEFAULT 0 CHECK (grass_count >= 0),
  is_kol_post BOOLEAN NOT NULL DEFAULT FALSE,
  squad_id VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS buddy_relations (
  relation_id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  target_uid_hash VARCHAR(128) NOT NULL,
  relation_type VARCHAR(16) NOT NULL CHECK (relation_type IN ('follow', 'buddy', 'kol_squad')),
  squad_id VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, target_uid_hash, relation_type)
);

CREATE TABLE IF NOT EXISTS team_step_aggregates (
  team_code VARCHAR(32) PRIMARY KEY,
  team_name VARCHAR(64) NOT NULL,
  region_code VARCHAR(16) NOT NULL CHECK (region_code IN ('CN', 'GLOBAL')),
  flag_code VARCHAR(16) NOT NULL,
  total_steps BIGINT NOT NULL DEFAULT 0,
  member_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS gateway_config (
  config_key VARCHAR(64) PRIMARY KEY,
  single_zone_mode BOOLEAN NOT NULL DEFAULT FALSE,
  annual_outbound_user_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO gateway_config (config_key, single_zone_mode, annual_outbound_user_count)
VALUES ('default', FALSE, 0)
ON CONFLICT (config_key) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_global_postcards_cn_feed ON global_postcards (audit_status_cn, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_global_postcards_city ON global_postcards (city_name, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_buddy_relations_user ON buddy_relations (user_id);
