import { LLMManager } from '../../../core/src/llm/manager';
import { Message } from '../../../core/src/llm/types';
import { ToolExecutor } from '../../../core/src/tools/toolExecutor';

export abstract class BaseAgent {
  protected toolExecutor: ToolExecutor;
  private approvalCallback?: (toolName: string, params: any) => Promise<boolean>;
  private readonly maxIterations = 3;
  private readonly maxToolResultSize = 51200; // 50KB

  constructor(protected llm: LLMManager, approvalCallback?: (toolName: string, params: any) => Promise<boolean>) {
    this.toolExecutor = new ToolExecutor();
    this.approvalCallback = approvalCallback;
  }

  /**
   * Güvenli loglama - hassas bilgileri filtreler
   */
  protected safeLog(message: string, data?: any): void {
    if (process.env.NODE_ENV === 'development') {
      if (data !== undefined) {
        // Hassas bilgileri filtrele
        const safeData = typeof data === 'string' && data.length > 1000 
          ? `[${data.length} karakter]` 
          : data;
        console.log(message, safeData);
      } else {
        console.log(message);
      }
    }
  }

  abstract getSystemPrompt(): string;
  abstract getName(): string;

  async *executeStream(userPrompt: string, context?: string, signal?: AbortSignal): AsyncGenerator<string> {
    const languageInstruction = 'ÖNEMLİ: SADECE TÜRKÇE YANIT VER. Tüm açıklamalar, yorumlar ve mesajlar Türkçe olmalıdır.';
    const toolUsageInstruction = `Araçları kullanmak için, şu formatta bir XML etiketi kullan: <tool_code>{"tool": "araç_adı", "params": {"parametre_adı": "değer"}}</tool_code>. Örneğin, bir dosyayı okumak için: <tool_code>{"tool": "fsRead", "params": {"paths": ["/path/to/file.ts"]}}</tool_code>`;

    const messages: Message[] = [
      {
        role: 'system',
        content: `${languageInstruction}\n\n${this.getSystemPrompt()}\n\n${toolUsageInstruction}\n\n${this.toolExecutor.getToolDescriptions()}`,
      },
    ];

    if (context) {
      messages.push({
        role: 'user',
        content: `Context:\n${context}\n\nRequest: ${userPrompt}`,
      });
    } else {
      messages.push({
        role: 'user',
        content: userPrompt,
      });
    }

    try {
      let iteration = 0;
      
      while (iteration < this.maxIterations) {
        if (signal?.aborted) {
          yield '\n\n⚠️ İşlem iptal edildi\n';
          return;
        }

        const chunks: string[] = [];
        for await (const chunk of this.llm.stream(messages)) {
          if (signal?.aborted) {
            yield '\n\n⚠️ İşlem iptal edildi\n';
            return;
          }
          chunks.push(chunk);
          yield chunk;
        }

        const fullResponse = chunks.join('');
        const toolCalls = this.toolExecutor.parseToolCalls(fullResponse);
        this.safeLog('[BaseAgent] Tool calls:', toolCalls.length);

        if (toolCalls.length === 0) {
          break;
        }

        iteration++;
        if (iteration >= this.maxIterations) {
          yield '\n\n⚠️ Maksimum iterasyon sayısına ulaşıldı\n';
          break;
        }

        const toolResults = await this.executeTools(toolCalls, signal);
        
        if (toolResults.hasResults) {
          yield '\n\n';
          messages.push({ role: 'assistant', content: fullResponse });
          messages.push({ role: 'user', content: `Araç sonuçları:\n${toolResults.formatted}\n\nŞimdi bu bilgileri kullanarak kullanıcıya nihai yanıtı ver.` });
        } else {
          break;
        }
      }
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : 'Bilinmeyen hata';
      this.safeLog('[BaseAgent] Stream error:', errorMsg);
      yield `\n\n❌ Hata: ${errorMsg}`;
    }
  }

