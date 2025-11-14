import * as vscode from 'vscode'

export class TryCodeLensProvider implements vscode.CodeLensProvider {
  private _onDidChangeCodeLenses = new vscode.EventEmitter<void>()
  public readonly onDidChangeCodeLenses = this._onDidChangeCodeLenses.event

  provideCodeLenses(
    document: vscode.TextDocument,
    _token: vscode.CancellationToken
  ): vscode.CodeLens[] | Thenable<vscode.CodeLens[]> {
    const codeLenses: vscode.CodeLens[] = []
    const text = document.getText()
    const lines = text.split('\n')

    const functionRegex = /^(export\s+)?(async\s+)?function\s+(\w+)|^(export\s+)?class\s+(\w+)|^(const|let|var)\s+(\w+)\s*=\s*(async\s+)?\(/
    
    lines.forEach((line, i) => {
      if (functionRegex.test(line.trim())) {
        const range = new vscode.Range(i, 0, i, line.length)
        
        codeLenses.push(
          new vscode.CodeLens(range, {
            title: '💬 KodAsistan ile İncele',
            command: 'kodasistan.reviewSelection',
            arguments: [document.uri, range]
          })
        )
        
        codeLenses.push(
          new vscode.CodeLens(range, {
            title: '🧪 Test Yaz',
            command: 'kodasistan.generateTest',
            arguments: [document.uri, range]
          })
        )
      }
    })

    return codeLenses
  }

  refresh() {
    this._onDidChangeCodeLenses.fire()
  }
}
