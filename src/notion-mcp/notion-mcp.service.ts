import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

// Use global fetch (available in Node.js 18+)
const fetch = globalThis.fetch;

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

@Injectable()
export class NotionMcpService {
  private readonly notionToken: string;
  private readonly notionApiUrl = "https://api.notion.com/v1";

  constructor(private configService: ConfigService) {
    console.log("🏗️  [NotionMcpService] Initializing NotionMcpService...");
    this.notionToken = this.configService.get<string>("NOTION_TOKEN", "");

    console.log(
      `🔐 [NotionMcpService] Notion token present: ${!!this.notionToken}`
    );
    if (this.notionToken) {
      console.log(
        `🔐 [NotionMcpService] Notion token length: ${this.notionToken.length} chars`
      );
      console.log(
        `🔐 [NotionMcpService] Notion token starts with: ${this.notionToken.substring(0, 10)}...`
      );
    }

    if (!this.notionToken) {
      console.warn(
        "⚠️  [NotionMcpService] NOTION_TOKEN not found in environment variables. Notion API calls will fail."
      );
    } else {
      console.log("✅ [NotionMcpService] Notion token configured successfully");
    }
  }

  private async callNotionAPI(
    endpoint: string,
    options: any = {}
  ): Promise<any> {
    console.log(`🌐 [NotionAPI] Calling endpoint: ${endpoint}`);
    console.log(`🌐 [NotionAPI] Options:`, {
      ...options,
      body: options.body ? "JSON payload present" : "No body",
    });

    if (!this.notionToken) {
      console.error("❌ [NotionAPI] Notion token not configured");
      throw new Error(
        "Notion token not configured. Please set NOTION_TOKEN in your environment variables."
      );
    }

    const url = `${this.notionApiUrl}${endpoint}`;
    const headers = {
      Authorization: `Bearer ${this.notionToken}`,
      "Content-Type": "application/json",
      "Notion-Version": "2022-06-28",
      ...options.headers,
    };

    console.log(`🌐 [NotionAPI] Making request to: ${url}`);
    console.log(`🌐 [NotionAPI] Headers:`, {
      ...headers,
      Authorization: "Bearer [REDACTED]",
    });

    try {
      const response = await fetch(url, {
        ...options,
        headers,
      });

      console.log(
        `🌐 [NotionAPI] Response status: ${response.status} ${response.statusText}`
      );

      if (!response.ok) {
        const errorData = await response.text();
        console.error(`❌ [NotionAPI] Error response:`, errorData);
        throw new Error(`Notion API error ${response.status}: ${errorData}`);
      }

      const jsonResponse = await response.json();
      console.log(
        `✅ [NotionAPI] Success! Response keys:`,
        Object.keys(jsonResponse)
      );

      if (jsonResponse.results) {
        console.log(
          `✅ [NotionAPI] Found ${jsonResponse.results.length} results`
        );
      }

      return jsonResponse;
    } catch (error) {
      console.error("❌ [NotionAPI] API call failed:", error.message);
      console.error("❌ [NotionAPI] Error details:", error);
      throw error;
    }
  }

  async getAvailableTools(): Promise<MCPTool[]> {
    return [
      {
        name: "list_notion_pages",
        description: "List all pages in the Notion workspace",
        inputSchema: {
          type: "object",
          properties: {
            pageSize: {
              type: "number",
              description: "Number of pages to return (max 100)",
              maximum: 100,
              default: 10,
            },
          },
        },
      },
      {
        name: "search_notion",
        description: "Search for content in Notion workspace by title",
        inputSchema: {
          type: "object",
          properties: {
            query: {
              type: "string",
              description: "Search query to find pages by title",
            },
          },
          required: ["query"],
        },
      },
      {
        name: "get_notion_page",
        description: "Get details of a specific Notion page by ID",
        inputSchema: {
          type: "object",
          properties: {
            page_id: {
              type: "string",
              description: "The ID of the page to retrieve",
            },
          },
          required: ["page_id"],
        },
      },
      {
        name: "list_notion_databases",
        description: "List all databases in the Notion workspace",
        inputSchema: {
          type: "object",
          properties: {
            pageSize: {
              type: "number",
              description: "Number of databases to return (max 100)",
              maximum: 100,
              default: 10,
            },
          },
        },
      },
      {
        name: "create_notion_page",
        description: "Create a new page in Notion workspace",
        inputSchema: {
          type: "object",
          properties: {
            parent_page_id: {
              type: "string",
              description:
                "The ID of the parent page where the new page will be created. If not provided, will use the workspace root.",
            },
            title: {
              type: "string",
              description: "The title of the new page",
            },
            content: {
              type: "string",
              description: "Optional initial content for the page",
            },
          },
          required: ["title"],
        },
      },
      {
        name: "create_notion_database",
        description:
          "Create a new database (dashboard) in Notion workspace for inventory management or other structured data",
        inputSchema: {
          type: "object",
          properties: {
            parent_page_id: {
              type: "string",
              description:
                "The ID of the parent page where the database will be created. If not provided, will use the workspace root.",
            },
            title: {
              type: "string",
              description: "The title of the new database/dashboard",
            },
            description: {
              type: "string",
              description: "Optional description for the database",
            },
            database_type: {
              type: "string",
              description: "Type of database to create with predefined schema",
              enum: ["inventory", "tasks", "contacts", "custom"],
              default: "inventory",
            },
          },
          required: ["title"],
        },
      },
    ];
  }

