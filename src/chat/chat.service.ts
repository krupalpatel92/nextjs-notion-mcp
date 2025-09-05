import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import OpenAI from "openai";
import { NotionOfficialMcpService } from "../notion-mcp/notion-official-mcp.service";

export interface ChatMessage {
  message: string;
}

export interface ChatResponse {
  response: string;
  error?: string;
}

@Injectable()
export class ChatService {
  private openai: OpenAI;

  constructor(
    private configService: ConfigService,
    private notionOfficialMcpService: NotionOfficialMcpService
  ) {
    console.log("🏗️  [ChatService] Initializing ChatService...");
    const apiKey = this.configService.get<string>("OPENAI_API_KEY");

    console.log(`🔐 [ChatService] OpenAI API Key present: ${!!apiKey}`);
    if (apiKey) {
      console.log(
        `🔐 [ChatService] OpenAI API Key length: ${apiKey.length} chars`
      );
      console.log(
        `🔐 [ChatService] OpenAI API Key starts with: ${apiKey.substring(0, 10)}...`
      );
    }

    if (!apiKey) {
      console.error(
        "❌ [ChatService] OPENAI_API_KEY environment variable is required"
      );
      throw new Error("OPENAI_API_KEY environment variable is required");
    }

    this.openai = new OpenAI({ apiKey });
    console.log("✅ [ChatService] OpenAI client initialized successfully");
  }