  private async executeTools(toolCalls: any[], signal?: AbortSignal): Promise<{ hasResults: boolean; formatted: string }> {
    let formatted = '';
    let hasResults = false;
    const total = toolCalls.length;

    for (let i = 0; i < toolCalls.length; i++) {
      const toolCall = toolCalls[i];
      
      if (signal?.aborted) {
        formatted += '\n\n⚠️ Araç çalıştırma iptal edildi\n';
        break;
      }

      formatted += `\n\n🔧 Araçlar çalıştırılıyor... (${i + 1}/${total})\n`;

      try {
        if (this.approvalCallback) {
          const approved = await this.approvalCallback(toolCall.tool, toolCall.params);
          if (!approved) {
            formatted += `**${toolCall.tool}** ⚠️ Kullanıcı tarafından reddedildi\n`;
            continue;
          }
        }

        const result = await this.toolExecutor.execute(toolCall, this.approvalCallback);
        
        if (result.success) {
          formatted += this.formatToolResult(toolCall.tool, result.data);
          hasResults = true;
        } else {
          formatted += this.formatToolError(toolCall.tool, result.error);
        }
      } catch (error) {
        formatted += this.formatToolError(toolCall.tool, error);
        this.safeLog(`Tool error: ${toolCall.tool}`, error instanceof Error ? error.message : 'Bilinmeyen hata');
      }
    }

    return { hasResults, formatted };
  }

  private formatToolResult(toolName: string, data: any): string {
    let formatted = `**${toolName}** ✓\n`;

    if (toolName === 'fsRead' && Array.isArray(data)) {
      data.forEach(file => {
        const lines = file.content.split('\n').length;
        const preview = file.content.substring(0, 3000);
        formatted += `\n### ${file.path} (${lines} satır)\n\`\`\`\n${preview}${file.content.length > 3000 ? '\n...' : ''}\n\`\`\`\n`;
      });
    } else if (toolName === 'listDirectory' && Array.isArray(data)) {
      formatted += `${data.length} öğe listelendi\n`;
    } else if (toolName === 'fileSearch' && Array.isArray(data)) {
      formatted += `${data.length} sonuç bulundu\n`;
    } else if (typeof data === 'string') {
      const preview = data.length > this.maxToolResultSize ? data.substring(0, this.maxToolResultSize) + '...' : data;
      formatted += `${preview}\n`;
    } else {
      formatted += `Başarılı\n`;
    }

    return formatted;
  }

  private formatToolError(toolName: string, error: any): string {
    const errorMsg = error instanceof Error ? error.message : String(error || 'Bilinmeyen hata');
    
    // Kullanıcı dostu hata mesajları
    const friendlyErrors: Record<string, string> = {
      'ENOENT': 'Dosya veya klasör bulunamadı',
      'EACCES': 'Erişim izni reddedildi',
      'EISDIR': 'Bu bir klasör, dosya bekleniyor',
      'ENOTDIR': 'Bu bir dosya, klasör bekleniyor',
      'EEXIST': 'Dosya veya klasör zaten mevcut',
      'Command not found': 'Komut bulunamadı',
      'Invalid regex': 'Geçersiz regex pattern',
    };

    let friendlyMsg = errorMsg;
    for (const [key, value] of Object.entries(friendlyErrors)) {
      if (errorMsg.includes(key)) {
        friendlyMsg = value;
        break;
      }
    }

    return `**${toolName}** ❌ ${friendlyMsg}\n`;
  }

  /**
   * Non-streaming execute metodu - performans için optimize edildi
   */
  async execute(userPrompt: string, context?: string, signal?: AbortSignal): Promise<string> {
    const chunks: string[] = [];
    
    try {
      for await (const chunk of this.executeStream(userPrompt, context, signal)) {
        chunks.push(chunk);
      }
      return chunks.join('');
    } catch (error) {
      this.safeLog('Execute error:', error instanceof Error ? error.message : 'Bilinmeyen hata');
      throw error;
    }
  }
}
