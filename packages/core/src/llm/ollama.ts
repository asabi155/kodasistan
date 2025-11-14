import { BaseLLM } from './base';
import { Message, LLMConfig, CompletionOptions } from './types';

export class OllamaClient extends BaseLLM {
  constructor(config: LLMConfig) {
    super(config);
    if (!config.ollamaUrl || !config.ollamaModel) {
      throw new Error('Ollama için ollamaUrl ve ollamaModel belirtilmelidir.');
    }
    this.model = config.ollamaModel;
  }

  public async listModels(): Promise<string[]> {
    try {
      const response = await this.fetch(`${this.config.ollamaUrl}/api/tags`);
      const data = await response.json() as any;
      return data.models?.map((m: any) => m.name) || [];
    } catch (error: any) {
      if (error.message.includes('ECONNREFUSED') || error.message.includes('Failed to fetch')) {
        throw new Error('Ollama sunucusuna ulaşılamadı. Lütfen Ollama servisinin başlatıldığını ve ağ bağlantınızı kontrol edin.');
      }
      throw new Error(`Ollama modelleri listelenirken hata: ${error.message}`);
    }
  }

  public async *streamChat(messages: Message[], signal: AbortSignal, options?: CompletionOptions): AsyncGenerator<string> {
    const ollamaMessages = messages.map(msg => ({
      role: msg.role,
      content: msg.content,
      name: msg.name,
    }));

    const chatOptions = {
      model: options?.model || this.model,
      messages: ollamaMessages,
      stream: true,
      options: {
        temperature: options?.temperature,
        top_p: options?.topP,
        num_predict: options?.maxTokens,
        stop: options?.stop,
      },
    };

    try {
      const response = await this.fetch(`${this.config.ollamaUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(chatOptions),
        signal,
      });

      let buffer = '';
      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Ollama akış yanıtı okunamadı.');
      }

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += new TextDecoder().decode(value);
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const json = JSON.parse(line);
            if (json.message?.content) {
              yield json.message.content;
            }
          } catch {
            // Geçersiz JSON satırlarını atla
          }
        }
      }
    } catch (error: any) {
      if (error.name === 'AbortError') {
        throw error; // İptal edilen istekleri yeniden fırlat
      }
      if (error.message.includes('ECONNREFUSED') || error.message.includes('Failed to fetch')) {
        throw new Error('Ollama sunucusuna ulaşılamadı. Lütfen Ollama servisinin başlatıldığını ve ağ bağlantınızı kontrol edin.');
      }
      throw new Error(`Ollama akış hatası: ${error.message}`);
    }
  }
}
