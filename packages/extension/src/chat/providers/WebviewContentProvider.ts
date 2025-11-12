import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

export class WebviewContentProvider {
  constructor(private readonly context: vscode.ExtensionContext) {}

  public getHtmlContent(webview: vscode.Webview): string {
    const cssContent = this.readCssFile();
    const cspSource = webview.cspSource;

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${cspSource} 'unsafe-inline'; script-src ${cspSource} 'unsafe-inline';">
  <style>${cssContent}</style>
</head>
<body>
  <div id="header">
    <div style="display: flex; align-items: center; gap: 8px;"><span>🤖</span><span>KodAsistan</span></div>
    <div style="display: flex; align-items: center; gap: 8px;">
      <button id="stop-btn" class="header-btn" style="display: none;" title="Durdur">⏹️</button>
      <button id="clear-btn" class="header-btn" title="Yeni Chat">🗑️</button>
      <select id="model-selector" title="Model Seç"></select>
      <button class="settings-btn" onclick="toggleSettings()" title="Ayarlar">⚙️</button>
    </div>
  </div>
  <div id="messages"></div>
  <div id="context-bar">
    <span class="context-bar-label">Context:</span>
    <span class="context-pill-empty" id="context-empty">Yok</span>
  </div>
  <div id="input-container">
    <div id="suggestions" class="suggestions-dropdown" style="display: none;"></div>
    <div id="context-suggestions" class="suggestions-dropdown" style="display: none;"></div>
    <textarea id="input" placeholder="Mesajınızı yazın veya / ile komut kullanın... (Enter: Gönder, Shift+Enter: Yeni satır)"></textarea>
  </div>
  <script>
    const vscode = acquireVsCodeApi();
    const messagesDiv = document.getElementById('messages');
    const contextBar = document.getElementById('context-bar');
    const contextEmpty = document.getElementById('context-empty');
    const input = document.getElementById('input');
    const modelSelector = document.getElementById('model-selector');
    const stopBtn = document.getElementById('stop-btn');
    const clearBtn = document.getElementById('clear-btn');
    let contexts = [];
    let isStreaming = false;
    let selectedSuggestion = -1;
    let currentAssistantMessage = null;
    let userMessageCount = 0;
    
    const agentCommands = [
      { cmd: '/dev', desc: 'Kod geliştirme' },
      { cmd: '/test', desc: 'Test yazma' },
      { cmd: '/review', desc: 'Kod inceleme' },
      { cmd: '/doc', desc: 'Dokümantasyon' },
      { cmd: '/fix', desc: 'Hata düzeltme' }
    ];
    
    const contextCommands = [
      { cmd: '@file', desc: 'Dosya ekle' },
      { cmd: '@folder', desc: 'Klasör ekle' },
      { cmd: '@selection', desc: 'Seçili kod' },
      { cmd: '@symbol', desc: 'Sembol ara' },
      { cmd: '@workspace', desc: 'Workspace ara' }
    ];

    vscode.postMessage({ type: 'getModels' });

    modelSelector.addEventListener('change', (e) => {
      vscode.postMessage({ type: 'changeModel', model: e.target.value });
    });

    stopBtn.addEventListener('click', () => {
      vscode.postMessage({ type: 'stop' });
      stopBtn.style.display = 'none';
      isStreaming = false;
    });
    
    clearBtn.addEventListener('click', () => {
      vscode.postMessage({ type: 'clearChat' });
    });
    
    input.addEventListener('input', () => {
      const text = input.value;
      const suggestions = document.getElementById('suggestions');
      const contextSuggestions = document.getElementById('context-suggestions');
      
      if (text.startsWith('/') && text.indexOf(' ') === -1) {
        const filtered = agentCommands.filter(c => c.cmd.startsWith(text.toLowerCase()));
        if (filtered.length > 0) {
          suggestions.innerHTML = filtered.map((c, i) => 
            \`<div class="suggestion-item" data-cmd="\${c.cmd}"><span class="suggestion-cmd">\${c.cmd}</span><span class="suggestion-desc">\${c.desc}</span></div>\`
          ).join('');
          suggestions.style.display = 'block';
          suggestions.querySelectorAll('.suggestion-item').forEach(item => {
            item.onclick = () => { input.value = item.dataset.cmd + ' '; suggestions.style.display = 'none'; input.focus(); };
          });
        } else {
          suggestions.style.display = 'none';
        }
      } else if (text.includes('@') && text.lastIndexOf('@') === text.length - 1) {
        contextSuggestions.innerHTML = contextCommands.map((c, i) => 
          \`<div class="suggestion-item" data-cmd="\${c.cmd}"><span class="suggestion-cmd">\${c.cmd}</span><span class="suggestion-desc">\${c.desc}</span></div>\`
        ).join('');
        contextSuggestions.style.display = 'block';
        contextSuggestions.querySelectorAll('.suggestion-item').forEach(item => {
          item.onclick = () => { input.value = input.value.slice(0, -1) + item.dataset.cmd + ' '; contextSuggestions.style.display = 'none'; input.focus(); };
        });
      } else {
        suggestions.style.display = 'none';
        contextSuggestions.style.display = 'none';
      }
    });
    
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        const text = input.value.trim();
        if (text && !isStreaming) {
          addMessage('user', text);
          
          isStreaming = true;
          stopBtn.style.display = 'block';
          vscode.postMessage({ type: 'prompt', text });
          input.value = '';
          input.style.height = '60px';
        }
      }
      if (e.key === 'Escape') {
        document.getElementById('suggestions').style.display = 'none';
        document.getElementById('context-suggestions').style.display = 'none';
      }
    });

    window.addEventListener('message', (event) => {
      const msg = event.data;
      
      if (msg.type === 'loading') {
        currentAssistantMessage = addMessage('assistant', '🔄 Düşünüyorum...');
      }
      
      if (msg.type === 'stream') {
        if (currentAssistantMessage) {
          updateMessage(currentAssistantMessage, msg.text);
        } else {
          currentAssistantMessage = addMessage('assistant', msg.text);
        }
      }
      
      if (msg.type === 'complete') {
        isStreaming = false;
        stopBtn.style.display = 'none';
        if (currentAssistantMessage) {
          updateMessage(currentAssistantMessage, msg.text);
        }
        currentAssistantMessage = null;
      }
      
      if (msg.type === 'error') {
        isStreaming = false;
        stopBtn.style.display = 'none';
        addMessage('error', '❌ Hata: ' + msg.text);
        currentAssistantMessage = null;
      }
      
      if (msg.type === 'clearChat') {
        messagesDiv.innerHTML = '';
        addMessage('assistant', 'Merhaba! 👋 Ben KodAsistan.');
        userMessageCount = 0;
      }
      
      if (msg.type === 'setPrompt') {
        input.value = msg.text;
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 150) + 'px';
        input.focus();
        if (msg.submit) {
          const text = input.value.trim();
          if (text && !isStreaming) {
            vscode.postMessage({ type: 'prompt', text });
            input.value = '';
            input.style.height = '60px';
          }
        }
      }
      
      if (msg.type === 'modelsUpdate') {
        modelSelector.innerHTML = '';
        if (msg.models && msg.models.length > 0) {
          msg.models.forEach(model => {
            const option = document.createElement('option');
            option.value = model;
            option.textContent = model;
            if (model === msg.currentModel) {
              option.selected = true;
            }
            modelSelector.appendChild(option);
          });
        } else {
          const option = document.createElement('option');
          option.value = '';
          option.textContent = 'Model bulunamadı';
          modelSelector.appendChild(option);
        }
      }
    });

    function addMessage(role, text) {
      const msg = document.createElement('div');
      msg.className = 'message ' + role;
      
      const content = document.createElement('div');
      content.className = 'message-content';
      content.innerHTML = formatText(text);
      
      msg.appendChild(content);
      messagesDiv.appendChild(msg);
      messagesDiv.scrollTop = messagesDiv.scrollHeight;
      return msg;
    }
    
    function updateMessage(messageElement, text) {
      const content = messageElement.querySelector('.message-content');
      if (content) {
        content.innerHTML = formatText(text);
      }
      messagesDiv.scrollTop = messagesDiv.scrollHeight;
    }
    
    function formatText(text) {
      return text
        .replace(/\\*\\*(.*?)\\*\\*/g, '<strong>$1</strong>')
        .replace(/\\*(.*?)\\*/g, '<em>$1</em>')
        .replace(/\`([^\`]+)\`/g, '<code>$1</code>')
        .replace(/\\n/g, '<br>');
    }

    addMessage('assistant', 'Merhaba! 👋 Ben KodAsistan.');
  </script>
</body>
</html>`;
  }

  private readCssFile(): string {
    try {
      const cssPath = path.join(this.context.extensionPath, 'packages', 'extension', 'src', 'chat', 'ui', 'styles.css');
      return fs.readFileSync(cssPath, 'utf8');
    } catch (error) {
      console.error("CSS dosyası okunamadı:", error);
      return 'body { background-color: #222; color: #fff; }';
    }
  }
}