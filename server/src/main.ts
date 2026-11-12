import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule, ObserveInstrument } from './app.module.js';
import { environment } from './config/environment.js';
import { RedisStreamsIoAdapter } from './realtime/redis-streams-io.adapter.js';

async function bootstrap(): Promise<void> {
  const config = environment();
  const app = await NestFactory.create(AppModule, {
    instrument: ObserveInstrument,
  });
  app.use(helmet());
  app.enableCors({
    origin: config.CORS_ORIGINS.split(',').map((origin) => origin.trim()),
    credentials: true,
  });
  app.getHttpAdapter().getInstance().set('trust proxy', 1);
  app.enableShutdownHooks();

  const socketAdapter = new RedisStreamsIoAdapter(app);
  await socketAdapter.connect();
  app.useWebSocketAdapter(socketAdapter);

  const openApi = new DocumentBuilder()
    .setTitle('Uwu Song Guess API')
    .setDescription('HTTP contract for the standalone song-guess service')
    .setVersion('1.0')
    .build();
  SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, openApi));
  await app.listen(config.PORT, '0.0.0.0');
}

await bootstrap();
