import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';
import { loadConfig } from '../config/env.js';

async function runMigrations() {
  const cfg = loadConfig();
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const migrationsDir = path.resolve(__dirname, '../../migrations');

  const cnSql = fs.readFileSync(path.join(migrationsDir, '001_cn_core_schema.sql'), 'utf8');
  const globalSql = fs.readFileSync(
    path.join(migrationsDir, '002_global_gateway_schema.sql'),
    'utf8',
  );

  const cnPool = new Pool({ connectionString: cfg.cnDatabaseUrl });
  const globalPool = new Pool({ connectionString: cfg.globalDatabaseUrl });

  try {
    await cnPool.query(cnSql);
    console.log('✓ 001_cn_core_schema.sql applied to CN database');
    await globalPool.query(globalSql);
    console.log('✓ 002_global_gateway_schema.sql applied to GLOBAL gateway database');
  } finally {
    await cnPool.end();
    await globalPool.end();
  }
}

runMigrations().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
