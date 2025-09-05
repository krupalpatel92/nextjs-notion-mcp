import { Module } from '@nestjs/common';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { NotionMcpModule } from '../notion-mcp/notion-mcp.module';

@Module({
  imports: [NotionMcpModule],
  controllers: [ChatController],
  providers: [ChatService],
})
export class ChatModule {}
