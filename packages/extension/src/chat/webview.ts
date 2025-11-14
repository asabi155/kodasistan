import MarkdownIt from 'markdown-it';

declare const acquireVsCodeApi: () => {
  postMessage: (message: any) => void;
  getState: () => any;
  setState: (newState: any) => void;
};

const vscode = acquireVsCodeApi();

const md = new MarkdownIt({
  html: true,
  linkify: true,
  typographer: true
});

// Elements
const messagesDiv = document.getElementById('messages') as HTMLDivElement;
const input = document.getElementById('input') as HTMLTextAreaElement;
const sendBtn = document.getElementById('send') as HTMLButtonElement;
const newChatBtn = document.getElementById('newChat') as HTMLButtonElement;
const settingsBtn = document.getElementById('settingsBtn') as HTMLButtonElement;
const settingsPanel = document.getElementById('settingsPanel') as HTMLDivElement;
const closeSettings = document.getElementById('closeSettings') as HTMLButtonElement;
const charCount = document.getElementById('charCount') as HTMLSpanElement;
const providerSelect = document.getElementById('providerSelect') as HTMLSelectElement;
const ollamaUrlInput = document.getElementById('ollamaUrl') as HTMLInputElement;
const geminiKeyInput = document.getElementById('geminiKey') as HTMLInputElement;
const saveSettingsBtn = document.getElementById('saveSettings') as HTMLButtonElement;
const clearAllBtn = document.getElementById('clearAllBtn') as HTMLButtonElement;
const toast = document.getElementById('toast') as HTMLDivElement;

// State
let isLoading = false;
let currentAssistantMessageDiv: HTMLDivElement | null = null;

// Send message
function sendMessage() {
  const text = input.value.trim();
  if (!text || isLoading) return;

  addMessage('user', text);
  input.value = '';
  updateCharCount();
  
  isLoading = true;
  sendBtn.disabled = true;
  sendBtn.innerHTML = '<span class="loading"></span> Gönderiliyor...';

  addMessage('assistant', '...'); 
  
  vscode.postMessage({
    type: 'prompt',
    text: text
  });
}

// Add message to UI
function addMessage(role: 'user' | 'assistant', content: string) {
  const messageDiv = document.createElement('div');
  if (role === 'assistant' && (content.startsWith('❌ Hata:') || content.startsWith('Hata:'))) {
    messageDiv.className = 'message assistant message-error';
  } else {
    messageDiv.className = `message ${role}`;
  }
  messageDiv.style.position = 'relative';

  const delBtn = document.createElement('button');
  delBtn.className = 'delete-btn';
  delBtn.title = 'Bu mesajı sil';
  delBtn.innerHTML = '🗑️';
  delBtn.onclick = () => messageDiv.remove();
  messageDiv.appendChild(delBtn);

  const label = document.createElement('div');
  label.className = 'message-label';
  label.textContent = role === 'user' ? 'Sen' : 'KodAsistan';

  const contentDiv = document.createElement('div');
  contentDiv.className = 'message-content';
  contentDiv.innerHTML = md.render(content);

  const ts = document.createElement('div');
  ts.className = 'message-timestamp';
  ts.style.fontSize = '10px';
  ts.style.opacity = '0.6';
  ts.style.textAlign = role === 'user' ? 'right' : 'left';
  const now = new Date();
  ts.textContent = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
  
  messageDiv.appendChild(label);
  messageDiv.appendChild(contentDiv);
  messageDiv.appendChild(ts);
  messagesDiv.appendChild(messageDiv);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;

  if (role === 'assistant') {
    currentAssistantMessageDiv = contentDiv;
  }
}

function updateStreamingMessage(content: string) {
    if (currentAssistantMessageDiv) {
        currentAssistantMessageDiv.innerHTML = md.render(content);
        messagesDiv.scrollTop = messagesDiv.scrollHeight;
    }
}

