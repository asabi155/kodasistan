import * as vscode from 'vscode'

export class DiagnosticsProvider {
  async getDiagnostics(uri?: vscode.Uri): Promise<string> {
    const grouped = new Map<string, vscode.Diagnostic[]>()
    
    if (uri) {
      const diagnostics = vscode.languages.getDiagnostics(uri)
      if (diagnostics.length > 0) {
        grouped.set(uri.fsPath, diagnostics)
      }
    } else {
      const allDiagnostics = vscode.languages.getDiagnostics()
      for (const [fileUri, fileDiags] of allDiagnostics) {
        if (fileDiags.length > 0) {
          grouped.set(fileUri.fsPath, fileDiags)
        }
      }
    }
    
    if (grouped.size === 0) {
      return 'Hata bulunamadı'
    }

    let result = '## Bulunan Hatalar\n\n'
    
    for (const [file, diags] of grouped) {
      const relativePath = vscode.workspace.asRelativePath(file)
      result += `### ${relativePath}\n\n`
      
      for (const diag of diags) {
        const severity = this.getSeverityText(diag.severity)
        result += `- **${severity}** (L${diag.range.start.line + 1}): ${diag.message}\n`
      }
      result += '\n'
    }

    return result
  }

  private getSeverityText(severity?: vscode.DiagnosticSeverity): string {
    switch (severity) {
      case vscode.DiagnosticSeverity.Error: return '❌ Hata'
      case vscode.DiagnosticSeverity.Warning: return '⚠️ Uyarı'
      case vscode.DiagnosticSeverity.Information: return 'ℹ️ Bilgi'
      case vscode.DiagnosticSeverity.Hint: return '💡 İpucu'
      default: return 'Bilinmeyen'
    }
  }
}