  async callTool(name: string, args: any): Promise<any> {
    console.log(`🔧 [NotionMcpService] Calling tool: ${name}`);
    console.log(`🔧 [NotionMcpService] Tool arguments:`, args);

    try {
      let result;
      switch (name) {
        case "list_notion_pages":
          result = await this.listPages(args.pageSize || 10);
          break;

        case "search_notion":
          result = await this.searchPages(args.query);
          break;

        case "get_notion_page":
          result = await this.getPage(args.page_id);
          break;

        case "list_notion_databases":
          result = await this.listDatabases(args.pageSize || 10);
          break;

        case "create_notion_page":
          result = await this.createPage(
            args.title,
            args.parent_page_id,
            args.content
          );
          break;

        case "create_notion_database":
          result = await this.createDatabase(
            args.title,
            args.parent_page_id,
            args.description,
            args.database_type || "inventory"
          );
          break;

        default:
          console.error(`❌ [NotionMcpService] Unknown tool: ${name}`);
          throw new Error(`Unknown tool: ${name}`);
      }

      console.log(`✅ [NotionMcpService] Tool ${name} completed successfully`);
      return result;
    } catch (error) {
      console.error(
        `❌ [NotionMcpService] Tool ${name} failed:`,
        error.message
      );
      return {
        error: true,
        message: error.message,
        content: `Failed to execute ${name}: ${error.message}`,
      };
    }
  }

  private async listPages(pageSize: number = 10): Promise<any> {
    try {
      const response = await this.callNotionAPI("/search", {
        method: "POST",
        body: JSON.stringify({
          filter: {
            property: "object",
            value: "page",
          },
          page_size: Math.min(pageSize, 100),
        }),
      });

      const pages = response.results.map((page: any) => ({
        id: page.id,
        title: this.extractTitle(page),
        url: page.url,
        created_time: page.created_time,
        last_edited_time: page.last_edited_time,
      }));

      return {
        content: `Found ${pages.length} pages in your Notion workspace:\n\n${pages
          .map(
            (page) =>
              `📄 **${page.title}**\n   ID: ${page.id}\n   Created: ${new Date(page.created_time).toLocaleDateString()}\n   Last edited: ${new Date(page.last_edited_time).toLocaleDateString()}\n`
          )
          .join("\n")}`,
        pages: pages,
      };
    } catch (error) {
      throw new Error(`Failed to list pages: ${error.message}`);
    }
  }

  private async searchPages(query: string): Promise<any> {
    try {
      const response = await this.callNotionAPI("/search", {
        method: "POST",
        body: JSON.stringify({
          query: query,
          filter: {
            property: "object",
            value: "page",
          },
        }),
      });

      const pages = response.results.map((page: any) => ({
        id: page.id,
        title: this.extractTitle(page),
        url: page.url,
        created_time: page.created_time,
        last_edited_time: page.last_edited_time,
      }));

      return {
        content: `Search results for "${query}":\n\n${
          pages.length === 0
            ? "No pages found matching your search."
            : pages
                .map(
                  (page) =>
                    `📄 **${page.title}**\n   ID: ${page.id}\n   Created: ${new Date(page.created_time).toLocaleDateString()}\n   Last edited: ${new Date(page.last_edited_time).toLocaleDateString()}\n`
                )
                .join("\n")
        }`,
        pages: pages,
        query: query,
      };
    } catch (error) {
      throw new Error(`Failed to search pages: ${error.message}`);
    }
  }

