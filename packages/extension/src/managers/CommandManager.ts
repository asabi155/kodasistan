import * as vscode from 'vscode';
import { EnhancedChatProvider } from '../chat/providers/EnhancedChatProvider';
import { LLMManager } from '../../../core/src/llm/manager';

// CommandManager için gerekli bağımlılıklar
interface CommandManagerDependencies {
  context: vscode.ExtensionContext;
  chatProvider: EnhancedChatProvider;
  llm: LLMManager;
  config: vscode.WorkspaceConfiguration;
}

export class CommandManager {
  private deps: CommandManagerDependencies;

  constructor(dependencies: CommandManagerDependencies) {
    this.deps = dependencies;
  }

  public registerCommands() {
    const contextManager = this.deps.chatProvider.getContextManager();

    const getCodeFromEditor = () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) return null;
      const selection = editor.selection;
      return !selection.isEmpty ? editor.document.getText(selection) : editor.document.getText();
    };

    this.register('kodasistan.openChat', () => {
      vscode.commands.executeCommand('kodasistan.chat.focus');
    });

    this.register('kodasistan.review', async () => {
      await vscode.commands.executeCommand('kodasistan.chat.focus');
      const code = getCodeFromEditor();
      if (code) {
        this.deps.chatProvider.setPrompt(`/review \`\`\`\n${code}\n\`\`\``);
      } else {
        vscode.window.showWarningMessage('⚠️ İncelenecek bir kod seçin veya bir dosyayı açın.');
      }
    });
    
    this.register('kodasistan.test', async () => {
        await vscode.commands.executeCommand('kodasistan.chat.focus');
        const code = getCodeFromEditor();
        if (code) {
          this.deps.chatProvider.setPrompt(`/test \`\`\`\n${code}\n\`\`\``);
        } else {
            this.deps.chatProvider.setPrompt('/test ');
        }
    });

    this.register('kodasistan.addFileToContext', async (uri: vscode.Uri) => {
        await contextManager.addFileContext(uri);
        await vscode.commands.executeCommand('kodasistan.chat.focus');
        vscode.window.showInformationMessage(`📎 ${vscode.workspace.asRelativePath(uri)} context'e eklendi`);
    });

    this.register('kodasistan.selectOllamaModel', async () => {
      const provider = this.deps.config.get('provider')
      if (provider !== 'ollama') {
        vscode.window.showWarningMessage(
          'Bu komut sadece Ollama provider için kullanılabilir'
        )
        return
      }
      try {
        const models = await this.deps.llm.listModels()
        if (models.length === 0) {
          vscode.window.showWarningMessage(
            'Ollama sunucusunda model bulunamadı. Önce "ollama pull <model>" ile model yükleyin.'
          )
          return
        }
        const selectedModel = await vscode.window.showQuickPick(models, {
          placeHolder: 'Bir Ollama modeli seçin'
        })

        if (selectedModel) {
          await this.deps.config.update(
            'ollamaModel',
            selectedModel,
            vscode.ConfigurationTarget.Global
          )
          vscode.window.showInformationMessage(
            `✅ Model ${selectedModel} olarak ayarlandı.`
          )
        }
      } catch (error: any) {
        vscode.window.showErrorMessage(`Model listesi alınamadı: ${error.message}`)
      }
    })

    // Diğer tüm komutlar da benzer şekilde buraya taşınacak.
  }

  private register(command: string, callback: (...args: any[]) => any) {
    this.deps.context.subscriptions.push(
      vscode.commands.registerCommand(command, callback)
    );
  }
}
