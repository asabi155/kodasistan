import * as vscode from 'vscode';
import { WebviewMessage, ExtensionMessage } from '../types';
import { ContextManager } from './ContextManager';
import { RulesManager } from './RulesManager';
import { StreamHandler } from './StreamHandler';
import { AgentManager } from '../../agents/manager';
import { LLMManager } from '../../../../core/src/llm/manager';
import { ToolExecutor } from '../../../../core/src/tools/toolExecutor';

// Mesajları işlemek için gerekli olan bağımlılıkları tanımla
interface MessageHandlerDependencies {
  contextManager: ContextManager;
  rulesManager: RulesManager;
  streamHandler: StreamHandler;
  agentManager: AgentManager;
  llm: LLMManager;
  view?: vscode.WebviewView;
  sendMessage: (message: ExtensionMessage) => void;
}

export class WebviewMessageHandler {
  private deps: MessageHandlerDependencies;
  private lastPrompt: string = '';
  private abortController?: AbortController;
  private toolExecutor: ToolExecutor;

  constructor(dependencies: MessageHandlerDependencies) {
    this.deps = dependencies;
    this.toolExecutor = new ToolExecutor();
  }

  public async handleMessage(message: WebviewMessage) {
    switch (message.type) {
      case 'prompt':
        this.lastPrompt = message.text;
        await this.handlePrompt(message.text);
        break;
      case 'retry':
        if (this.lastPrompt) {
          await this.handlePrompt(this.lastPrompt);
        }
        break;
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
        this.deps.sendMessage({ type: 'clearChat' });
        break;
      case 'copyMessage':
        await vscode.env.clipboard.writeText(message.text);
        vscode.window.showInformationMessage('✅ Mesaj kopyalandı');
        break;
      case 'removeContext':
        this.deps.contextManager.removeContext(message.index);
        this.deps.sendMessage({ type: 'contextUpdate', items: this.deps.contextManager.getContext() });
        break;
      case 'previewContext':
        const items = this.deps.contextManager.getContext();
        if (items[message.index]) {
          this.deps.sendMessage({ type: 'contextPreview', item: items[message.index] });
        }
        break;
      case 'copyCode':
        await vscode.env.clipboard.writeText(message.code);
        vscode.window.showInformationMessage('✅ Kod kopyalandı');
        break;
      case 'insertCode':
        const editor = vscode.window.activeTextEditor;
        if (editor) {
          await editor.edit(editBuilder => {
            editBuilder.insert(editor.selection.active, message.code);
          });
          vscode.window.showInformationMessage('✅ Kod eklendi');
        }
        break;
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
      default:
        console.warn('Bilinmeyen mesaj türü:', message.type);
    }
  }

  private async handlePrompt(text: string) {
    try {
      this.abortController = new AbortController();
      this.deps.sendMessage({ type: 'loading' });

      // @file, @selection gibi komutları işle
      const processedText = await this.processContextCommands(text);
      
      // Otomatik dosya arama
      await this.autoSearchFiles(processedText);

      if (processedText.trim().startsWith('/')) {
        await this.handleAgentCommand(processedText);
        return;
      }

      const contextStr = this.deps.contextManager.getContextPromptString();
      const rulesPrompt = this.deps.rulesManager.getRulesPrompt();
      const toolsPrompt = this.getToolsPrompt();
      const enhancedPrompt = `${processedText}${contextStr}${rulesPrompt}${toolsPrompt}`;

      let fullResponse = '';
      for await (const chunk of this.deps.streamHandler.streamResponse([{ role: 'user', content: enhancedPrompt, timestamp: Date.now() }])) {
        fullResponse += chunk;
        this.deps.sendMessage({ type: 'stream', text: fullResponse });
      }

      // Tool çağrılarını işle
      await this.processToolCalls(fullResponse);

      this.deps.sendMessage({ type: 'complete', text: fullResponse });
    } catch (error: any) {
      if (error.name === 'AbortError') {
        return;
      }
      this.deps.sendMessage({ type: 'error', text: error.message, canRetry: true });
    } finally {
      this.abortController = undefined;
    }
  }

