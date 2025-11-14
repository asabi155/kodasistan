import * as vscode from 'vscode'

export interface SearchResult {
  uri: vscode.Uri
  matches: vscode.Range[]
  preview: string
}

export class WorkspaceSearch {
  async searchInWorkspace(query: string, maxResults: number = 50): Promise<SearchResult[]> {
    const results: SearchResult[] = []
    
    const files = await vscode.workspace.findFiles(
      '**/*.{ts,js,tsx,jsx,py,java,go,rs,cpp,c,h}',
      '**/node_modules/**',
      maxResults
    )

    for (const file of files) {
      try {
        const doc = await vscode.workspace.openTextDocument(file)
        const text = doc.getText()
        
        if (text.toLowerCase().includes(query.toLowerCase())) {
          const matches: vscode.Range[] = []
          const lines = text.split('\n')
          
          lines.forEach((line, i) => {
            const index = line.toLowerCase().indexOf(query.toLowerCase())
            if (index !== -1) {
              matches.push(new vscode.Range(i, index, i, index + query.length))
            }
          })

          if (matches.length > 0) {
            results.push({
              uri: file,
              matches,
              preview: lines[matches[0].start.line]?.trim() || ''
            })
          }
        }
      } catch {
        // Dosya okuma hatası - sessizce devam et
      }
    }

    return results
  }
}
