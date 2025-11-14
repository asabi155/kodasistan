import { AbortController } from 'node-abort-controller'; // Node.js ortamı için
import { ILLM, Message, LLMConfig, CompletionOptions } from './types';

/**
 * Tüm LLM sağlayıcıları için temel soyut sınıf.
 * Ortak özellikleri ve metotları tanımlar.
 */
export abstract class BaseLLM implements ILLM {
  public model: string;
  public contextLength: number;
  protected config: LLMConfig;

  constructor(config: LLMConfig) {
    this.config = config;
    this.model = config.ollamaModel || config.geminiModel || 'unknown';
    this.contextLength = config.contextLength || 4096; // Varsayılan bağlam uzunluğu
  }

  /**
   * Chat tamamlama akışını (streaming) sağlar.
   * Her LLM sağlayıcısı kendi implementasyonunu sağlamalıdır.
   */
  public abstract streamChat(messages: Message[], signal: AbortSignal, options?: CompletionOptions): AsyncGenerator<string>;

  /**
   * Chat tamamlama işlemini (non-streaming) sağlar.
   * Varsayılan olarak streamChat'i kullanarak implemente edilmiştir.
   */
  public async chat(messages: Message[], options?: CompletionOptions): Promise<string> {
    let fullResponse = '';
    const abortController = new AbortController();
    for await (const chunk of this.streamChat(messages, abortController.signal, options)) {
      fullResponse += chunk;
    }
    return fullResponse;
  }

  /**
   * Modelleri listeleme yeteneği (isteğe bağlı).
   * Her LLM sağlayıcısı kendi implementasyonunu sağlayabilir.
   */
  public async listModels?(): Promise<string[]>;

  /**
   * LLM API çağrıları için fetch metodunu sarmalar.
   * Hata yönetimi ve yeniden deneme mantığı burada eklenebilir.
   */
  protected async fetch(url: string, init?: RequestInit): Promise<Response> {
    // TODO: Hata yönetimi ve yeniden deneme (exponential backoff) mantığı eklenecek.
    const response = await fetch(url, init);
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`API isteği başarısız oldu: ${response.status} ${response.statusText} - ${errorText}`);
    }
    return response;
  }
}
