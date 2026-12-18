import { createApp } from './app';
import { env } from './config/env';
import { disconnectPrisma } from './config/prisma';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`🚀 Promma Alumni API running on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  console.log(`📚 Scalar API Docs: http://localhost:${env.PORT}/docs`);
  console.log(`📄 OpenAPI 3.1.0 JSON: http://localhost:${env.PORT}/openapi.json`);
});

async function shutdown(signal: string) {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  server.close(async () => {
    await disconnectPrisma();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
