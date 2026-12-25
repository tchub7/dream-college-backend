import { app } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';

// Listen on all network interfaces so Render can reach the server.
const server = app.listen(env.PORT, '0.0.0.0', () => {
  logger.info(
    {
      port: env.PORT,
      host: '0.0.0.0',
    },
    'Dream College API Started',
  );
});

// Gracefully close the server during shutdown.
const shutdown = () => {
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
