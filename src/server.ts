import { app } from './app.js';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
const server = app.listen(env.PORT, () =>
  logger.info(
    { port: env.PORT },
    'Dream College API listening http://localhost:4000',
  ),
);
const shutdown = () => server.close(() => process.exit(0));
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