function showToolApprovalRequest(toolId: string, _toolName: string, _params: any, description: string) {
  const messageDiv = document.createElement('div');
  messageDiv.className = 'message assistant';
  
  const content = `
    <p><strong>Araç Kullanım İsteği</strong></p>
    <p>Şu aracı kullanmak için onayınıza ihtiyacım var:</p>
    <pre><code>${description}</code></pre>
    <div class="confirmation-buttons" id="tool-buttons-${toolId}">
      <button class="approve-btn">✅ Onayla</button>
      <button class="deny-btn">❌ Reddet</button>
    </div>
  `;
  
  const contentDiv = document.createElement('div');
  contentDiv.className = 'message-content';
  contentDiv.innerHTML = content;
  
  messageDiv.appendChild(contentDiv);
  messagesDiv.appendChild(messageDiv);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;

  const approveBtn = messageDiv.querySelector('.approve-btn');
  const denyBtn = messageDiv.querySelector('.deny-btn');

  approveBtn?.addEventListener('click', () => {
    vscode.postMessage({ type: 'toolApproval', toolId, approved: true });
    messageDiv.querySelector('.confirmation-buttons')?.remove();
  });

  denyBtn?.addEventListener('click', () => {
    vscode.postMessage({ type: 'toolApproval', toolId, approved: false });
    messageDiv.querySelector('.confirmation-buttons')?.remove();
  });
}

function updateCharCount() {
  charCount.textContent = `${input.value.length} karakter`;
}

function showToast(msg: string) {
  toast.textContent = msg;
  toast.classList.add('show');
  setTimeout(() => { toast.classList.remove('show'); }, 2500);
}

sendBtn.addEventListener('click', sendMessage);

input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

input.addEventListener('input', updateCharCount);

newChatBtn.addEventListener('click', () => {
  if (confirm('Yeni chat başlatılsın mı? Mevcut konuşma silinecek.')) {
    messagesDiv.innerHTML = '';
    vscode.postMessage({ type: 'newChat' });
  }
});

settingsBtn.addEventListener('click', () => {
  settingsPanel.classList.add('open');
});

closeSettings.addEventListener('click', () => {
  settingsPanel.classList.remove('open');
});

saveSettingsBtn.addEventListener('click', () => {
  vscode.postMessage({
    type: 'saveSettings',
    settings: {
      provider: providerSelect.value,
      ollamaUrl: ollamaUrlInput.value,
      geminiKey: geminiKeyInput.value
    }
  });
  settingsPanel.classList.remove('open');
  showToast('✅ Ayarlar kaydedildi!');
});

clearAllBtn.addEventListener('click', () => {
  if (confirm('Tüm mesajlar silinsin mi?')) {
    messagesDiv.innerHTML = '';
    showToast('✅ Tüm mesajlar silindi!');
    vscode.postMessage({ type: 'clearAllMessages' });
  }
});

window.addEventListener('message', event => {
  const message = event.data;
  
  switch (message.type) {
    case 'stream':
      updateStreamingMessage(message.text);
      break;

    case 'complete':
      isLoading = false;
      sendBtn.disabled = false;
      sendBtn.textContent = 'Gönder';
      currentAssistantMessageDiv = null;
      break;
      
    case 'error':
      updateStreamingMessage('❌ Hata: ' + message.text);
      isLoading = false;
      sendBtn.disabled = false;
      sendBtn.textContent = 'Gönder';
      currentAssistantMessageDiv = null;
      break;
      
    case 'settings':
      providerSelect.value = message.settings.provider || 'ollama';
      ollamaUrlInput.value = message.settings.ollamaUrl || 'http://localhost:11434';
      geminiKeyInput.value = message.settings.geminiKey || '';
      break;

    case 'toolApprovalRequest':
      showToolApprovalRequest(message.toolId, message.toolName, message.params, message.description);
      break;
  }
});

vscode.postMessage({ type: 'getSettings' });
