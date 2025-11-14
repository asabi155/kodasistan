import { window, env, workspace, languages, commands, DiagnosticSeverity, WebviewView } from 'vscode';
import { WebviewMessage, ExtensionMessage } from '../types';
import { AgentManager } from '@agents/manager';
import { LLMManager } from '@core/llm/manager';
import { ContextManager } from './ContextManager';

// Mesajları işlemek için gerekli olan bağımlılıkları tanımla
interface MessageHandlerDependencies {
  contextManager: ContextManager;
  agentManager: AgentManager;
  llm: LLMManager;
  view?: WebviewView;
  sendMessage: (_message: ExtensionMessage) => void;
}

export class WebviewMessageHandler {
  private deps: MessageHandlerDependencies;
  private lastPrompt: string = '';
  private abortController?: AbortController;
  private conversationHistory: Array<{ role: 'user' | 'assistant', content: string }> = [];
  private readonly MAX_HISTORY_LENGTH = 20;

  constructor(dependencies: MessageHandlerDependencies) {
    this.deps = dependencies;
  }

  public async handleMessage(message: WebviewMessage) {
    switch (message.type) {
      case 'prompt':
        this.lastPrompt = message.text;
        await this.handlePrompt(message.text);
        break;
      case 'retry':
      case 'regenerate':
        if (this.lastPrompt) {
          await this.handlePrompt(this.lastPrompt);
        }
        break;
      case 'stop':
        if (this.abortController) {
          this.abortController.abort();
          this.abortController = undefined;
          this.deps.sendMessage({ type: 'info', text: '⏹️ Durduruldu' });
        }
        break;
      case 'clearChat':
        this.conversationHistory = [];
        this.deps.sendMessage({ type: 'clearChat' });
        break;
      case 'copyMessage':
        await env.clipboard.writeText(message.text);
        window.showInformationMessage('✅ Mesaj kopyalandı');
        break;
      case 'removeContext':
        this.deps.contextManager.removeContext(message.index);
        this.deps.sendMessage({ type: 'contextUpdate', items: this.deps.contextManager.getContext() });
        break;
      case 'previewContext': {
        const items = this.deps.contextManager.getContext();
        if (items[message.index]) {
          this.deps.sendMessage({ type: 'contextPreview', item: items[message.index] });
        }
        break;
      }
      case 'copyCode':
        await env.clipboard.writeText(message.code);
        window.showInformationMessage('✅ Kod kopyalandı');
        break;
      case 'insertCode': {
        const editor = window.activeTextEditor;
        if (editor) {
          await editor.edit(editBuilder => {
            editBuilder.insert(editor.selection.active, message.code);
          });
          window.showInformationMessage('✅ Kod eklendi');
        }
        break;
      }
      case 'clearContext':
        this.deps.contextManager.clearContext();
        this.deps.sendMessage({ type: 'contextUpdate', items: this.deps.contextManager.getContext() });
        break;
      case 'getModels':
        await this.handleGetModels();
        break;
      case 'changeModel':
        await this.handleChangeModel(message.model);
        break;
      case 'openSettings':
        commands.executeCommand('workbench.action.openSettings', 'kodasistan');
        break;
      case 'getWelcomeMessage':
        await this.handleWelcomeMessage();
        break;
      default:
        console.warn('Bilinmeyen mesaj türü:', message.type);
    }
  }

  private async handlePrompt(text: string) {
    try {
      this.abortController = new AbortController();
      this.deps.sendMessage({ type: 'loading' });

      const processedText = await this.processContextCommands(text);
      await this.autoSearchFiles(processedText);

      this.conversationHistory.push({ role: 'user', content: processedText });
      if (this.conversationHistory.length > this.MAX_HISTORY_LENGTH) {
        this.conversationHistory = this.conversationHistory.slice(-this.MAX_HISTORY_LENGTH);
      }

      const fullContext = await this.buildFullContext(processedText);
      let fullResponse = '';

      for await (const chunk of this.deps.agentManager.executeCommandStream(processedText, fullContext)) {
        fullResponse += chunk;
        this.deps.sendMessage({ type: 'stream', text: fullResponse });
      }

      this.conversationHistory.push({ role: 'assistant', content: fullResponse });
      this.deps.sendMessage({ type: 'complete', text: fullResponse });
    } catch (error: unknown) {
      if ((error as Error).name === 'AbortError') {
        return;
      }
      this.deps.sendMessage({ type: 'error', text: (error as Error).message, canRetry: true });
    } finally {
      this.abortController = undefined;
    }
  }

