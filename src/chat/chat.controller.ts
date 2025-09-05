import {
  Controller,
  Post,
  Get,
  Body,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { ChatService, ChatMessage, ChatResponse } from "./chat.service";
import { NotionMcpService } from "../notion-mcp/notion-mcp.service";

@Controller("chat")
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly notionMcpService: NotionMcpService
  ) {}

  @Post()
  async chat(@Body() chatMessage: ChatMessage): Promise<ChatResponse> {
    const requestId = Math.random().toString(36).substr(2, 9);
    console.log(
      `\n🎯 [ChatController] [${requestId}] New chat request received`
    );
    console.log(`📝 [ChatController] [${requestId}] Message:`, chatMessage);

    try {
      if (!chatMessage.message || chatMessage.message.trim().length === 0) {
        console.error(
          `❌ [ChatController] [${requestId}] Empty message received`
        );
        throw new HttpException("Message is required", HttpStatus.BAD_REQUEST);
      }

      console.log(
        `🚀 [ChatController] [${requestId}] Forwarding to chat service...`
      );
      const result = await this.chatService.processChat(chatMessage);
      console.log(
        `✅ [ChatController] [${requestId}] Chat processing completed successfully`
      );
      console.log(
        `📤 [ChatController] [${requestId}] Response length: ${result.response?.length || 0} chars`
      );

      if (result.error) {
        console.warn(
          `⚠️  [ChatController] [${requestId}] Response contains error: ${result.error}`
        );
      }

      return result;
    } catch (error) {
      console.error(
        `❌ [ChatController] [${requestId}] Chat controller error:`,
        error
      );
      console.error(
        `❌ [ChatController] [${requestId}] Error stack:`,
        error.stack
      );
      throw new HttpException(
        error.message || "Internal server error",
        error.status || HttpStatus.INTERNAL_SERVER_ERROR
      );
    }
  }

  @Get("health")
  async health() {
    console.log("🏥 [ChatController] Health check requested");
    try {
      const mcpStatus = await this.notionMcpService.healthCheck();
      console.log("✅ [ChatController] Health check completed:", mcpStatus);
      return {
        status: "ok",
        timestamp: new Date().toISOString(),
        mcp: mcpStatus,
      };
    } catch (error) {
      console.error("❌ [ChatController] Health check failed:", error);
      return {
        status: "error",
        timestamp: new Date().toISOString(),
        error: error.message,
        mcp: { status: "error", mcpConnected: false, error: error.message },
      };
    }
  }

  @Get("tools")
  async getAvailableTools() {
    console.log("🔧 [ChatController] Tools list requested");
    try {
      const tools = await this.notionMcpService.getAvailableTools();
      console.log(`✅ [ChatController] Found ${tools.length} tools`);
      return {
        tools,
        count: tools.length,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      console.error("❌ [ChatController] Failed to get tools:", error);
      throw new HttpException(
        `Failed to get tools: ${error.message}`,
        HttpStatus.SERVICE_UNAVAILABLE
      );
    }
  }
}
