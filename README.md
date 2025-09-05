# ChatGPT + Notion MCP with NestJS

A professional NestJS application that integrates ChatGPT with your Notion workspace using the Model Context Protocol (MCP).

## 🚀 Features

- **NestJS Framework**: Professional, scalable architecture
- **ChatGPT Integration**: Use GPT-4 with your Notion data
- **Web Interface**: Beautiful, responsive chat interface
- **MCP Protocol**: Seamless connection to Notion MCP server
- **Real-time Chat**: Interactive conversation with your Notion workspace
- **Error Handling**: Robust error handling and logging
- **Health Checks**: Monitor MCP server connection status

## 📋 Prerequisites

1. **Node.js** (v18 or higher)
2. **Notion Integration Token** - [Create one here](https://www.notion.so/profile/integrations)
3. **OpenAI API Key** - [Get one here](https://platform.openai.com/api-keys)
4. **Notion MCP Server** - Running on port 3000

## 🛠️ Setup Instructions

### Step 1: Install Dependencies

```bash
cd nestjs-chatgpt-notion
npm install
# or
yarn install
```

### Step 2: Environment Configuration

```bash
# Copy the example environment file
cp .env.example .env

# Edit .env with your actual values
nano .env
```

Required environment variables:
```env
OPENAI_API_KEY=sk-your_openai_api_key_here
NOTION_TOKEN=ntn_your_notion_token_here
MCP_SERVER_URL=http://localhost:3000/mcp
MCP_AUTH_TOKEN=your_mcp_auth_token_here
PORT=8080
```

### Step 3: Start the Notion MCP Server

In a separate terminal:
```bash
# Navigate to the MCP server directory
cd ../

# Start the MCP server with HTTP transport
NOTION_TOKEN="your_notion_token" npx @notionhq/notion-mcp-server --transport http --port 3000

# Copy the generated auth token to your .env file
```

### Step 4: Run the NestJS Application

```bash
# Development mode with hot reload
npm run start:dev

# Production mode
npm run build
npm run start:prod
```

### Step 5: Access the Application

Open your browser and go to:
- **Web Interface**: http://localhost:8080
- **API Health Check**: http://localhost:8080/chat/health
- **Available Tools**: http://localhost:8080/chat/tools

## 🏗️ Architecture

```
src/
├── main.ts                 # Application bootstrap
├── app.module.ts          # Root module
├── app.controller.ts      # Home page controller
├── chat/                  # Chat module
│   ├── chat.module.ts
│   ├── chat.controller.ts # REST API endpoints
│   └── chat.service.ts    # ChatGPT integration logic
└── notion-mcp/            # Notion MCP module
    ├── notion-mcp.module.ts
    └── notion-mcp.service.ts # MCP server communication
```

## 🔧 API Endpoints

### POST /chat
Send a message to ChatGPT with Notion context.

**Request:**
```json
{
  "message": "List my recent pages"
}
```

**Response:**
```json
{
  "response": "Here are your recent Notion pages: ..."
}
```

### GET /chat/health
Check the health of the MCP server connection.

**Response:**
```json
{
  "status": "ok",
  "timestamp": "2025-09-05T12:00:00.000Z",
  "mcp": {
    "status": "ok",
    "mcpConnected": true
  }
}
```

### GET /chat/tools
List available Notion tools from the MCP server.

**Response:**
```json
{
  "tools": [...],
  "count": 25,
  "timestamp": "2025-09-05T12:00:00.000Z"
}
```

## 💬 Usage Examples

### Web Interface
1. Open http://localhost:8080 in your browser
2. Type natural language queries like:
   - "List my recent pages"
   - "Search for pages about project planning"
   - "Create a new page called 'Meeting Notes'"
   - "Show me the structure of my workspace"

### API Usage
```bash
# Using curl
curl -X POST http://localhost:8080/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "List my Notion pages"}'

# Using fetch in JavaScript
const response = await fetch('/chat', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ message: 'List my pages' })
});
const result = await response.json();
```

## 🔍 Troubleshooting

### Common Issues

1. **"MCP Server error: 500"**
   - Ensure the Notion MCP server is running on port 3000
   - Check the MCP_AUTH_TOKEN is correct
   - Verify your NOTION_TOKEN is valid

2. **"Cannot find module '@nestjs/...'"**
   - Run `npm install` or `yarn install`
   - Make sure you're in the correct directory

3. **"OpenAI API error"**
   - Verify your OPENAI_API_KEY is valid
   - Check you have sufficient OpenAI credits

4. **"Notion access denied"**
   - Ensure your integration has access to the pages you're querying
   - Check the integration permissions in Notion

### Debug Mode

Enable debug logging:
```bash
DEBUG=* npm run start:dev
```

### Health Check

Test the MCP connection:
```bash
curl http://localhost:8080/chat/health
```

## 🎯 What You Can Do

- **Page Management**: Create, read, update, and search pages
- **Database Operations**: Query and manipulate Notion databases
- **Content Analysis**: Let AI analyze and organize your Notion content
- **Automated Workflows**: Build custom automation with ChatGPT
- **Smart Search**: Natural language search across your workspace
- **Content Creation**: AI-assisted content generation for Notion

## 🚀 Deployment

### Docker Deployment
```bash
# Build Docker image
docker build -t chatgpt-notion-nestjs .

# Run with environment variables
docker run -p 8080:8080 \
  -e OPENAI_API_KEY=your_key \
  -e NOTION_TOKEN=your_token \
  -e MCP_AUTH_TOKEN=your_mcp_token \
  chatgpt-notion-nestjs
```

### Production Deployment
```bash
# Build the application
npm run build

# Start in production mode
NODE_ENV=production npm run start:prod
```

## 📚 Learn More

- [NestJS Documentation](https://docs.nestjs.com/)
- [OpenAI API Guide](https://platform.openai.com/docs/)
- [Notion API Reference](https://developers.notion.com/reference/)
- [Model Context Protocol](https://spec.modelcontextprotocol.io/)

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a pull request

## 📄 License

This project is licensed under the MIT License.

---

**Happy coding! 🎉** Your ChatGPT + Notion integration is now ready to use with the power and elegance of NestJS!
