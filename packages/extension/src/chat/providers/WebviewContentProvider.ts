import * as vscode from 'vscode';

export class WebviewContentProvider {
  constructor(private readonly context: vscode.ExtensionContext) {}

  public getHtmlContent(webview: vscode.Webview): string {
    const cssUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, 'packages', 'extension', 'src', 'chat', 'ui', 'styles.css')
    );
    const scriptUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.context.extensionUri, 'packages', 'extension', 'src', 'chat', 'ui', 'webview.js')
    );
    const nonce = this.getNonce();
    const cspSource = webview.cspSource;

    return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${cspSource}; script-src 'nonce-${nonce}';">
  <link rel="stylesheet" href="${cssUri}">
</head>
<body>
  <div id="header">
    <div style="display: flex; align-items: center; gap: 8px;"><span>🤖</span><span>KodAsistan</span></div>
    <div style="display: flex; align-items: center; gap: 8px;">
      <button id="stop-btn" class="header-btn" style="display: none;" title="Durdur">⏹️</button>
      <button id="clear-btn" class="header-btn" title="Yeni Chat">🗑️</button>
      <select id="model-selector" title="Model Seç"></select>
      <button id="settings-btn" class="settings-btn" title="Ayarlar">⚙️</button>
    </div>
  </div>
  <div id="messages"></div>
  <div id="context-bar">
    <span class="context-bar-label">Context:</span>
    <span class="context-pill-empty" id="context-empty">Yok</span>
  </div>
  <div id="input-container">
    <div id="suggestions" class="suggestions-dropdown" style="display: none;"></div>
    <div id="context-suggestions" class="suggestions-dropdown" style="display: none;"></div>
    <textarea id="input" placeholder="Mesajınızı yazın veya / ile komut kullanın... (Enter: Gönder, Shift+Enter: Yeni satır)"></textarea>
  </div>
  <script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
  }

  private getNonce(): string {
    let text = '';
    const possible = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    for (let i = 0; i < 32; i++) {
      text += possible.charAt(Math.floor(Math.random() * possible.length));
    }
    return text;
  }
}