  private async handleAgentCommand(command: string) {
    // Agent komutlarını işleme mantığı
    try {
        this.abortController = new AbortController();
        this.deps.sendMessage({ type: 'loading' });
        const contextStr = this.deps.contextManager.getContextPromptString();
        let fullResponse = '';
        for await (const chunk of this.deps.agentManager.executeCommandStream(command, contextStr)) {
          fullResponse += chunk;
          this.deps.sendMessage({ type: 'stream', text: fullResponse });
        }
        this.deps.sendMessage({ type: 'complete', text: fullResponse });
      } catch (error: any) {
        if (error.name === 'AbortError') {
          return;
        }
        this.deps.sendMessage({ type: 'error', text: error.message, canRetry: true });
      } finally {
        this.abortController = undefined;
      }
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
      const files = await vscode.window.showOpenDialog({
        canSelectMany: false,
        openLabel: 'Dosya Seç',
        filters: {
          'Kod Dosyaları': ['ts', 'js', 'tsx', 'jsx', 'py', 'java', 'go', 'rs', 'cpp', 'c', 'h']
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
      const folders = await vscode.window.showOpenDialog({
        canSelectMany: false,
        canSelectFolders: true,
        canSelectFiles: false,
        openLabel: 'Klasör Seç'
      });
      if (folders && folders[0]) {
        await this.deps.contextManager.addFolderContext(folders[0]);
        this.deps.sendMessage({ type: 'contextUpdate', items: this.deps.contextManager.getContext() });
      }
      processedText = processedText.replace(/@folder/g, '').trim();
    }
    
    // @symbol komutu
    const symbolMatch = text.match(/@symbol\s+(\w+)/);
    if (symbolMatch) {
      const query = symbolMatch[1];
      await this.deps.contextManager.addSymbolContext(query);
      this.deps.sendMessage({ type: 'contextUpdate', items: this.deps.contextManager.getContext() });
      processedText = processedText.replace(/@symbol\s+\w+/g, '').trim();
    }
    
    // @workspace komutu
    const workspaceMatch = text.match(/@workspace\s+(\w+)/);
    if (workspaceMatch) {
      const query = workspaceMatch[1];
      await this.deps.contextManager.addWorkspaceContext(query);
      this.deps.sendMessage({ type: 'contextUpdate', items: this.deps.contextManager.getContext() });
      processedText = processedText.replace(/@workspace\s+\w+/g, '').trim();
    }
    
    return processedText;
  }
  
  private async autoSearchFiles(text: string) {
    const lowerText = text.toLowerCase();
    
    // README dosyası arama
    if (lowerText.includes('readme') && (lowerText.includes('nerde') || lowerText.includes('nerede') || lowerText.includes('where'))) {
      const readmeFiles = await vscode.workspace.findFiles('**/README.{md,txt}', '**/node_modules/**', 5);
      if (readmeFiles.length > 0) {
        await this.deps.contextManager.addFileContext(readmeFiles[0]);
        this.deps.sendMessage({ type: 'contextUpdate', items: this.deps.contextManager.getContext() });
      }
    }
    
    // Package.json arama
    if (lowerText.includes('package.json') && (lowerText.includes('nerde') || lowerText.includes('nerede'))) {
      const packageFiles = await vscode.workspace.findFiles('**/package.json', '**/node_modules/**', 5);
      if (packageFiles.length > 0) {
        await this.deps.contextManager.addFileContext(packageFiles[0]);
        this.deps.sendMessage({ type: 'contextUpdate', items: this.deps.contextManager.getContext() });
      }
    }
    
    // Config dosyaları arama
    if (lowerText.includes('config') && (lowerText.includes('nerde') || lowerText.includes('nerede'))) {
      const configFiles = await vscode.workspace.findFiles('**/*.{config.js,config.ts,config.json}', '**/node_modules/**', 3);
      if (configFiles.length > 0) {
        await this.deps.contextManager.addFileContext(configFiles[0]);
        this.deps.sendMessage({ type: 'contextUpdate', items: this.deps.contextManager.getContext() });
      }
    }
  }

  private async handleGetModels() {
    try {
      const config = vscode.workspace.getConfiguration('kodasistan');
      const provider = config.get('provider', 'ollama');
      const currentModel = config.get('ollamaModel', '');
      
      if (provider === 'ollama') {
        const models = await this.deps.llm.listModels();
        this.deps.sendMessage({ 
          type: 'modelsUpdate', 
          models, 
          currentModel: currentModel || (models.length > 0 ? models[0] : '') 
        });
      } else {
        this.deps.sendMessage({ 
          type: 'modelsUpdate', 
          models: ['gemini-pro'], 
          currentModel: 'gemini-pro' 
        });
      }
    } catch (error: any) {
      console.error('Model listesi alınamadı:', error);
      this.deps.sendMessage({ 
        type: 'modelsUpdate', 
        models: [], 
        currentModel: '' 
      });
    }
  }

  private async handleChangeModel(model: string) {
    try {
      const config = vscode.workspace.getConfiguration('kodasistan');
      await config.update('ollamaModel', model, vscode.ConfigurationTarget.Global);
      
      // LLM instance'ını hemen güncelle
      const newConfig = {
        provider: config.get('provider', 'ollama') as 'ollama' | 'gemini',
        ollamaUrl: config.get('ollamaUrl', 'http://localhost:11434'),
        ollamaModel: model,
        geminiApiKey: config.get('geminiApiKey', '')
      };
      const newLLM = new LLMManager(newConfig);
      
      // Dependencies'deki LLM'i güncelle
      this.deps.llm = newLLM;
      this.deps.streamHandler = new StreamHandler(newLLM);
      this.deps.agentManager = new AgentManager(newLLM);
      
      vscode.window.showInformationMessage(`✅ Model ${model} olarak ayarlandı`);
    } catch (error: any) {
      vscode.window.showErrorMessage(`Model değiştirilemedi: ${error.message}`);
    }
  }

  private getToolsPrompt(): string {
    return `\n\n${this.toolExecutor.getToolDescriptions()}\n\nAraç kullanmak için şu formatı kullan:\n<tool_code>{"tool": "toolName", "params": {"param1": "value1"}}</tool_code>`;
  }

  private async processToolCalls(response: string) {
    const toolCalls = this.toolExecutor.parseToolCalls(response);
    
    if (toolCalls.length === 0) {
      return;
    }

    this.deps.sendMessage({ type: 'info', text: `🔧 ${toolCalls.length} araç çalıştırılıyor...` });

    for (const toolCall of toolCalls) {
      try {
        const result = await this.toolExecutor.execute(toolCall);
        
        if (result.success) {
          this.deps.sendMessage({ 
            type: 'info', 
            text: `✅ ${toolCall.tool} başarılı${result.data ? ': ' + JSON.stringify(result.data).substring(0, 100) : ''}` 
          });
        } else {
          this.deps.sendMessage({ 
            type: 'error', 
            text: `❌ ${toolCall.tool} hatası: ${result.error}`,
            canRetry: false
          });
        }
      } catch (error: any) {
        this.deps.sendMessage({ 
          type: 'error', 
          text: `❌ ${toolCall.tool} beklenmeyen hata: ${error.message}`,
          canRetry: false
        });
      }
    }
  }
}
