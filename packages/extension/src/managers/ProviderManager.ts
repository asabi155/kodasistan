import * as vscode from 'vscode';
import { LLMManager } from '../../../core/src/llm/manager';
import { EnhancedChatProvider } from '../chat/providers/EnhancedChatProvider';
import { InlineCompletionProvider } from '../completion/inlineProvider';
import { TryCodeLensProvider } from '../codelens/tryCodeLensProvider';

interface ProviderManagerDependencies {
  context: vscode.ExtensionContext;
  llm: LLMManager;
}

export class ProviderManager {
  public chatProvider: EnhancedChatProvider;
  private inlineProvider: InlineCompletionProvider;
  private codeLensProvider: TryCodeLensProvider;
  private deps: ProviderManagerDependencies;

  constructor(dependencies: ProviderManagerDependencies) {
    this.deps = dependencies;
    this.chatProvider = new EnhancedChatProvider(this.deps.context, this.deps.llm);
    this.inlineProvider = new InlineCompletionProvider(this.deps.llm);
    this.codeLensProvider = new TryCodeLensProvider();
  }

  public registerProviders() {
    this.deps.context.subscriptions.push(
      vscode.window.registerWebviewViewProvider('kodasistan.chat', this.chatProvider, {
        webviewOptions: { retainContextWhenHidden: true },
      }),
      vscode.languages.registerInlineCompletionItemProvider({ pattern: '**' }, this.inlineProvider),
      vscode.languages.registerCodeLensProvider(
        { pattern: '**/*.{ts,js,tsx,jsx,py,java,go,rs,cpp,c}' },
        this.codeLensProvider
      ),
      { dispose: () => this.chatProvider.dispose() }
    );
  }

  public updateLLM(llm: LLMManager) {
    this.chatProvider.updateLLM(llm);
    this.inlineProvider.updateLLM(llm);
  }
}
