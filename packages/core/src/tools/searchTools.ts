import * as vscode from 'vscode'
import { FileContent, GrepResult, CodebaseSearchResult } from './types'

/**
 * Regex ile metin arama (grep benzeri)
 */
export async function grep(
  pattern: string,
  options?: {
    path?: string
    maxResults?: number
    caseSensitive?: boolean
    multiline?: boolean
  }
): Promise<GrepResult[]> {
  const results: GrepResult[] = []
  const maxResults = options?.maxResults || 100
  const caseSensitive = options?.caseSensitive || false
  const multiline = options?.multiline || false

  try {
    // Regex pattern oluştur
    let regex: RegExp
    try {
      const flags = caseSensitive ? 'g' : 'gi'
      regex = new RegExp(pattern, flags)
    } catch (error: any) {
      throw new Error(`Geçersiz regex pattern: ${error.message}`)
    }

    // Dosya listesi
    let files: vscode.Uri[]
    if (options?.path) {
      const uri = vscode.Uri.file(options.path)
      const stat = await vscode.workspace.fs.stat(uri)
      if (stat.type === vscode.FileType.File) {
        files = [uri]
      } else {
        files = await vscode.workspace.findFiles(
          new vscode.RelativePattern(options.path, '**/*'),
          '**/node_modules/**',
          maxResults
        )
      }
    } else {
      files = await vscode.workspace.findFiles(
        '**/*',
        '**/node_modules/**',
        maxResults
      )
    }

    // Her dosyada ara
    for (const file of files) {
      try {
        const doc = await vscode.workspace.openTextDocument(file)
        const text = doc.getText()
        const lines = text.split('\n')

        if (multiline) {
          // Multiline arama
          const matches = [...text.matchAll(regex)]
          for (const match of matches) {
            if (match.index !== undefined) {
              const beforeMatch = text.substring(0, match.index)
              const line = beforeMatch.split('\n').length - 1
              const column = beforeMatch.split('\n').pop()?.length || 0
              
              results.push({
                path: file.fsPath,
                line: line + 1,
                column: column + 1,
                text: lines[line] || '',
                match: match[0]
              })
            }
          }
        } else {
          // Satır satır arama
          lines.forEach((line, index) => {
            const matches = [...line.matchAll(regex)]
            for (const match of matches) {
              results.push({
                path: file.fsPath,
                line: index + 1,
                column: (match.index || 0) + 1,
                text: line,
                match: match[0]
              })
            }
          })
        }

        if (results.length >= maxResults) break
      } catch {
        // Dosya okunamazsa devam et
      }
    }

    return results.slice(0, maxResults)
  } catch (error: any) {
    throw new Error(`Grep hatası: ${error.message}`)
  }
}

/**
 * Semantic kod arama (basit keyword-based, gerçek semantic için LLM gerekir)
 */
export async function codebaseSearch(
  query: string,
  options?: {
    maxResults?: number
    fileTypes?: string[]
  }
): Promise<CodebaseSearchResult[]> {
  const results: CodebaseSearchResult[] = []
  const maxResults = options?.maxResults || 50
  const fileTypes = options?.fileTypes || ['ts', 'js', 'tsx', 'jsx', 'py', 'java', 'go', 'rs']

  try {
    // Query'yi kelimelere böl
    const keywords = query.toLowerCase().split(/\s+/).filter(k => k.length > 2)
    if (keywords.length === 0) {
      return results
    }

    // Dosya pattern
    const pattern = `**/*.{${fileTypes.join(',')}}`
    const files = await vscode.workspace.findFiles(
      pattern,
      '**/node_modules/**',
      maxResults * 2
    )

    // Her dosyada ara
    for (const file of files) {
      try {
        const doc = await vscode.workspace.openTextDocument(file)
        const text = doc.getText()
        const lines = text.split('\n')

        // Her satırda keyword'leri ara
        lines.forEach((line, index) => {
          const lineLower = line.toLowerCase()
          let relevance = 0
          let matchedKeywords: string[] = []

          keywords.forEach(keyword => {
            if (lineLower.includes(keyword)) {
              relevance += keyword.length
              matchedKeywords.push(keyword)
            }
          })

          if (relevance > 0) {
            // Function/class tanımlarına bonus
            if (/^\s*(export\s+)?(async\s+)?(function|class|const|let|var)\s+/.test(line)) {
              relevance *= 2
            }

            results.push({
              path: file.fsPath,
              line: index + 1,
              preview: line.trim(),
              relevance
            })
          }
        })
      } catch {
        // Dosya okunamazsa devam et
      }
    }

    // Relevance'a göre sırala
    results.sort((a, b) => b.relevance - a.relevance)

    return results.slice(0, maxResults)
  } catch (error: any) {
    throw new Error(`Codebase search hatası: ${error.message}`)
  }
}

