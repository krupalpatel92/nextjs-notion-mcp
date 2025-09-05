#!/bin/bash

# Setup script for ChatGPT + Notion MCP NestJS Application

echo "🚀 Setting up ChatGPT + Notion MCP NestJS Application"
echo "================================================"

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js v18 or higher."
    exit 1
fi

echo "✅ Node.js version: $(node --version)"

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm."
    exit 1
fi

echo "✅ npm version: $(npm --version)"

# Install dependencies
echo ""
echo "📦 Installing dependencies..."
npm install

# Check if installation was successful
if [ $? -eq 0 ]; then
    echo "✅ Dependencies installed successfully"
else
    echo "❌ Failed to install dependencies"
    exit 1
fi

# Copy environment file if it doesn't exist
if [ ! -f .env ]; then
    echo ""
    echo "📝 Creating environment file..."
    cp .env.example .env
    echo "✅ Environment file created (.env)"
    echo "⚠️  Please edit .env with your actual API keys and tokens"
else
    echo "✅ Environment file already exists"
fi

# Check if MCP server dependencies are available
echo ""
echo "🔍 Checking MCP server..."
cd ..
if [ -f "package.json" ]; then
    echo "✅ Notion MCP Server found"
    if [ ! -d "node_modules" ]; then
        echo "📦 Installing MCP server dependencies..."
        yarn install
    fi
    if [ ! -d "build" ]; then
        echo "🔨 Building MCP server..."
        yarn build
    fi
else
    echo "⚠️  Notion MCP Server not found. Make sure you're in the right directory."
fi

cd nestjs-chatgpt-notion

echo ""
echo "🎉 Setup completed!"
echo ""
echo "📋 Next steps:"
echo "1. Edit .env file with your API keys:"
echo "   - OPENAI_API_KEY=your_openai_key"
echo "   - NOTION_TOKEN=your_notion_token"
echo "   - MCP_AUTH_TOKEN=your_mcp_auth_token"
echo ""
echo "2. Start the Notion MCP Server:"
echo "   cd .."
echo "   NOTION_TOKEN='your_token' npx @notionhq/notion-mcp-server --transport http --port 3000"
echo ""
echo "3. Start the NestJS application:"
echo "   cd nestjs-chatgpt-notion"
echo "   npm run start:dev"
echo ""
echo "4. Open your browser to: http://localhost:8080"
echo ""
echo "Happy coding! 🚀"