  private getHistoryContext(): string {
    return this.conversationHistory.slice(0, -1)
      .map(msg => `${msg.role === 'user' ? 'Kullanıcı' : 'Asistan'}: ${msg.content}`)
      .join('\n\n');
  }

  private getEditorContext(): string {
    const editor = window.activeTextEditor;
    if (!editor) return '';

    let context = `Aktif Dosya: ${workspace.asRelativePath(editor.document.uri)}\n`;
    context += `\`\`\`\n${editor.document.getText()}\n\`\`\`\n\n`;

    const diagnostics = languages.getDiagnostics(editor.document.uri);
    if (diagnostics.length > 0) {
      context += 'Tespit Edilen Sorunlar:\n';
      diagnostics.forEach(d => {
        context += `- ${d.severity === DiagnosticSeverity.Error ? 'Hata' : 'Uyarı'} (Satır ${d.range.start.line + 1}): ${d.message}\n`;
      });
    }
    return context;
  }

  private async buildFullContext(processedText: string): Promise<string> {
    const historyContext = this.getHistoryContext();
    const parts: string[] = [];

    if (historyContext) parts.push(historyContext);

    if (processedText.trim().startsWith('/')) {
      const contextString = this.deps.contextManager.getContextPromptString();
      if (contextString) parts.push(contextString);
    } else {
      const editorContext = this.getEditorContext();
      if (editorContext) parts.push(editorContext);
    }

    return parts.join('\n\n');
  }

  private async processContextCommands(text: string): Promise<string> {
    let processedText = text;
    
    // @selection komutu
    if (text.includes('@selection')) {
      await this.deps.contextManager.addSelectionContext();
      this.deps.sendMessage({ type: 'contextUpdate', items: this.deps.contextManager.getContext() });
      processedText = processedText.replace(/@selection/g, '').trim();
    }
    
    // @file komutu
    if (text.includes('@file')) {
      const files = await window.showOpenDialog({
        canSelectMany: false,
        openLabel: 'Select File',
        filters: {
          'Code Files': ['ts', 'js', 'tsx', 'jsx', 'py', 'java', 'go', 'rs', 'cpp', 'c', 'h']
        }
      });
      if (files && files[0]) {
        await this.deps.contextManager.addFileContext(files[0]);
        this.deps.sendMessage({ type: 'contextUpdate', items: this.deps.contextManager.getContext() });
      }
      processedText = processedText.replace(/@file/g, '').trim();
    }
    
    // @folder komutu
    if (text.includes('@folder')) {
      const folders = await window.showOpenDialog({
        canSelectMany: false,
        canSelectFolders: true,
        canSelectFiles: false,
        openLabel: 'Select Folder'
      });
      if (folders && folders[0]) {
        await this.deps.contextManager.addFolderContext(folders[0]);
        this.deps.sendMessage({ type: 'contextUpdate', items: this.deps.contextManager.getContext() });
      }
      processedText = processedText.replace(/@folder/g, '').trim();
    }
    
    // @symbol komutu
    const symbolMatch = text.match(/@symbol\s+([\w.-]+)/);
    if (symbolMatch) {
      await this.deps.contextManager.addSymbolContext(symbolMatch[1]);
      this.deps.sendMessage({ type: 'contextUpdate', items: this.deps.contextManager.getContext() });
      processedText = processedText.replace(/@symbol\s+[\w.-]+/g, '').trim();
    }
    
    // @workspace komutu
    const workspaceMatch = text.match(/@workspace\s+([\w.-]+)/);
    if (workspaceMatch) {
      await this.deps.contextManager.addWorkspaceContext(workspaceMatch[1]);
      this.deps.sendMessage({ type: 'contextUpdate', items: this.deps.contextManager.getContext() });
      processedText = processedText.replace(/@workspace\s+[\w.-]+/g, '').trim();
    }
    
    return processedText;
  }
  
