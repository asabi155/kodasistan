import * as vscode from 'vscode';
import { LLMManager } from '../../../core/src/llm/manager';
import { LLMConfig } from '../../../core/src/llm/types';
import { ProviderManager } from './ProviderManager';
import { StatusBarManager } from './StatusBarManager';

interface EventManagerDependencies {
  context: vscode.ExtensionContext;
  providerManager: ProviderManager;
  statusBarManager: StatusBarManager;
  getLLMConfig: () => LLMConfig;
}

export class EventManager {
  private deps: EventManagerDependencies;

  constructor(dependencies: EventManagerDependencies) {
    this.deps = dependencies;
  }

  public registerEvents() {
    const contextManager = this.deps.providerManager.chatProvider.getContextManager();

    // İlk aktif dosya bağlamını ayarla
    if (vscode.window.activeTextEditor) {
      contextManager.setActiveFileContext(vscode.window.activeTextEditor.document.uri);
    }

    this.deps.context.subscriptions.push(
      vscode.workspace.onDidChangeConfiguration(async (e) => {
        if (e.affectsConfiguration('kodasistan')) {
          try {
            const newConfig = this.deps.getLLMConfig();
            const newLlm = new LLMManager(newConfig);
            
            this.deps.providerManager.updateLLM(newLlm);
            this.deps.statusBarManager.update(); // Status bar'ı da güncelle
            
            vscode.window.showInformationMessage('✅ KodAsistan ayarları güncellendi.');
          } catch (error: any) {
            vscode.window.showErrorMessage(`Ayarlar güncellenirken hata oluştu: ${error.message}`);
          }
        }
      }),
      vscode.window.onDidChangeActiveTextEditor((editor) => {
        contextManager.setActiveFileContext(editor?.document.uri);
      })
    );
  }
}
