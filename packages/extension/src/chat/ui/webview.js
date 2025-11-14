(function() {
  const vscode = acquireVsCodeApi();
  const messagesDiv = document.getElementById('messages');
  const input = document.getElementById('input');
  const modelSelector = document.getElementById('model-selector');
  const stopBtn = document.getElementById('stop-btn');
  const clearBtn = document.getElementById('clear-btn');
  
  let isStreaming = false;
  let currentAssistantMessage = null;
  let messages = [];
  let debounceTimer;
  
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

  // State'i geri yükle
  const previousState = vscode.getState();
  if (previousState?.messages) {
    messages = previousState.messages;
    messages.forEach(msg => addMessage(msg.role, msg.text, false));
  }

  // Event Listeners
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
  
  document.getElementById('settings-btn').addEventListener('click', () => {
    vscode.postMessage({ type: 'openSettings' });
  });
  
  // Event delegation for suggestions
  const suggestions = document.getElementById('suggestions');
  const contextSuggestions = document.getElementById('context-suggestions');
  
  suggestions.addEventListener('click', (e) => {
    const item = e.target.closest('.suggestion-item');
    if (item) {
      input.value = item.dataset.cmd + ' ';
      suggestions.style.display = 'none';
      input.focus();
    }
  });
  
  contextSuggestions.addEventListener('click', (e) => {
    const item = e.target.closest('.suggestion-item');
    if (item) {
      input.value = input.value.slice(0, -1) + item.dataset.cmd + ' ';
      contextSuggestions.style.display = 'none';
      input.focus();
    }
  });
  
  input.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(handleInput, 150);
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
      suggestions.style.display = 'none';
      contextSuggestions.style.display = 'none';
    }
  });

  window.addEventListener('message', (event) => {
    const { type, ...data } = event.data;
    
    switch(type) {
      case 'loading':
        currentAssistantMessage = addMessage('assistant', '🔄 Düşünüyorum...');
        break;
        
      case 'stream':
        if (currentAssistantMessage) {
          updateMessage(currentAssistantMessage, data.text);
        } else {
          currentAssistantMessage = addMessage('assistant', data.text);
        }
        break;
        
      case 'complete':
        isStreaming = false;
        stopBtn.style.display = 'none';
        if (currentAssistantMessage) {
          updateMessage(currentAssistantMessage, data.text);
        }
        currentAssistantMessage = null;
        break;
        
      case 'error':
        isStreaming = false;
        stopBtn.style.display = 'none';
        addMessage('error', '❌ Hata: ' + data.text);
        currentAssistantMessage = null;
        break;
        
      case 'clearChat':
        messagesDiv.innerHTML = '';
        messages = [];
        vscode.setState({ messages });
        vscode.postMessage({ type: 'getWelcomeMessage' });
        break;
        
      case 'welcomeMessage':
        addMessage('assistant', data.text);
        break;
        
      case 'toolApprovalRequest':
        handleToolApproval(data);
        break;
        
      case 'setPrompt':
        input.value = data.text;
        input.style.height = 'auto';
        input.style.height = Math.min(input.scrollHeight, 150) + 'px';
        input.focus();
        if (data.submit) {
          const text = input.value.trim();
          if (text && !isStreaming) {
            vscode.postMessage({ type: 'prompt', text });
            input.value = '';
            input.style.height = '60px';
          }
        }
        break;
        
      case 'modelsUpdate':
        updateModels(data.models, data.currentModel);
        break;
    }
  });

  function handleInput() {
    const text = input.value;
    
    if (text.startsWith('/') && text.indexOf(' ') === -1) {
      const filtered = agentCommands.filter(c => c.cmd.startsWith(text.toLowerCase()));
      if (filtered.length > 0) {
        suggestions.innerHTML = filtered.map(c => 
          `<div class="suggestion-item" data-cmd="${escapeHtml(c.cmd)}"><span class="suggestion-cmd">${escapeHtml(c.cmd)}</span><span class="suggestion-desc">${escapeHtml(c.desc)}</span></div>`
        ).join('');
        suggestions.style.display = 'block';
      } else {
        suggestions.style.display = 'none';
      }
    } else if (text.includes('@') && text.lastIndexOf('@') === text.length - 1) {
      contextSuggestions.innerHTML = contextCommands.map(c => 
        `<div class="suggestion-item" data-cmd="${escapeHtml(c.cmd)}"><span class="suggestion-cmd">${escapeHtml(c.cmd)}</span><span class="suggestion-desc">${escapeHtml(c.desc)}</span></div>`
      ).join('');
      contextSuggestions.style.display = 'block';
    } else {
      suggestions.style.display = 'none';
      contextSuggestions.style.display = 'none';
    }
  }

  function handleToolApproval(data) {
    const approvalMsg = document.createElement('div');
    approvalMsg.className = 'message tool-approval';
    
    const content = document.createElement('div');
    content.className = 'message-content';
    
    const header = document.createElement('div');
    header.style.cssText = 'display: flex; align-items: center; gap: 8px; margin-bottom: 8px;';
    header.innerHTML = '<span style="font-size: 20px;">🔧</span><strong>Araç Kullanım İsteği</strong>';
    
    const desc = document.createElement('div');
    desc.style.marginBottom = '12px';
    desc.textContent = data.description;
    
    const btnContainer = document.createElement('div');
    btnContainer.style.cssText = 'display: flex; gap: 8px;';
    
    const approveBtn = document.createElement('button');
    approveBtn.className = 'approval-btn approve';
    approveBtn.textContent = '✅ Onayla';
    approveBtn.style.cssText = 'background: #28a745; color: white; border: none; padding: 6px 16px; border-radius: 4px; cursor: pointer;';
    approveBtn.onclick = () => {
      vscode.postMessage({ type: 'toolApproval', toolId: data.toolId, approved: true });
      approvalMsg.remove();
    };
    
    const rejectBtn = document.createElement('button');
    rejectBtn.className = 'approval-btn reject';
    rejectBtn.textContent = '❌ Reddet';
    rejectBtn.style.cssText = 'background: #dc3545; color: white; border: none; padding: 6px 16px; border-radius: 4px; cursor: pointer;';
    rejectBtn.onclick = () => {
      vscode.postMessage({ type: 'toolApproval', toolId: data.toolId, approved: false });
      approvalMsg.remove();
    };
    
    btnContainer.appendChild(approveBtn);
    btnContainer.appendChild(rejectBtn);
    content.appendChild(header);
    content.appendChild(desc);
    content.appendChild(btnContainer);
    approvalMsg.appendChild(content);
    messagesDiv.appendChild(approvalMsg);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
  }

  function updateModels(models, currentModel) {
    modelSelector.innerHTML = '';
    if (models?.length > 0) {
      models.forEach(model => {
        const option = document.createElement('option');
        option.value = model;
        option.textContent = model;
        if (model === currentModel) {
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

  function addMessage(role, text, saveState = true) {
    const msg = document.createElement('div');
    msg.className = 'message ' + role;
    
    const content = document.createElement('div');
    content.className = 'message-content';
    content.innerHTML = formatText(text);
    
    msg.appendChild(content);
    messagesDiv.appendChild(msg);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
    
    if (saveState) {
      messages.push({ role, text });
      vscode.setState({ messages });
    }
    
    return msg;
  }
  
  function updateMessage(messageElement, text) {
    const content = messageElement.querySelector('.message-content');
    if (content) {
      content.innerHTML = formatText(text);
    }
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
    
    if (messages.length > 0) {
      messages[messages.length - 1].text = text;
      vscode.setState({ messages });
    }
  }
  
  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
  
  function formatText(text) {
    return escapeHtml(text)
      .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.*?)\*/g, '<em>$1</em>')
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\n/g, '<br>');
  }

  vscode.postMessage({ type: 'getModels' });
  vscode.postMessage({ type: 'getWelcomeMessage' });
})();
