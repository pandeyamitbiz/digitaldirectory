import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import { requestLog } from './common/request-log.js';
import { CONFIG, type AppEnv } from './config.js';

/** Shared by the server and the tests, so tests see the real pipeline. */
export function setupApp(app: NestExpressApplication): AppEnv {
  const config = app.get<AppEnv>(CONFIG);
  app.set('trust proxy', config.TRUST_PROXY_HOPS);
  app.use(requestLog, helmet());
  app.setGlobalPrefix('api/v1', { exclude: ['health'] });
  const origins = config.CORS_ORIGINS.split(',').filter(Boolean);
  if (origins.length)
    app.enableCors({
      origin: origins,
      exposedHeaders: ['ETag', 'X-Request-Id', 'Retry-After'],
    });
  app.enableShutdownHooks();
  return config;
}
