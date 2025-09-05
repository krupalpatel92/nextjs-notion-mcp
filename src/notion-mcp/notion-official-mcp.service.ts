import { Injectable, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { OpenAPIToMCPConverter } from "../openapi-mcp-server";
import { HttpClient } from "../openapi-mcp-server";
import * as fs from "fs";
import * as path from "path";
import type { OpenAPIV3 } from "openapi-types";

export interface MCPTool {
  name: string;
  description: string;
  inputSchema: any;
}

export interface MCPResponse {
  jsonrpc: string;
  id: number;
  result?: any;
  error?: {
    code: number;
    message: string;
  };
}

interface NewToolMethod {
  name: string;
  description: string;
  inputSchema: any;
  returnSchema?: any;
}

@Injectable()
export class NotionOfficialMcpService implements OnModuleInit {
  private converter: OpenAPIToMCPConverter;
  private httpClient: HttpClient;
  private tools: MCPTool[] = [];
  private openApiLookup: Record<
    string,
    OpenAPIV3.OperationObject & { method: string; path: string }
  > = {};
  private readonly notionToken: string;
  private openApiSpec: OpenAPIV3.Document;

  constructor(private configService: ConfigService) {
    console.log(
      "🏗️  [NotionOfficialMcpService] Initializing NotionOfficialMcpService..."
    );
    this.notionToken = this.configService.get<string>("NOTION_TOKEN", "");

    console.log(
      `🔐 [NotionOfficialMcpService] Notion token present: ${!!this.notionToken}`
    );

    if (!this.notionToken) {
      console.warn(
        "⚠️  [NotionOfficialMcpService] NOTION_TOKEN not found in environment variables."
      );
    }
  }

  async onModuleInit() {
    try {
      console.log(
        "🔧 [NotionOfficialMcpService] Loading Notion OpenAPI specification..."
      );

      // Load the OpenAPI spec
      const specPath = path.join(
        process.cwd(),
        "scripts",
        "notion-openapi.json"
      );
      const specContent = fs.readFileSync(specPath, "utf-8");
      this.openApiSpec = JSON.parse(specContent) as OpenAPIV3.Document;

      console.log(
        "✅ [NotionOfficialMcpService] OpenAPI spec loaded successfully"
      );

      // Initialize the converter
      this.converter = new OpenAPIToMCPConverter(this.openApiSpec);

      // Initialize HTTP client with authentication
      this.httpClient = new HttpClient(
        {
          baseUrl: "https://api.notion.com",
          headers: {
            Authorization: `Bearer ${this.notionToken}`,
            "Notion-Version": "2022-06-28",
          },
        },
        this.openApiSpec
      );

      // Convert OpenAPI spec to MCP tools
      const mcpToolsResult = this.converter.convertToMCPTools();

      // Filter to only include the tools we want to expose for creating and managing content
      const allowedOperationIds = [
        "get-users",
        "get-user",
        "post-search",
        "retrieve-a-database",
        "post-database-query",
        "retrieve-a-page",
        "retrieve-a-page-property",
        "post-page",
        "patch-page",
        "create-a-database",
        "update-a-database",
        "get-block-children",
        "patch-block-children",
        "retrieve-a-block",
        "update-a-block",
        "delete-a-block",
        "create-a-comment",
        "retrieve-a-comment",
      ];

      // Extract tools from the API tools
      const apiTools = mcpToolsResult.tools.API?.methods || [];
      this.tools = apiTools
        .filter((tool: NewToolMethod) =>
          allowedOperationIds.includes(tool.name)
        )
        .map((tool: NewToolMethod) => {
          // Enhance descriptions for better AI understanding
          let description = tool.description;
          if (tool.name === "create-a-database") {
            description =
              "Create a new database/dashboard in Notion. Perfect for inventory management, task tracking, or organizing data. The system will automatically find a suitable parent page if none is provided and set up appropriate properties for the use case.";
          } else if (tool.name === "post-page") {
            description =
              "Create a new page in Notion. The system will automatically find a suitable parent page if none is provided.";
          } else if (tool.name === "post-search") {
            description =
              "Search for pages, databases, and other content in the Notion workspace by title or content.";
          }

          return {
            name: tool.name,
            description: description,
            inputSchema: tool.inputSchema,
          };
        });

      // Store the lookup for operation execution
      this.openApiLookup = mcpToolsResult.openApiLookup;

      console.log(
        `✅ [NotionOfficialMcpService] Initialized with ${this.tools.length} tools:`,
        this.tools.map((t) => t.name)
      );
    } catch (error) {
      console.error(
        "❌ [NotionOfficialMcpService] Failed to initialize:",
        error
      );
      throw error;
    }
  }

  async getAvailableTools(): Promise<MCPTool[]> {
    return this.tools;
  }

  async callTool(name: string, args: any): Promise<any> {
    console.log(`🔧 [NotionOfficialMcpService] Calling tool: ${name}`);
    console.log(`🔧 [NotionOfficialMcpService] Tool arguments:`, args);

    if (!this.notionToken) {
      throw new Error(
        "Notion token not configured. Please set NOTION_TOKEN in your environment variables."
      );
    }

    try {
      // Special handling for create-a-database to ensure we have a valid parent
      if (name === "create-a-database") {
        return await this.createDatabaseWithValidParent(args);
      }

      // Find the operation from the lookup
      const operationKey = `API-${name}`;
      const operation = this.openApiLookup[operationKey];

      if (!operation) {
        throw new Error(`Operation ${name} not found in OpenAPI specification`);
      }

      // Execute the operation using the HttpClient
      const response = await this.httpClient.executeOperation(operation, args);

      // Format the response based on the operation type
      return this.formatResponse(name, response.data, args);
    } catch (error) {
      console.error(
        `❌ [NotionOfficialMcpService] Tool ${name} failed:`,
        error.message
      );
      return {
        error: true,
        message: error.message,
        content: `Failed to execute ${name}: ${error.message}`,
      };
    }
  }

  private async createDatabaseWithValidParent(args: any): Promise<any> {
    try {
      let finalArgs = { ...args };

      // Check if we need to find a valid parent page
      if (!finalArgs.parent || !this.isValidUUID(finalArgs.parent.page_id)) {
        console.log(
          `🔍 [NotionOfficialMcpService] Invalid or missing parent page ID, searching for valid parent...`
        );

        // Search for available pages to use as parent
        const searchOperation = this.openApiLookup["API-post-search"];
        const searchResponse = await this.httpClient.executeOperation(
          searchOperation,
          {
            filter: {
              property: "object",
              value: "page",
            },
            page_size: 5,
          }
        );

        if (
          searchResponse.data.results &&
          searchResponse.data.results.length > 0
        ) {
          // Use the first available page as parent
          const parentPage = searchResponse.data.results[0];
          finalArgs.parent = {
            type: "page_id",
            page_id: parentPage.id,
          };
          console.log(
            `✅ [NotionOfficialMcpService] Using parent page: ${parentPage.id} (${this.extractTitle(parentPage)})`
          );
        } else {
          throw new Error(
            "No pages found in workspace. Please create a page in Notion first to serve as a parent for the database."
          );
        }
      }

      // Ensure the properties field is properly formatted for inventory management
      if (!finalArgs.properties) {
        console.log(
          `📋 [NotionOfficialMcpService] Adding default inventory properties...`
        );
        finalArgs.properties = {
          Name: {
            title: {},
          },
          Category: {
            select: {
              options: [
                { name: "Electronics", color: "blue" },
                { name: "Clothing", color: "green" },
                { name: "Food", color: "orange" },
                { name: "Tools", color: "red" },
                { name: "Books", color: "purple" },
                { name: "Other", color: "gray" },
              ],
            },
          },
          Quantity: {
            number: {},
          },
          Price: {
            number: {
              format: "dollar",
            },
          },
          Status: {
            select: {
              options: [
                { name: "In Stock", color: "green" },
                { name: "Low Stock", color: "yellow" },
                { name: "Out of Stock", color: "red" },
                { name: "Discontinued", color: "gray" },
              ],
            },
          },
          "Last Updated": {
            date: {},
          },
          Notes: {
            rich_text: {},
          },
        };
      }

      console.log(
        `🔧 [NotionOfficialMcpService] Creating database with args:`,
        JSON.stringify(finalArgs, null, 2)
      );

      // Execute the create-a-database operation
      const operation = this.openApiLookup["API-create-a-database"];
      const response = await this.httpClient.executeOperation(
        operation,
        finalArgs
      );

      // Format the response
      return this.formatResponse("create-a-database", response.data, finalArgs);
    } catch (error) {
      console.error(
        `❌ [NotionOfficialMcpService] Failed to create database:`,
        error.message
      );
      throw error;
    }
  }

  private isValidUUID(str: string): boolean {
    if (!str) return false;
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    return uuidRegex.test(str);
  }

  private formatResponse(operationName: string, data: any, args: any): any {
    switch (operationName) {
      case "post-search":
        return this.formatSearchResults(data, args.query);

      case "post-page":
        const pageTitle = this.extractTitle(data);
        return {
          content: `✅ **Page Created Successfully!**\n\n📄 **${pageTitle}**\n- ID: ${data.id}\n- URL: ${data.url}\n- Created: ${new Date(data.created_time).toLocaleDateString()}`,
          page: data,
        };

      case "create-a-database":
        const dbTitle = this.extractTitle(data);
        const propertyNames = Object.keys(data.properties || {});
        return {
          content: `✅ **Database Created Successfully!**\n\n🗃️ **${dbTitle}**\n- ID: ${data.id}\n- URL: ${data.url}\n- Created: ${new Date(data.created_time).toLocaleDateString()}\n- Properties: ${propertyNames.join(", ")}\n\n🎉 Your dashboard is ready! You can now start adding items to it.`,
          database: data,
        };

      case "retrieve-a-page":
        const retrievedPageTitle = this.extractTitle(data);
        return {
          content: `📄 **${retrievedPageTitle}**\n\nPage Details:\n- ID: ${data.id}\n- Created: ${new Date(data.created_time).toLocaleDateString()}\n- Last edited: ${new Date(data.last_edited_time).toLocaleDateString()}\n- URL: ${data.url}`,
          page: data,
        };

      case "retrieve-a-database":
        const retrievedDbTitle = this.extractTitle(data);
        const retrievedPropertyNames = Object.keys(data.properties || {});
        return {
          content: `🗃️ **${retrievedDbTitle}**\n\nDatabase Details:\n- ID: ${data.id}\n- Created: ${new Date(data.created_time).toLocaleDateString()}\n- Last edited: ${new Date(data.last_edited_time).toLocaleDateString()}\n- Properties: ${retrievedPropertyNames.join(", ")}\n- URL: ${data.url}`,
          database: data,
        };

      case "post-database-query":
        const results =
          data.results?.map((page: any) => ({
            id: page.id,
            title: this.extractTitle(page),
            url: page.url,
            created_time: page.created_time,
            last_edited_time: page.last_edited_time,
          })) || [];

        return {
          content: `Found ${results.length} items in the database:\n\n${results
            .map(
              (item: any) =>
                `📄 **${item.title}**\n   ID: ${item.id}\n   Last edited: ${new Date(item.last_edited_time).toLocaleDateString()}\n`
            )
            .join("\n")}`,
          results: data.results,
        };

      case "patch-page":
        const updatedPageTitle = this.extractTitle(data);
        return {
          content: `✅ **Page Updated Successfully!**\n\n📄 **${updatedPageTitle}**\n- ID: ${data.id}\n- Last edited: ${new Date(data.last_edited_time).toLocaleDateString()}`,
          page: data,
        };

      case "update-a-database":
        const updatedDbTitle = this.extractTitle(data);
        return {
          content: `✅ **Database Updated Successfully!**\n\n🗃️ **${updatedDbTitle}**\n- ID: ${data.id}\n- Last edited: ${new Date(data.last_edited_time).toLocaleDateString()}`,
          database: data,
        };

      case "patch-block-children":
        return {
          content: `✅ **Content Added Successfully!**\n\nAdded ${data.results?.length || 0} blocks to the page.`,
          blocks: data.results,
        };

      case "create-a-comment":
        return {
          content: `✅ **Comment Created Successfully!**\n\n- ID: ${data.id}\n- Created: ${new Date(data.created_time).toLocaleDateString()}`,
          comment: data,
        };

      default:
        return {
          content: `✅ Operation ${operationName} completed successfully`,
          data: data,
        };
    }
  }

  private formatSearchResults(data: any, query?: string): any {
    const pages =
      data.results?.filter((item: any) => item.object === "page") || [];
    const databases =
      data.results?.filter((item: any) => item.object === "database") || [];

    let content = query
      ? `Search results for "${query}":\n\n`
      : "Search results:\n\n";

    if (databases.length > 0) {
      content += `**Databases (${databases.length}):**\n`;
      databases.forEach((db: any) => {
        content += `🗃️ **${this.extractTitle(db)}**\n   ID: ${db.id}\n   URL: ${db.url}\n\n`;
      });
    }

    if (pages.length > 0) {
      content += `**Pages (${pages.length}):**\n`;
      pages.forEach((page: any) => {
        content += `📄 **${this.extractTitle(page)}**\n   ID: ${page.id}\n   URL: ${page.url}\n\n`;
      });
    }

    if (pages.length === 0 && databases.length === 0) {
      content += "No results found.";
    }

    return {
      content,
      results: data.results,
      pages,
      databases,
    };
  }

  private extractTitle(item: any): string {
    // Handle different title property structures
    if (item.properties?.title?.title?.length > 0) {
      return item.properties.title.title[0].plain_text;
    }
    if (item.properties?.Name?.title?.length > 0) {
      return item.properties.Name.title[0].plain_text;
    }
    if (item.title?.length > 0) {
      return item.title[0].plain_text || item.title[0].text?.content;
    }
    return "Untitled";
  }

  async healthCheck(): Promise<{
    status: string;
    mcpConnected: boolean;
    toolsAvailable: number;
    error?: string;
  }> {
    console.log("🏥 [NotionOfficialMcpService] Starting health check...");

    try {
      if (!this.notionToken) {
        return {
          status: "error",
          mcpConnected: false,
          toolsAvailable: 0,
          error: "Notion token not configured",
        };
      }

      // Test connection by doing a simple search
      await this.callTool("post-search", {
        page_size: 1,
      });

      return {
        status: "ok",
        mcpConnected: true,
        toolsAvailable: this.tools.length,
      };
    } catch (error) {
      console.error(
        "❌ [NotionOfficialMcpService] Health check failed:",
        error.message
      );
      return {
        status: "error",
        mcpConnected: false,
        toolsAvailable: this.tools.length,
        error: `Notion API connection failed: ${error.message}`,
      };
    }
  }
}
