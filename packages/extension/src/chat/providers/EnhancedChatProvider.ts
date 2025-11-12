import * as vscode from 'vscode';
import { LLMManager } from '../../../../core/src/llm/manager';
import { AgentManager } from '../../agents/manager';
import { ContextManager, RulesManager, StreamHandler } from '../features';
import { WebviewMessage, ExtensionMessage } from '../types';
import { WebviewContentProvider } from './WebviewContentProvider';
import { WebviewMessageHandler } from '../features/WebviewMessageHandler';

export class EnhancedChatProvider implements vscode.WebviewViewProvider {
  private view?: vscode.WebviewView;
  private contextManager: ContextManager;
  private rulesManager: RulesManager;
  private streamHandler: StreamHandler;
  private agentManager: AgentManager;
  private contentProvider: WebviewContentProvider;
  private messageHandler?: WebviewMessageHandler;

  constructor(
    private readonly context: vscode.ExtensionContext,
    private llm: LLMManager
  ) {
    this.contextManager = new ContextManager();
    this.rulesManager = new RulesManager();
    this.streamHandler = new StreamHandler(llm);
    this.agentManager = new AgentManager(llm);
    this.contentProvider = new WebviewContentProvider(context);
  }

  public updateLLM(llm: LLMManager) {
    this.llm = llm;
    this.streamHandler = new StreamHandler(llm);
    this.agentManager = new AgentManager(llm);
    // Eğer messageHandler zaten varsa, onu da yeni LLM ile güncelle
    if (this.messageHandler) {
      // Bu fonksiyonun WebviewMessageHandler'da tanımlanması gerekecek
      // this.messageHandler.updateLLM(llm); 
    }
  }

  public setPrompt(text: string, submit: boolean = false) {
    this.view?.webview.postMessage({ type: 'setPrompt', text, submit });
  }

  public getContextManager(): ContextManager {
    return this.contextManager;
  }

  resolveWebviewView(
    webviewView: vscode.WebviewView,
    context: vscode.WebviewViewResolveContext,
    token: vscode.CancellationToken
  ): void | Thenable<void> {
    this.view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.context.extensionUri],
    };

    webviewView.webview.html = this.contentProvider.getHtmlContent(webviewView.webview);

    // Mesaj işleyiciyi (message handler) oluştur ve bağımlılıkları enjekte et
    this.messageHandler = new WebviewMessageHandler({
      contextManager: this.contextManager,
      rulesManager: this.rulesManager,
      streamHandler: this.streamHandler,
      agentManager: this.agentManager,
      llm: this.llm,
      view: this.view,
      sendMessage: (message: ExtensionMessage) => {
        this.view?.webview.postMessage(message);
      },
    });

    // Gelen mesajları doğrudan messageHandler'a yönlendir
    webviewView.webview.onDidReceiveMessage(async (message: WebviewMessage) => {
      await this.messageHandler?.handleMessage(message);
    });
  }
}