  private async getPage(pageId: string): Promise<any> {
    try {
      const page = await this.callNotionAPI(`/pages/${pageId}`);

      return {
        content: `📄 **${this.extractTitle(page)}**\n\nPage Details:\n- ID: ${page.id}\n- Created: ${new Date(page.created_time).toLocaleDateString()}\n- Last edited: ${new Date(page.last_edited_time).toLocaleDateString()}\n- URL: ${page.url}`,
        page: {
          id: page.id,
          title: this.extractTitle(page),
          url: page.url,
          created_time: page.created_time,
          last_edited_time: page.last_edited_time,
          properties: page.properties,
        },
      };
    } catch (error) {
      throw new Error(`Failed to get page: ${error.message}`);
    }
  }

  private async listDatabases(pageSize: number = 10): Promise<any> {
    try {
      const response = await this.callNotionAPI("/search", {
        method: "POST",
        body: JSON.stringify({
          filter: {
            property: "object",
            value: "database",
          },
          page_size: Math.min(pageSize, 100),
        }),
      });

      const databases = response.results.map((db: any) => ({
        id: db.id,
        title: this.extractTitle(db),
        url: db.url,
        created_time: db.created_time,
        last_edited_time: db.last_edited_time,
      }));

      return {
        content: `Found ${databases.length} databases in your Notion workspace:\n\n${databases
          .map(
            (db) =>
              `🗃️ **${db.title}**\n   ID: ${db.id}\n   Created: ${new Date(db.created_time).toLocaleDateString()}\n   Last edited: ${new Date(db.last_edited_time).toLocaleDateString()}\n`
          )
          .join("\n")}`,
        databases: databases,
      };
    } catch (error) {
      throw new Error(`Failed to list databases: ${error.message}`);
    }
  }

  private extractTitle(item: any): string {
    if (item.properties?.title?.title?.length > 0) {
      return item.properties.title.title[0].plain_text;
    }
    if (item.properties?.Name?.title?.length > 0) {
      return item.properties.Name.title[0].plain_text;
    }
    return "Untitled";
  }

  private async createPage(
    title: string,
    parentPageId?: string,
    content?: string
  ): Promise<any> {
    try {
      let parent;

      if (parentPageId) {
        // Create page under specific parent
        parent = {
          page_id: parentPageId,
        };
      } else {
        // Find a suitable parent page by listing pages first
        const searchResponse = await this.callNotionAPI("/search", {
          method: "POST",
          body: JSON.stringify({
            filter: {
              property: "object",
              value: "page",
            },
            page_size: 1,
          }),
        });

        if (searchResponse.results && searchResponse.results.length > 0) {
          parent = {
            page_id: searchResponse.results[0].id,
          };
        } else {
          throw new Error(
            "No parent page found. Please provide a parent_page_id or create a page in your Notion workspace first."
          );
        }
      }

      const pageData: any = {
        parent: parent,
        properties: {
          title: [
            {
              text: {
                content: title,
              },
            },
          ],
        },
      };

      // Add content as children blocks if provided
      if (content) {
        pageData.children = [
          {
            paragraph: {
              rich_text: [
                {
                  text: {
                    content: content,
                  },
                },
              ],
            },
          },
        ];
      }

      console.log(
        `🔧 [NotionMcpService] Creating page with data:`,
        JSON.stringify(pageData, null, 2)
      );

      const response = await this.callNotionAPI("/pages", {
        method: "POST",
        body: JSON.stringify(pageData),
      });

      return {
        content: `✅ **Page Created Successfully!**\n\n📄 **${title}**\n- ID: ${response.id}\n- URL: ${response.url}\n- Created: ${new Date(response.created_time).toLocaleDateString()}`,
        page: {
          id: response.id,
          title: title,
          url: response.url,
          created_time: response.created_time,
        },
      };
    } catch (error) {
      console.error(
        `❌ [NotionMcpService] Failed to create page:`,
        error.message
      );
      throw new Error(`Failed to create page "${title}": ${error.message}`);
    }
  }

