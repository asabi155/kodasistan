import { LLMManager } from '../../../../core/src/llm/manager'
import { Message } from '../types'
import { ToolExecutor } from '../../../../core/src/tools/toolExecutor'

export class StreamHandler {
  private readonly toolExecutor = new ToolExecutor()
  
  private readonly systemMessage: Message = {
    role: 'system',
    content: `Sen Türkçe konuşan bir AI kod asistanısın. SADECE Türkçe yanıt ver. Tüm açıklamalar, yorumlar ve mesajlar Türkçe olmalıdır.

ÖNEML İ: Dosya okuma/yazma işlemleri için MUTLAKA araçları kullan. Asla varsayımda bulunma.

${this.toolExecutor.getToolDescriptions()}

ARAÇ KULLANIM KURALLARI:
1. MUTLAKA <tool_code> tag'i kullan
2. Params olmayan araçlar için params boş bırakabilirsin: {"tool": "getWorkspaceRoot"}
3. Relative path kullan (README.md, src/file.ts gibi)
4. Birden fazla araç çağrısı yapabilirsin

ÖRNEK:
<tool_code>{"tool": "fsRead", "params": {"paths": ["README.md"]}}</tool_code>
<tool_code>{"tool": "getWorkspaceRoot"}</tool_code>`,
    timestamp: Date.now()
  }

  constructor(private llm: LLMManager) {}
  
  async *streamResponse(messages: Message[]): AsyncGenerator<string> {
    const messagesWithSystem = [this.systemMessage, ...messages]
    let fullResponse = ''
    
    for await (const chunk of this.llm.stream(messagesWithSystem)) {
      fullResponse += chunk
      yield chunk
    }
    
    // Tool calls varsa çalıştır
    const toolCalls = this.toolExecutor.parseToolCalls(fullResponse)
    if (toolCalls.length > 0) {
      for (const toolCall of toolCalls) {
        const result = await this.toolExecutor.execute(toolCall)
        const formatted = this.formatToolResult(toolCall.tool, result)
        yield `\n\n${formatted}`
      }
    }
  }
  
  private formatToolResult(toolName: string, result: any): string {
    if (!result.success) {
      return `❌ ${toolName} hatası: ${result.error}`
    }
    
    const data = result.data
    
    // fsRead formatı
    if (toolName === 'fsRead' && Array.isArray(data)) {
      const files = data.map(f => f.path.split('\\').pop() || f.path)
      return `${files.length} file${files.length > 1 ? 's' : ''} read: ${files.join(', ')}`
    }
    
    // listDirectory formatı
    if (toolName === 'listDirectory' && Array.isArray(data)) {
      const dirs = data.filter(d => d.type === 'directory').length
      const files = data.filter(d => d.type === 'file').length
      return `${dirs} director${dirs !== 1 ? 'ies' : 'y'} listed, ${files} file${files !== 1 ? 's' : ''}`
    }
    
    // fileSearch formatı
    if (toolName === 'fileSearch' && Array.isArray(data)) {
      return `${data.length} result${data.length !== 1 ? 's' : ''} found`
    }
    
    // fsWrite/fsReplace formatı
    if ((toolName === 'fsWrite' || toolName === 'fsReplace') && data === true) {
      return `✅ ${toolName} başarılı`
    }
    
    // executeBash formatı
    if (toolName === 'executeBash' && data?.stdout) {
      return `Command executed:\n${data.stdout.substring(0, 200)}${data.stdout.length > 200 ? '...' : ''}`
    }
    
    // Varsayılan
    return `✅ ${toolName} başarılı`
  }
  
  async getResponse(messages: Message[]): Promise<string> {
    const messagesWithSystem = [this.systemMessage, ...messages]
    return await this.llm.chat(messagesWithSystem)
  }
}
