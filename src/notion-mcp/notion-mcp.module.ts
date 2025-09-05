import { Module } from "@nestjs/common";
import { NotionMcpService } from "./notion-mcp.service";
import { NotionOfficialMcpService } from "./notion-official-mcp.service";

@Module({
  providers: [NotionMcpService, NotionOfficialMcpService],
  exports: [NotionMcpService, NotionOfficialMcpService],
})
export class NotionMcpModule {}