  private async autoSearchFiles(text: string) {
    const lowerText = text.toLowerCase();
    const searchPatterns: Array<{ keywords: string[], pattern: string }> = [
      { keywords: ['readme'], pattern: '**/README.{md,txt}' },
      { keywords: ['package.json'], pattern: '**/package.json' },
      { keywords: ['tsconfig'], pattern: '**/tsconfig.json' }
    ];

    for (const { keywords, pattern } of searchPatterns) {
      if (keywords.some(kw => lowerText.includes(kw))) {
        const files = await workspace.findFiles(pattern, '**/node_modules/**', 1);
        if (files[0]) {
          await this.deps.contextManager.addFileContext(files[0]);
          this.deps.sendMessage({ type: 'contextUpdate', items: this.deps.contextManager.getContext() });
          break;
        }
      }
    }
  }

  private async handleGetModels(): Promise<void> {
    try {
      const config = workspace.getConfiguration('kodasistan');
      const provider = config.get('provider', 'ollama');
      
      if (provider === 'ollama') {
        const models = await this.deps.llm.listModels();
        const currentModel = config.get('ollamaModel', 'codellama');
        this.deps.sendMessage({ type: 'modelsUpdate', models, currentModel });
      } else {
        const geminiModel = config.get('geminiModel', 'gemini-2.5-flash');
        this.deps.sendMessage({ type: 'modelsUpdate', models: [geminiModel], currentModel: geminiModel });
      }
    } catch (error: unknown) {
      console.error('Model listesi alınamadı:', (error as Error).message);
      this.deps.sendMessage({ type: 'modelsUpdate', models: [], currentModel: '' });
    }
  }

  private async handleChangeModel(model: string): Promise<void> {
    try {
      const config = workspace.getConfiguration('kodasistan');
      const provider = config.get('provider', 'ollama');
      const configKey = provider === 'ollama' ? 'ollamaModel' : 'geminiModel';
      await config.update(configKey, model, true);
      window.showInformationMessage(`✅ Model değiştirildi: ${model}`);
    } catch (error: unknown) {
      window.showErrorMessage(`❌ Model değiştirilemedi: ${(error as Error).message}`);
    }
  }

  private async handleWelcomeMessage(): Promise<void> {
    const config = workspace.getConfiguration('kodasistan');
    const provider = config.get('provider', 'ollama');
    let welcomeMsg = '👋 **Merhaba! Ben KodAsistan.**\n\n';
    
    if (provider === 'ollama') {
      try {
        const models = await this.deps.llm.listModels();
        const currentModel = config.get('ollamaModel', 'codellama');
        
        if (models.length > 0) {
          welcomeMsg += `✅ **Aktif Model:** ${currentModel}\n`;
          welcomeMsg += `📦 **Mevcut Modeller:** ${models.length} adet\n\n`;
        } else {
          welcomeMsg += `⚠️ **Uyarı:** Ollama model bulunamadı.\n`;
          welcomeMsg += `💡 **Çözüm:** \`ollama pull codellama\` komutunu çalıştırın.\n\n`;
        }
      } catch (error) {
        welcomeMsg += `❌ **Hata:** Ollama bağlantısı kurulamadı.\n`;
        welcomeMsg += `💡 **Çözüm:** Ollama'ı başlatın veya ayarları kontrol edin.\n\n`;
      }
    } else {
      const apiKey = config.get('geminiApiKey', '');
      if (apiKey) {
        welcomeMsg += `✅ **Provider:** Gemini\n\n`;
      } else {
        welcomeMsg += `⚠️ **Uyarı:** Gemini API key ayarlanmamış.\n\n`;
      }
    }
    
    welcomeMsg += '🚀 **Hızlı Başlangıç:**\n';
    welcomeMsg += '- `/dev` - Kod geliştirme\n';
    welcomeMsg += '- `/test` - Test yazma\n';
    welcomeMsg += '- `/review` - Kod inceleme\n';
    welcomeMsg += '- `@file` - Dosya ekle\n';
    welcomeMsg += '- `@selection` - Seçili kodu ekle\n\n';
    welcomeMsg += '💬 Nasıl yardımcı olabilirim?';
    
    this.deps.sendMessage({ type: 'welcomeMessage', text: welcomeMsg });
  }
}