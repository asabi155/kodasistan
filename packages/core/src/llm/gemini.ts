import { GoogleGenerativeAI } from '@google/generative-ai';
import { BaseLLM } from './base';
import { Message, LLMConfig, CompletionOptions } from './types';

export class GeminiClient extends BaseLLM {
  private genAI: GoogleGenerativeAI;

  constructor(config: LLMConfig) {
    super(config);
    if (!config.geminiApiKey) {
      throw new Error('Gemini için geminiApiKey belirtilmelidir.');
    }
    this.genAI = new GoogleGenerativeAI(config.geminiApiKey);
    this.model = config.geminiModel || 'gemini-2.5-flash';
  }

  public async *streamChat(messages: Message[], _signal: AbortSignal, options?: CompletionOptions): AsyncGenerator<string> {
    try {
      const model = this.genAI.getGenerativeModel({ model: options?.model || this.model });
      
      // Gemini formatına dönüştür: 'system' mesajlarını ilk 'user' mesajına ekle
      const contents = this.convertMessagesToGeminiFormat(messages);

      const request: any = { contents };

      // Eğer araçlar (tools) varsa, isteğe ekle
      if (options?.tools && options.tools.length > 0) {
        request.tools = options.tools;
      }

      const result = await model.generateContentStream(request);
      
      for await (const chunk of result.stream) {
        // Metin yanıtını işle
        const text = chunk.text();
        if (text) {
          yield text;
        }

        // Araç çağrılarını işle (eğer varsa)
        const functionCalls = chunk.functionCalls();
        if (functionCalls && functionCalls.length > 0 && Array.isArray(functionCalls)) {
          for (const call of functionCalls) {
            const toolCall = {
              tool: call.name,
              params: call.args,
            };
            yield `<tool_code>${JSON.stringify(toolCall)}</tool_code>`;
          }
        }
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        throw error;
      }
      throw new Error(`Gemini akış hatası: ${error.message}`);
    }
  }

  private convertMessagesToGeminiFormat(messages: Message[]): any[] {
    const geminiContents: any[] = [];
    let systemMessageContent: string | undefined;

    // Sistem mesajını ayır
    const filteredMessages = messages.filter(m => {
      if (m.role === 'system') {
        systemMessageContent = m.content;
        return false;
      }
      return true;
    });

    // Sistem mesajını ilk kullanıcı mesajına ekle
    if (systemMessageContent && filteredMessages.length > 0 && filteredMessages[0]?.role === 'user') {
      filteredMessages[0].content = `System: ${systemMessageContent}\n\n${filteredMessages[0].content}`;
    } else if (systemMessageContent) {
      // Eğer ilk mesaj user değilse veya hiç mesaj yoksa, yeni bir user mesajı olarak ekle
      geminiContents.push({
        role: 'user',
        parts: [{ text: `System: ${systemMessageContent}` }]
      });
    }

    // Diğer mesajları dönüştür
    for (const msg of filteredMessages) {
      if (msg.role === 'tool') {
        // Tool sonuçlarını Gemini'nin FunctionResponse formatına dönüştür
        geminiContents.push({
          role: 'function',
          functionResponse: {
            name: msg.name,
            response: {
              content: msg.content,
            },
          },
        });
      } else {
        geminiContents.push({
          role: msg.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: msg.content }]
        });
      }
    }

    return geminiContents;
  }
}
