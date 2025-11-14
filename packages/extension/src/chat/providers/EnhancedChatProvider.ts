import * as vscode from 'vscode';
import { LLMManager } from '../../../../core/src/llm/manager';
import { AgentManager } from '../../agents/manager';
import { ContextManager, RulesManager, StreamHandler } from '../features';
import { WebviewMessage, ExtensionMessage } from '../types';
import { WebviewMessageHandler } from '../features/WebviewMessageHandler';
import { WebviewContentProvider } from './WebviewContentProvider';

export class EnhancedChatProvider implements vscode.WebviewViewProvider {
  private static readonly APPROVAL_TIMEOUT_MS = 60000;
  
  private view?: vscode.WebviewView;
  private contextManager: ContextManager;
  private rulesManager: RulesManager;
  private streamHandler: StreamHandler;
  private agentManager: AgentManager;
  private contentProvider: WebviewContentProvider;
  private messageHandler?: WebviewMessageHandler;
  private pendingApprovals = new Map<string, { resolve: (value: boolean) => void; timeout: NodeJS.Timeout }>();

  constructor(
    private readonly context: vscode.ExtensionContext,
    private llm: LLMManager
  ) {
    this.contextManager = new ContextManager();
    this.rulesManager = new RulesManager();
    this.rulesManager.loadAIRules();
    
    this.streamHandler = new StreamHandler(llm);
    this.agentManager = new AgentManager(llm, this.createApprovalCallback());
    this.contentProvider = new WebviewContentProvider(context);
  }

  public updateLLM(llm: LLMManager) {
    this.llm = llm;
    this.streamHandler = new StreamHandler(llm);
    this.agentManager = new AgentManager(llm, this.createApprovalCallback());
  }

  public setPrompt(text: string, submit: boolean = false) {
    this.view?.webview.postMessage({ type: 'setPrompt', text, submit });
  }

  public getContextManager(): ContextManager {
    return this.contextManager;
  }

  resolveWebviewView(
    webviewView: vscode.WebviewView,
    _context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ): void | Thenable<void> {
    this.view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.context.extensionUri],
    };

    webviewView.webview.html = this.contentProvider.getHtmlContent(webviewView.webview);

    this.messageHandler = new WebviewMessageHandler({
      contextManager: this.contextManager,
      agentManager: this.agentManager,
      llm: this.llm,
      view: this.view,
      sendMessage: (message: ExtensionMessage) => {
        this.view?.webview.postMessage(message);
      },
    });

    // Gelen mesajları doğrudan messageHandler'a yönlendir
    webviewView.webview.onDidReceiveMessage(async (message: WebviewMessage) => {
      try {
        if (message.type === 'toolApproval') {
          this.streamHandler.handleApprovalResponse(message.toolId, message.approved);
          
          const pending = this.pendingApprovals.get(message.toolId);
          if (pending) {
            clearTimeout(pending.timeout);
            pending.resolve(message.approved);
            this.pendingApprovals.delete(message.toolId);
          }
        } else {
          await this.messageHandler?.handleMessage(message);
        }
      } catch (error) {
        console.error('Message handling error:', error);
        this.view?.webview.postMessage({ 
          type: 'error', 
          message: error instanceof Error ? error.message : 'Hata oluştu' 
        });
      }
    });
  }
  
  private createApprovalCallback() {
    return async (toolName: string, params: any): Promise<boolean> => {
      const toolId = `${toolName}_${Date.now()}`;
      const description = this.getToolDescription(toolName, params);
      
      this.view?.webview.postMessage({ 
        type: 'toolApprovalRequest', 
        toolId, 
        toolName, 
        params, 
        description 
      });
      
      return new Promise<boolean>((resolve) => {
        const timeout = setTimeout(() => {
          this.pendingApprovals.delete(toolId);
          resolve(false);
        }, EnhancedChatProvider.APPROVAL_TIMEOUT_MS);
        this.pendingApprovals.set(toolId, { resolve, timeout });
      });
    };
  }
  
  private getToolDescription(toolName: string, params: any): string {
    const descriptions: Record<string, (p: any) => string> = {
      fsWrite: (p) => `Dosya yazma: ${p.path}`,
      fsReplace: (p) => `Dosya düzenleme: ${p.path}`,
      fsDelete: (p) => `Dosya silme: ${p.path}`,
      fsRead: (p) => `Dosya okuma: ${Array.isArray(p.paths) ? p.paths.join(', ') : p.paths}`,
      executeBash: (p) => `Komut çalıştırma: ${p.command}`,
      executeMultiple: (p) => `Çoklu komut: ${p.commands?.length || 0} komut`,
      grep: (p) => `Arama: ${p.pattern}`,
      codebaseSearch: (p) => `Kod arama: ${p.query}`,
      listDirectory: (p) => `Dizin listeleme: ${p.path}`,
      fileSearch: (p) => `Dosya arama: ${p.queryName}`,
      webSearch: (p) => `Web arama: ${p.query}`,
      readLints: () => 'Linter hatalarını okuma',
      isCommandAvailable: (p) => `Komut kontrolü: ${p.command}`,
      fsExists: (p) => `Dosya varlık kontrolü: ${p.path}`
    };
    
    return descriptions[toolName]?.(params) || `${toolName} aracını kullanma`;
  }
  
  public dispose() {
    this.pendingApprovals.forEach(({ timeout }) => clearTimeout(timeout));
    this.pendingApprovals.clear();
  }
}
