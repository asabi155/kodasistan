import * as vscode from 'vscode';
import { toolRegistry } from './registry';
import { ToolCall, ToolResult } from './types';

export class ToolExecutor {
  /**
   * LLM'den gelen bir araç çağrısını güvenli bir şekilde çalıştırır.
   */
  public async execute(toolCall: ToolCall): Promise<ToolResult> {
    const { tool: toolName, params } = toolCall;
    const toolDefinition = toolRegistry[toolName];

    if (!toolDefinition) {
      return { success: false, error: `Bilinmeyen araç: ${toolName}` };
    }

    // GÜVENLİK KONTROLÜ: Tehlikeli araçlar için kullanıcı onayı al.
    if (toolDefinition.isDangerous) {
      const userResponse = await vscode.window.showWarningMessage(
        `KodAsistan, tehlikeli bir işlem yapmak istiyor: "${toolName}". Onaylıyor musunuz?`,
        { modal: true },
        'Onayla'
      );

      if (userResponse !== 'Onayla') {
        return { success: false, error: 'Kullanıcı işlemi reddetti.' };
      }
    }

    try {
      const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
      
      // Params yoksa boş obje kullan
      const safeParams = params || {};
      
      // Path parametrelerini workspace root'a göre çöz
      if (workspaceRoot && safeParams.paths) {
        safeParams.paths = safeParams.paths.map((p: string) => 
          p.startsWith('/') || p.includes(':') ? p : `${workspaceRoot}\\${p}`
        );
      }
      if (workspaceRoot && safeParams.filePath && !safeParams.filePath.includes(':')) {
        safeParams.filePath = `${workspaceRoot}\\${safeParams.filePath}`;
      }
      if (workspaceRoot && safeParams.dirPath && !safeParams.dirPath.includes(':')) {
        safeParams.dirPath = `${workspaceRoot}\\${safeParams.dirPath}`;
      }
      
      const result = await toolDefinition.function(...Object.values(safeParams));
      return { success: true, data: result };
    } catch (error: any) {
      return { success: false, error: `Araç (${toolName}) çalıştırılırken hata: ${error.message}` };
    }
  }

  /**
   * LLM'e gönderilecek araç açıklamalarını oluşturur.
   */
  public getToolDescriptions(): string {
    let descriptions = 'Kullanabileceğin araçlar:\n';
    for (const toolName in toolRegistry) {
      const tool = toolRegistry[toolName];
      // Fonksiyonun parametre isimlerini al (basit bir yöntem)
      const paramNames = this.getParamNames(tool.function);
      descriptions += `- ${toolName}(${paramNames.join(', ')}): ${tool.description}\n`;
    }
    return descriptions;
  }

  /**
   * LLM'in yanıtından araç çağırma komutlarını ayıklar.
   */
  public parseToolCalls(response: string): ToolCall[] {
    const toolCalls: ToolCall[] = [];
    
    // XML-style tags: <tool_code>{"tool": "fsWrite", "params": {"path": "...", "content": "..."}}</tool_code>
    const xmlPattern = /<tool_code>([\s\S]*?)<\/tool_code>/g;
    let xmlMatch;
    while ((xmlMatch = xmlPattern.exec(response)) !== null) {
      try {
        const jsonContent = xmlMatch[1].trim();
        const parsed = JSON.parse(jsonContent);
        
        if (parsed.tool) {
          toolCalls.push({
            tool: parsed.tool,
            params: parsed.params || {},
          });
        }
      } catch (e) {
        console.error('Araç JSON parse hatası:', e);
      }
    }
    return toolCalls;
  }

  /**
   * Bir fonksiyonun parametre isimlerini string olarak döndürür (yardımcı fonksiyon).
   */
  private getParamNames(func: Function): string[] {
    const funcStr = func.toString().replace(/(\/\/.*$)|(\/\*[\s\S]*?\*\/)/mg, '');
    const result = funcStr.slice(funcStr.indexOf('(') + 1, funcStr.indexOf(')')).match(/([^\s,]+)/g);
    return result === null ? [] : result;
  }
}
