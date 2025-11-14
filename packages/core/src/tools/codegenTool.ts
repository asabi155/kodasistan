import * as path from 'path'
import * as vscode from 'vscode'

interface CodegenParams {
  language: string
  template: string
  fileName: string
  directory: string
  variables?: Record<string, string>
}

/**
 * Gelişmiş kod üretim aracı
 * Belirtilen dil, şablon ve parametrelerle dosya oluşturur
 */
export async function codegen(params: CodegenParams): Promise<{success: boolean, filePath?: string, error?: string}> {
  try {
    // Şablondaki değişkenleri doldur
    let code = params.template
    if (params.variables) {
      for (const [key, value] of Object.entries(params.variables)) {
        code = code.replace(new RegExp(`{{${key}}}`, 'g'), value)
      }
    }
    // Dosya yolu
    const ext = params.language === 'typescript' ? 'ts' : params.language === 'javascript' ? 'js' : params.language
    const filePath = path.join(params.directory, params.fileName + '.' + ext)
    // Dosyayı yaz
    const uri = vscode.Uri.file(filePath)
    const buffer = Buffer.from(code, 'utf8')
    await vscode.workspace.fs.writeFile(uri, buffer)
    return { success: true, filePath }
  } catch (error: any) {
    return { success: false, error: error.message }
  }
}

export type { CodegenParams }
