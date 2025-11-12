import * as vscode from 'vscode';
import { LLMManager } from '../../core/src/llm/manager';
import { LLMConfig } from '../../core/src/llm/types';
import { CommandManager } from './managers/CommandManager';
import { ProviderManager } from './managers/ProviderManager';
import { EventManager } from './managers/EventManager';
import { StatusBarManager } from './managers/StatusBarManager';

export function activate(context: vscode.ExtensionContext) {
  const outputChannel = vscode.window.createOutputChannel('KodAsistan');
  outputChannel.appendLine('🤖 KodAsistan başlatılıyor...');

  // --- 1. Yapılandırma ve LLM'i Hazırla ---
  const config = vscode.workspace.getConfiguration('kodasistan');
  const getLLMConfig = (): LLMConfig => {
    const ollamaModel = config.get('ollamaModel', '');
    return {
      provider: config.get('provider', 'ollama'),
      ollamaUrl: config.get('ollamaUrl', 'http://localhost:11434'),
      ollamaModel: ollamaModel || 'codellama',
      geminiApiKey: config.get('geminiApiKey', ''),
    };
  };
  let llm = new LLMManager(getLLMConfig());

  // --- 2. Yöneticileri Başlat ---
  const providerManager = new ProviderManager({ context, llm });
  const statusBarManager = new StatusBarManager({ context, getLLMConfig: () => ({ provider: getLLMConfig().provider, ollamaModel: getLLMConfig().ollamaModel || '' }) });
  const eventManager = new EventManager({ context, providerManager, statusBarManager, getLLMConfig: () => ({ provider: getLLMConfig().provider, ollamaModel: getLLMConfig().ollamaModel || '' }) });
  const commandManager = new CommandManager({
    context,
    chatProvider: providerManager.chatProvider,
    llm,
    config,
  });

  // --- 3. Kayıt İşlemlerini Gerçekleştir ---
  providerManager.registerProviders();
  commandManager.registerCommands();
  eventManager.registerEvents();
  statusBarManager.update();

  outputChannel.appendLine('✅ KodAsistan hazır!');
  vscode.window.showInformationMessage('🤖 KodAsistan hazır!');
}

export function deactivate() {
  console.log('KodAsistan devre dışı');
}
