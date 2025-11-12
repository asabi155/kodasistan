import * as vscode from 'vscode';

interface StatusBarManagerDependencies {
  context: vscode.ExtensionContext;
  getLLMConfig: () => { provider: string; ollamaModel: string };
}

export class StatusBarManager {
  private statusBar: vscode.StatusBarItem;
  private deps: StatusBarManagerDependencies;

  constructor(dependencies: StatusBarManagerDependencies) {
    this.deps = dependencies;
    this.statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100);
    this.deps.context.subscriptions.push(this.statusBar);
  }

  public update() {
    const currentConfig = this.deps.getLLMConfig();
    this.statusBar.text = `$(robot) ${currentConfig.provider === 'ollama' ? currentConfig.ollamaModel : 'Gemini'}`;
    this.statusBar.tooltip = `Provider: ${currentConfig.provider}\nModel: ${currentConfig.provider === 'ollama' ? currentConfig.ollamaModel : 'gemini-pro'}\nTıkla: Chat aç\nCtrl+Alt+M: Model seç`;
    this.statusBar.command = 'kodasistan.selectOllamaModel';
    this.statusBar.show();
  }
}
