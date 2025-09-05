import { Controller, Get, Render } from "@nestjs/common";

@Controller()
export class AppController {
  @Get()
  getHome() {
    return `
<!DOCTYPE html>
<html>
<head>
    <title>ChatGPT + Notion AI with NestJS</title>
    <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 900px; margin: 0 auto; padding: 20px; background: #f5f5f5; }
        .container { background: white; padding: 20px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .chat-container { border: 2px solid #e0e0e0; height: 500px; overflow-y: auto; padding: 15px; margin: 20px 0; background: #fafafa; border-radius: 8px; }
        .message { margin: 15px 0; }
        .user { background: #007bff; color: white; padding: 12px 16px; border-radius: 18px 18px 4px 18px; margin-left: 20%; display: inline-block; max-width: 80%; }
        .assistant { background: #e9ecef; color: #333; padding: 12px 16px; border-radius: 18px 18px 18px 4px; margin-right: 20%; display: inline-block; max-width: 80%; }
        .input-container { display: flex; gap: 10px; }
        input[type="text"] { flex: 1; padding: 12px; border: 2px solid #e0e0e0; border-radius: 25px; font-size: 16px; outline: none; }
        input[type="text"]:focus { border-color: #007bff; }
        button { padding: 12px 24px; background: #007bff; color: white; border: none; border-radius: 25px; cursor: pointer; font-size: 16px; }
        button:hover { background: #0056b3; }
        button:disabled { background: #6c757d; cursor: not-allowed; }
        .loading { color: #6c757d; font-style: italic; animation: pulse 1.5s ease-in-out infinite; }
        .header { text-align: center; margin-bottom: 20px; }
        .status { padding: 10px; margin: 10px 0; border-radius: 5px; }
        .status.success { background: #d4edda; border: 1px solid #c3e6cb; color: #155724; }
        .status.error { background: #f8d7da; border: 1px solid #f5c6cb; color: #721c24; }
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.5; } }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🤖 ChatGPT + Notion AI</h1>
            <p>Powered by NestJS - Ask me anything about your Notion workspace!</p>
            <div id="status" class="status" style="display: none;"></div>
        </div>
        
        <div class="chat-container" id="chat"></div>
        
        <div class="input-container">
            <input type="text" id="message" placeholder="Ask about your Notion workspace..." onkeypress="if(event.key==='Enter') sendMessage()">
            <button onclick="sendMessage()" id="sendBtn">Send</button>
        </div>
        
        <div style="margin-top: 20px; padding: 15px; background: #e7f3ff; border-radius: 5px; font-size: 14px;">
            <strong>💡 Try these commands:</strong>
            <ul style="margin: 10px 0; padding-left: 20px;">
                <li>"List my recent pages"</li>
                <li>"Search for pages about 'project'"</li>
                <li>"Show me my databases"</li>
                <li>"Get details of a specific page"</li>
            </ul>
        </div>
    </div>
    
    <script>
        let isLoading = false;
        
        function showStatus(message, type = 'success') {
            const status = document.getElementById('status');
            status.textContent = message;
            status.className = 'status ' + type;
            status.style.display = 'block';
            setTimeout(() => { status.style.display = 'none'; }, 5000);
        }
        
        function addMessage(content, isUser = false) {
            const chat = document.getElementById('chat');
            const messageDiv = document.createElement('div');
            messageDiv.className = 'message';
            
            const messageContent = document.createElement('div');
            messageContent.className = isUser ? 'user' : 'assistant';
            messageContent.innerHTML = content;
            
            messageDiv.appendChild(messageContent);
            chat.appendChild(messageDiv);
            chat.scrollTop = chat.scrollHeight;
        }
        
        async function sendMessage() {
            const input = document.getElementById('message');
            const sendBtn = document.getElementById('sendBtn');
            const message = input.value.trim();
            
            if (!message || isLoading) return;
            
            isLoading = true;
            addMessage(message, true);
            input.value = '';
            sendBtn.disabled = true;
            
            addMessage('🤔 Thinking and checking your Notion workspace...', false);
            
            try {
                const response = await fetch('/chat', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ message })
                });
                
                // Remove loading message
                document.querySelector('.chat-container').lastChild.remove();
                
                if (!response.ok) {
                    throw new Error('HTTP ' + response.status + ': ' + response.statusText);
                }
                
                const result = await response.json();
                
                if (result.error) {
                    addMessage('❌ Error: ' + result.error, false);
                    showStatus('Error: ' + result.error, 'error');
                } else {
                    addMessage(result.response, false);
                    showStatus('Response received successfully!');
                }
            } catch (error) {
                // Remove loading message if it exists
                const lastMessage = document.querySelector('.chat-container').lastChild;
                if (lastMessage && lastMessage.textContent.includes('Thinking')) {
                    lastMessage.remove();
                }
                
                addMessage('❌ Connection Error: ' + error.message, false);
                showStatus('Connection error: ' + error.message, 'error');
            } finally {
                isLoading = false;
                sendBtn.disabled = false;
                input.focus();
            }
        }
        
        // Add welcome message
        document.addEventListener('DOMContentLoaded', () => {
            addMessage('Hello! I\\'m your AI assistant with access to your Notion workspace. Ask me anything about your pages, databases, or content!', false);
            document.getElementById('message').focus();
        });
        
        // Check server status
        fetch('/chat/health')
            .then(response => response.json())
            .then(data => {
                if (data.status === 'ok') {
                    showStatus('✅ Connected to Notion API');
                } else {
                    showStatus('⚠️ Notion API connection issues', 'error');
                }
            })
            .catch(() => {
                showStatus('❌ Unable to connect to server', 'error');
            });
    </script>
</body>
</html>
    `;
  }
}
