import * as vscode from 'vscode'
import { LintError } from './types'

/**
 * Linter hatalarını oku
 */
export async function readLints(
  paths?: string[]
): Promise<LintError[]> {
  const errors: LintError[] = []

  try {
    if (paths && paths.length > 0) {
      // Belirli dosyalar için
      for (const filePath of paths) {
        const uri = vscode.Uri.file(filePath)
        const diagnostics = vscode.languages.getDiagnostics(uri)
        
        for (const diag of diagnostics) {
          errors.push({
            path: filePath,
            line: diag.range.start.line + 1,
            column: diag.range.start.character + 1,
            severity: getSeverity(diag.severity),
            message: diag.message,
            source: diag.source
          })
        }
      }
    } else {
      // Tüm workspace için
      const allDiagnostics = vscode.languages.getDiagnostics()
      
      for (const [fileUri, fileDiags] of allDiagnostics) {
        for (const diag of fileDiags) {
          errors.push({
            path: fileUri.fsPath,
            line: diag.range.start.line + 1,
            column: diag.range.start.character + 1,
            severity: getSeverity(diag.severity),
            message: diag.message,
            source: diag.source
          })
        }
      }
    }

    return errors
  } catch (error: any) {
    throw new Error(`Lint okuma hatası: ${error.message}`)
  }
}

function getSeverity(severity?: vscode.DiagnosticSeverity): 'error' | 'warning' | 'info' | 'hint' {
  switch (severity) {
    case vscode.DiagnosticSeverity.Error:
      return 'error'
    case vscode.DiagnosticSeverity.Warning:
      return 'warning'
    case vscode.DiagnosticSeverity.Information:
      return 'info'
    case vscode.DiagnosticSeverity.Hint:
      return 'hint'
    default:
      return 'info'
  }
}

