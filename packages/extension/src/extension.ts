import * as vscode from 'vscode';
import { LLMManager } from '../../core/src/llm/manager';
import { LLMConfig } from '../../core/src/llm/types';
import { CommandManager } from './managers/CommandManager';
import { ProviderManager } from './managers/ProviderManager';
import { EventManager } from './managers/EventManager';
import { StatusBarManager } from './managers/StatusBarManager';

let outputChannel: vscode.OutputChannel;
let cachedConfig: LLMConfig | null = null;

function getLLMConfig(): LLMConfig {
  if (cachedConfig) return cachedConfig;
  
  const config = vscode.workspace.getConfiguration('kodasistan');
  cachedConfig = {
    provider: config.get('provider', 'ollama'),
    ollamaUrl: config.get('ollamaUrl', 'http://localhost:11434'),
    ollamaModel: config.get('ollamaModel', 'codellama'),
    geminiApiKey: config.get('geminiApiKey', ''),
    geminiModel: config.get('geminiModel', 'gemini-2.5-flash'),
  };
  return cachedConfig;
}

function clearConfigCache() {
  cachedConfig = null;
}

function openSettings() {
  vscode.commands.executeCommand('workbench.action.openSettings', 'kodasistan');
}

export function activate(context: vscode.ExtensionContext) {
  outputChannel = vscode.window.createOutputChannel('KodAsistan');
  context.subscriptions.push(outputChannel);
  outputChannel.appendLine('🤖 KodAsistan başlatılıyor...');

  try {
    const llm = new LLMManager(getLLMConfig());
    const config = vscode.workspace.getConfiguration('kodasistan');

    context.subscriptions.push({ dispose: () => (llm as any).dispose?.() });

    const getSimplifiedConfig = () => ({
      provider: getLLMConfig().provider,
      ollamaModel: getLLMConfig().ollamaModel || 'codellama'
    });

    const providerManager = new ProviderManager({ context, llm });
    const statusBarManager = new StatusBarManager({ context, getLLMConfig: getSimplifiedConfig });
    const eventManager = new EventManager({ context, providerManager, statusBarManager, getLLMConfig: getSimplifiedConfig });
    const commandManager = new CommandManager({ context, chatProvider: providerManager.chatProvider, llm, config });

    providerManager.registerProviders();
    commandManager.registerCommands();
    eventManager.registerEvents();
    statusBarManager.update();

    context.subscriptions.push(
      vscode.workspace.onDidChangeConfiguration(e => {
        if (e.affectsConfiguration('kodasistan')) {
          clearConfigCache();
        }
      })
    );

    checkInitialSetup(llm, config).catch(err => {
      const message = `⚠️ Başlangıç kontrolü hatası: ${err.message}`;
      outputChannel.appendLine(message);
      vscode.window.showWarningMessage(message);
    });

    outputChannel.appendLine('✅ KodAsistan hazır!');
  } catch (error) {
    const message = `❌ KodAsistan başlatılamadı: ${(error as Error).message}`;
    outputChannel.appendLine(message);
    vscode.window.showErrorMessage(message);
  }
}

async function checkInitialSetup(llm: LLMManager, config: vscode.WorkspaceConfiguration) {
  const provider = config.get('provider', 'ollama');
  const isFirstRun = config.get('firstRun', true);
  
  if (provider === 'ollama') {
    try {
      const models = await llm.listModels();
      if (models.length === 0) {
        vscode.window.showWarningMessage('⚠️ Ollama model bulunamadı. "ollama pull codellama" ile model yükleyin.', 'Ayarlar').then(selection => {
          if (selection === 'Ayarlar') openSettings();
        });
      } else {
        outputChannel.appendLine(`✅ ${models.length} Ollama modeli bulundu`);
        if (isFirstRun) {
          const success = await openChatPanel();
          if (success) {
            await config.update('firstRun', false, true);
          }
        }
      }
    } catch (error) {
      outputChannel.appendLine(`❌ Ollama hatası: ${(error as Error).message}`);
      vscode.window.showErrorMessage('❌ Ollama bağlantısı kurulamadı. Ollama çalışıyor mu?', 'Ayarlar').then(selection => {
        if (selection === 'Ayarlar') openSettings();
      });
    }
  } else if (provider === 'gemini') {
    const apiKey = config.get('geminiApiKey', '');
    if (!apiKey) {
      vscode.window.showWarningMessage('⚠️ Gemini API key ayarlanmamış.', 'Ayarlar').then(selection => {
        if (selection === 'Ayarlar') openSettings();
      });
    } else if (isFirstRun) {
      const success = await openChatPanel();
      if (success) {
        await config.update('firstRun', false, true);
      }
    }
  }
}

async function openChatPanel(): Promise<boolean> {
  try {
    outputChannel.appendLine('🚀 İlk çalıştırma - Chat paneli açılıyor...');
    await vscode.commands.executeCommand('kodasistan.chat.focus');
    return true;
  } catch (error) {
    outputChannel.appendLine(`ℹ️ Chat paneli sidebar'dan açılabilir: ${(error as Error).message}`);
    return false;
  }
}

export function deactivate() {
  outputChannel?.appendLine('👋 KodAsistan kapatılıyor...');
}