  private async createDatabase(
    title: string,
    parentPageId?: string,
    description?: string,
    databaseType: string = "inventory"
  ): Promise<any> {
    try {
      let parent;

      if (parentPageId) {
        parent = {
          type: "page_id",
          page_id: parentPageId,
        };
      } else {
        // Find a suitable parent page
        const searchResponse = await this.callNotionAPI("/search", {
          method: "POST",
          body: JSON.stringify({
            filter: {
              property: "object",
              value: "page",
            },
            page_size: 1,
          }),
        });

        if (searchResponse.results && searchResponse.results.length > 0) {
          parent = {
            type: "page_id",
            page_id: searchResponse.results[0].id,
          };
        } else {
          throw new Error(
            "No parent page found. Please provide a parent_page_id or create a page in your Notion workspace first."
          );
        }
      }

      // Define different schemas based on database type
      let properties;
      switch (databaseType) {
        case "inventory":
          properties = {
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
          break;
        case "tasks":
          properties = {
            Name: {
              title: {},
            },
            Status: {
              select: {
                options: [
                  { name: "Not Started", color: "gray" },
                  { name: "In Progress", color: "yellow" },
                  { name: "Completed", color: "green" },
                  { name: "Cancelled", color: "red" },
                ],
              },
            },
            Priority: {
              select: {
                options: [
                  { name: "High", color: "red" },
                  { name: "Medium", color: "yellow" },
                  { name: "Low", color: "green" },
                ],
              },
            },
            "Due Date": {
              date: {},
            },
            Assignee: {
              people: {},
            },
            Description: {
              rich_text: {},
            },
          };
          break;
        case "contacts":
          properties = {
            Name: {
              title: {},
            },
            Email: {
              email: {},
            },
            Phone: {
              phone_number: {},
            },
            Company: {
              rich_text: {},
            },
            Position: {
              rich_text: {},
            },
            "Contact Date": {
              date: {},
            },
            Notes: {
              rich_text: {},
            },
          };
          break;
        default: // custom
          properties = {
            Name: {
              title: {},
            },
            Status: {
              select: {
                options: [
                  { name: "Active", color: "green" },
                  { name: "Inactive", color: "gray" },
                ],
              },
            },
            "Created Date": {
              date: {},
            },
            Notes: {
              rich_text: {},
            },
          };
      }

      const databaseData: any = {
        parent: parent,
        title: [
          {
            text: {
              content: title,
            },
          },
        ],
        properties: properties,
      };

      // Add description if provided
      if (description) {
        databaseData.description = [
          {
            text: {
              content: description,
            },
          },
        ];
      }

      console.log(
        `🔧 [NotionMcpService] Creating database with data:`,
        JSON.stringify(databaseData, null, 2)
      );

      const response = await this.callNotionAPI("/databases", {
        method: "POST",
        body: JSON.stringify(databaseData),
      });

      const propertyNames = Object.keys(properties);

      return {
        content: `✅ **Database Created Successfully!**\n\n🗃️ **${title}**\n- ID: ${response.id}\n- URL: ${response.url}\n- Type: ${databaseType}\n- Created: ${new Date(response.created_time).toLocaleDateString()}\n- Properties: ${propertyNames.join(", ")}\n\n${description ? `📝 Description: ${description}\n\n` : ""}🎉 Your ${databaseType} dashboard is ready! You can now start adding items to track your data.`,
        database: {
          id: response.id,
          title: title,
          type: databaseType,
          url: response.url,
          created_time: response.created_time,
          properties: propertyNames,
        },
      };
    } catch (error) {
      console.error(
        `❌ [NotionMcpService] Failed to create database:`,
        error.message
      );
      throw new Error(`Failed to create database "${title}": ${error.message}`);
    }
  }

  async healthCheck(): Promise<{
    status: string;
    mcpConnected: boolean;
    error?: string;
  }> {
    console.log("🏥 [NotionMcpService] Starting health check...");

    try {
      if (!this.notionToken) {
        console.error(
          "❌ [NotionMcpService] Health check failed: No token configured"
        );
        return {
          status: "error",
          mcpConnected: false,
          error: "Notion token not configured",
        };
      }

      console.log("🏥 [NotionMcpService] Testing Notion API connection...");
      // Test the connection with a simple search
      await this.callNotionAPI("/search", {
        method: "POST",
        body: JSON.stringify({
          page_size: 1,
        }),
      });

      console.log("✅ [NotionMcpService] Health check passed");
      return { status: "ok", mcpConnected: true };
    } catch (error) {
      console.error(
        "❌ [NotionMcpService] Health check failed:",
        error.message
      );
      return {
        status: "error",
        mcpConnected: false,
        error: `Notion API connection failed: ${error.message}`,
      };
    }
  }
}