  async processChat(chatMessage: ChatMessage): Promise<ChatResponse> {
    console.log("\n🚀 [ChatService] Starting chat processing...");
    console.log(`📝 [ChatService] User message: "${chatMessage.message}"`);

    try {
      const { message } = chatMessage;

      // Get available MCP tools (with fallback)
      console.log("🔧 [ChatService] Fetching available tools...");
      let mcpTools = [];
      try {
        mcpTools = await this.notionOfficialMcpService.getAvailableTools();
        console.log(
          `✅ [ChatService] Found ${mcpTools.length} MCP tools:`,
          mcpTools.map((t) => t.name)
        );
      } catch (error) {
        console.warn(
          "⚠️  [ChatService] MCP tools not available:",
          error.message
        );
        // Continue without MCP tools if they're not available
      }

      // Convert MCP tools to OpenAI format
      const openAITools = mcpTools.map((tool) => ({
        type: "function" as const,
        function: {
          name: tool.name,
          description: tool.description,
          parameters: tool.inputSchema,
        },
      }));
      console.log(
        `🔄 [ChatService] Converted ${openAITools.length} tools for OpenAI`
      );

      const systemMessage =
        mcpTools.length > 0
          ? "You are a helpful AI assistant with access to a Notion workspace through MCP tools. Use the available tools to help users manage their Notion content. Always explain what you're doing and provide helpful, detailed responses."
          : "You are a helpful AI assistant. Note: The Notion MCP server is currently not available, so I cannot access your Notion workspace directly. However, I can still help answer questions and provide guidance about Notion usage and best practices.";

      console.log(
        `📋 [ChatService] Using system message: ${systemMessage.substring(0, 100)}...`
      );

      // Call OpenAI with MCP tools (if available)
      const completionConfig: any = {
        model: "gpt-4",
        messages: [
          {
            role: "system",
            content: systemMessage,
          },
          { role: "user", content: message },
        ],
      };

      if (openAITools.length > 0) {
        completionConfig.tools = openAITools;
        completionConfig.tool_choice = "auto";
        console.log(
          `🛠️  [ChatService] Added ${openAITools.length} tools to OpenAI config`
        );
      } else {
        console.log(
          "⚪ [ChatService] No tools available, proceeding without tools"
        );
      }

      console.log("🤖 [ChatService] Calling OpenAI API...");
      const completion =
        await this.openai.chat.completions.create(completionConfig);

      console.log("✅ [ChatService] OpenAI API call successful");
      const assistantMessage = completion.choices[0].message;
      console.log(
        `💬 [ChatService] Assistant response length: ${assistantMessage.content?.length || 0} chars`
      );
      console.log(
        `🔧 [ChatService] Tool calls requested: ${assistantMessage.tool_calls?.length || 0}`
      );

      if (assistantMessage.tool_calls?.length > 0) {
        console.log(
          "🔧 [ChatService] Tool calls:",
          assistantMessage.tool_calls.map((tc) => tc.function.name)
        );
      }
      let finalResponse =
        assistantMessage.content ||
        "I can help you with your questions. What would you like to know?";

      // Execute tool calls if any and if MCP is available
      if (
        assistantMessage.tool_calls &&
        assistantMessage.tool_calls.length > 0 &&
        mcpTools.length > 0
      ) {
        console.log(
          `🔧 [ChatService] Executing ${assistantMessage.tool_calls.length} tool calls...`
        );
        const toolResults = [];

        for (const toolCall of assistantMessage.tool_calls) {
          console.log(
            `🔧 [ChatService] Calling tool: ${toolCall.function.name} with args:`,
            toolCall.function.arguments
          );
          try {
            const result = await this.notionOfficialMcpService.callTool(
              toolCall.function.name,
              JSON.parse(toolCall.function.arguments)
            );
            console.log(
              `✅ [ChatService] Tool ${toolCall.function.name} succeeded`
            );

            toolResults.push({
              tool: toolCall.function.name,
              arguments: toolCall.function.arguments,
              result: result,
            });
          } catch (error) {
            console.error(
              `❌ [ChatService] Tool ${toolCall.function.name} failed:`,
              error.message
            );
            toolResults.push({
              tool: toolCall.function.name,
              arguments: toolCall.function.arguments,
              error: error.message,
            });
          }
        }

        console.log(
          `🔧 [ChatService] All tool calls completed. Generating final response...`
        );
        // Get final response with tool results
        const followUpCompletion = await this.openai.chat.completions.create({
          model: "gpt-4",
          messages: [
            {
              role: "system",
              content:
                "You are a helpful AI assistant. The user asked a question, and you used tools to get information from their Notion workspace. Now summarize the results in a helpful, human-friendly way. If there were errors, explain them clearly and suggest alternatives.",
            },
            {
              role: "user",
              content: `Original question: "${message}"\n\nTool execution results:\n${JSON.stringify(toolResults, null, 2)}\n\nPlease provide a helpful summary of the results.`,
            },
          ],
        });

        finalResponse =
          followUpCompletion.choices[0].message.content ||
          "I executed the tools but couldn't generate a summary.";
        console.log(
          `✅ [ChatService] Final response generated with tool results`
        );
      } else {
        console.log(
          "⚪ [ChatService] No tool calls to execute, using direct response"
        );
      }

      console.log(
        `🎯 [ChatService] Final response length: ${finalResponse.length} chars`
      );
      return { response: finalResponse };
    } catch (error) {
      console.error("❌ [ChatService] Chat service error:", error);
      console.error("❌ [ChatService] Error stack:", error.stack);

      // Provide more specific error messages
      if (error.message?.includes("API key")) {
        console.error("❌ [ChatService] OpenAI API key error detected");
        return {
          response:
            "I'm having trouble connecting to OpenAI. Please check that your OPENAI_API_KEY is set correctly in your environment variables.",
          error: "OpenAI API key error",
        };
      }

      if (error.code === "insufficient_quota") {
        console.error("❌ [ChatService] OpenAI quota exceeded");
        return {
          response:
            "I'm having trouble connecting to OpenAI due to quota limits. Please check your OpenAI account billing and usage.",
          error: "OpenAI quota exceeded",
        };
      }

      if (error.code === "rate_limit_exceeded") {
        console.error("❌ [ChatService] OpenAI rate limit exceeded");
        return {
          response:
            "I'm currently receiving too many requests. Please wait a moment and try again.",
          error: "OpenAI rate limit exceeded",
        };
      }

      console.error(
        "❌ [ChatService] Generic error, returning fallback response"
      );
      return {
        response:
          "I apologize, but I encountered an error while processing your request. Please try again in a moment.",
        error: error.message,
      };
    }
  }
}
