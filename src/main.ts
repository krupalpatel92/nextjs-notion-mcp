import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module";
import { ValidationPipe } from "@nestjs/common";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Enable CORS for browser access
  app.enableCors({
    origin: ["http://localhost:8080"],
    methods: ["GET", "POST"],
    credentials: true,
  });

  // Enable validation
  app.useGlobalPipes(new ValidationPipe());

  const port = process.env.PORT || 8080;
  await app.listen(port);

  console.log(`🚀 NestJS ChatGPT + Notion Server running on port ${port}`);
  console.log(`📋 Open http://localhost:${port} in your browser`);
  console.log(`🔧 API endpoint: http://localhost:${port}/chat`);
  console.log(`\n📋 Environment variables needed:`);
  console.log(`   - OPENAI_API_KEY: Your OpenAI API key`);
  console.log(`   - NOTION_TOKEN: Your Notion integration token`);
}

bootstrap();
