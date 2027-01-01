import { app } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';

// Listen on all network interfaces so Render can reach the server.
const server = app.listen(env.PORT, env.HOST, () => {
  logger.info(
    {
      port: env.PORT,
      host: env.HOST,
      enviroment: env.NODE_ENV,
    },
    `server listing  http://localhost:${env.PORT}`,
  );
});

// Gracefully close the server during shutdown.
const shutdown = (signal: string) => {
  logger.info({ signal }, 'Graceful shutdown initiated');

  server.close(() => {
    logger.info('HTTP server closed successfully');
  });
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
