import { createApp } from './app.js';
import { loadConfig } from './config/env.js';
import { LocalRepository } from './db/localRepository.js';
import { PostgresDualZoneRepository } from './db/postgresRepository.js';

async function main() {
  const config = loadConfig();

  let repo;
  if (config.storageMode === 'postgres') {
    const pgRepo = new PostgresDualZoneRepository(
      config.cnDatabaseUrl,
      config.globalDatabaseUrl,
      config.redisUrl,
    );
    await pgRepo.ensureSeeded();
    repo = pgRepo;
    console.log('✓ Storage mode: Dual-Zone PostgreSQL + Redis ZSET');
  } else {
    repo = new LocalRepository({
      persist: true,
      singleZoneModeDefault: config.singleZoneModeDefault,
    });
    console.log('✓ Storage mode: Local zero-config JSON persistence (.data/pony-run-db.json)');
  }

  const { app } = createApp({ repo, config });
  const server = app.listen(config.port, () => {
    console.log(`🐎 《小马快跑》API 服务已启动: http://localhost:${config.port}`);
  });

  const shutdown = (signal: string) => {
    console.log(`Received ${signal}, shutting down pony-run-server gracefully...`);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
