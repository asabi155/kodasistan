import * as vscode from 'vscode'

export interface SymbolInfo {
  name: string
  kind: vscode.SymbolKind
  location: vscode.Location
  containerName?: string
}

export class SymbolSearch {
  async searchSymbols(query: string): Promise<SymbolInfo[]> {
    const symbols = await vscode.commands.executeCommand<vscode.SymbolInformation[]>(
      'vscode.executeWorkspaceSymbolProvider',
      query
    )

    if (!symbols) return []

    return symbols.map(s => ({
      name: s.name,
      kind: s.kind,
      location: s.location,
      containerName: s.containerName
    }))
  }

  async getDocumentSymbols(uri: vscode.Uri): Promise<SymbolInfo[]> {
    const symbols = await vscode.commands.executeCommand<vscode.DocumentSymbol[]>(
      'vscode.executeDocumentSymbolProvider',
      uri
    )

    if (!symbols) return []

    const result: SymbolInfo[] = []
    const flatten = (syms: vscode.DocumentSymbol[], container?: string) => {
      for (const s of syms) {
        result.push({
          name: s.name,
          kind: s.kind,
          location: new vscode.Location(uri, s.range),
          containerName: container
        })
        if (s.children) flatten(s.children, s.name)
      }
    }
    flatten(symbols)
    return result
  }
}
