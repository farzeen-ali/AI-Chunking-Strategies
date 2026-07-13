import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const configService = app.get(ConfigService);
  const port = configService.get<number>('PORT', 3000);

  // Serve the vanilla JS/Tailwind dashboard directly — no separate frontend server needed.
  app.useStaticAssets(join(__dirname, '..', 'public'));

  app.enableCors();

  await app.listen(port);

  // eslint-disable-next-line no-console
  console.log(`\nAI Knowledge Ingestion Pipeline is running:`);
  // eslint-disable-next-line no-console
  console.log(`   Dashboard:  http://localhost:${port}`);
  // eslint-disable-next-line no-console
  console.log(`   API:        http://localhost:${port}/ai/upload (POST)\n`);
}

bootstrap();
