import * as path from 'path'
import * as vscode from 'vscode'
import { FileContent, FileSearchResult } from './types'

/**
 * Dosya okuma
 */
export async function fsRead(paths: string[]): Promise<FileContent[]> {
  const results: FileContent[] = []
  
  for (const filePath of paths) {
    try {
      const uri = vscode.Uri.file(filePath)
      const content = await vscode.workspace.fs.readFile(uri)
      results.push({
        path: filePath,
        content: Buffer.from(content).toString('utf8')
      })
    } catch (error: any) {
      results.push({
        path: filePath,
        content: `Error: ${error.message}`
      })
    }
  }
  
  return results
}

/**
 * Dosya yazma
 */
export async function fsWrite(filePath: string, content: string): Promise<boolean> {
  try {
    const uri = vscode.Uri.file(filePath)
    const buffer = Buffer.from(content, 'utf8')
    await vscode.workspace.fs.writeFile(uri, buffer)
    return true
  } catch (error: any) {
    throw new Error(`Dosya yazma hatası: ${error.message}`)
  }
}

/**
 * Dosya düzenleme (replace)
 */
export async function fsReplace(
  filePath: string,
  oldStr: string,
  newStr: string
): Promise<boolean> {
  try {
    const contents = await fsRead([filePath])
    const firstContent = contents[0];
    if (!firstContent || contents.length === 0 || firstContent.content.startsWith('Error:')) {
      throw new Error('Dosya okunamadı')
    }
    
    const newContent = firstContent.content.replace(oldStr, newStr)
    await fsWrite(filePath, newContent)
    return true
  } catch (error: any) {
    throw new Error(`Dosya düzenleme hatası: ${error.message}`)
  }
}

/**
 * Dosya arama
 */
export async function fileSearch(
  pattern: string,
  maxResults: number = 100
): Promise<FileSearchResult[]> {
  try {
    const files = await vscode.workspace.findFiles(
      pattern,
      '**/node_modules/**',
      maxResults
    )
    
    return files.map(uri => ({
      path: uri.fsPath,
      type: 'file' as const
    }))
  } catch (error: any) {
    throw new Error(`Dosya arama hatası: ${error.message}`)
  }
}

/**
 * Klasör listeleme
 */
export async function listDirectory(
  dirPath: string,
  maxDepth: number = 1
): Promise<FileSearchResult[]> {
  try {
    const uri = vscode.Uri.file(dirPath)
    const entries = await vscode.workspace.fs.readDirectory(uri)
    
    const results: FileSearchResult[] = []
    
    for (const [name, type] of entries) {
      const fullPath = path.join(dirPath, name)
      results.push({
        path: fullPath,
        type: type === vscode.FileType.Directory ? 'directory' : 'file'
      })
      
      // Recursive for subdirectories
      if (type === vscode.FileType.Directory && maxDepth > 1) {
        const subResults = await listDirectory(fullPath, maxDepth - 1)
        results.push(...subResults)
      }
    }
    
    return results
  } catch (error: any) {
    throw new Error(`Klasör listeleme hatası: ${error.message}`)
  }
}

/**
 * Aktif dosyayı oku
 */
export async function readActiveFile(): Promise<FileContent | null> {
  const editor = vscode.window.activeTextEditor
  if (!editor) {
    return null
  }
  
  return {
    path: editor.document.uri.fsPath,
    content: editor.document.getText()
  }
}

/**
 * Workspace root'u al
 */
export function getWorkspaceRoot(): string | undefined {
  const folders = vscode.workspace.workspaceFolders
  return folders && folders.length > 0 ? folders[0].uri.fsPath : undefined
}

/**
 * Dosya silme
 */
export async function fsDelete(filePath: string): Promise<boolean> {
  try {
    const uri = vscode.Uri.file(filePath)
    await vscode.workspace.fs.delete(uri, { recursive: false })
    return true
  } catch (error: any) {
    throw new Error(`Dosya silme hatası: ${error.message}`)
  }
}

/**
 * Dosya/dizin var mı kontrol et
 */
export async function fsExists(filePath: string): Promise<boolean> {
  try {
    const uri = vscode.Uri.file(filePath)
    await vscode.workspace.fs.stat(uri)
    return true
  } catch {
    return false
  }
}
