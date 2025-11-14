import { ILLM, Message, LLMConfig, CompletionOptions } from './types';
import { withExponentialBackoff } from '../utils/retry';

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
    const abortController = new globalThis.AbortController();
    const chunks: string[] = [];
    
    try {
      for await (const chunk of this.streamChat(messages, abortController.signal, options)) {
        chunks.push(chunk);
      }
      return chunks.join('');
    } catch (error) {
      abortController.abort();
      throw error;
    }
  }

  /**
   * Modelleri listeleme yeteneği (isteğe bağlı).
   * Her LLM sağlayıcısı kendi implementasyonunu sağlayabilir.
   */
  public async listModels?(): Promise<string[]>;

  /**
   * Bir metin parçasının yaklaşık token sayısını tahmin eder.
   * Modeller arasında farklılık gösterebilir, bu basit bir tahmindir.
   */
  protected countTokens(text: string): number {
    if (!text || typeof text !== 'string') return 0;
    // Basit bir tahmin: 4 karaktere 1 token
    return Math.ceil(text.length / 4);
  }

  /**
   * Mesaj listesini LLM'in bağlam penceresine sığacak şekilde hazırlar.
   * En eski mesajları düşürerek veya kırparak bağlamı yönetir.
   */
  protected prepareMessagesForLLM(messages: Message[], maxResponseTokens: number = 1000): Message[] {
    const compiledMessages: Message[] = [];
    let totalTokens = 0;

    // Sistem mesajını her zaman dahil et
    const systemMessage = messages.find(msg => msg.role === 'system');
    if (systemMessage) {
      compiledMessages.push(systemMessage);
      totalTokens += this.countTokens(systemMessage.content);
    }

    // En yeni mesajlardan başlayarak bağlam penceresine sığdır
    for (let i = messages.length - 1; i >= 0; i--) {
      const msg = messages[i];
      if (!msg || msg.role === 'system') continue;

      const msgTokens = this.countTokens(msg.content);

      // Bağlam penceresi limitini aşarsa döngüyü kır
      // maxResponseTokens, LLM'in yanıtı için ayrılan alanı temsil eder.
      if (totalTokens + msgTokens > this.contextLength - maxResponseTokens) {
        break;
      }

      compiledMessages.unshift(msg); // Mesajları başa ekle (kronolojik sıra)
      totalTokens += msgTokens;
    }

    return compiledMessages;
  }

  /**
   * LLM API çağrıları için fetch metodunu sarmalar.
   * Hata yönetimi ve yeniden deneme mantığı burada eklendi.
   */
  protected async fetch(url: string, init?: RequestInit): Promise<Response> {
    // URL güvenlik kontrolü
    this.validateUrl(url);
    
    return withExponentialBackoff(async () => {
      try {
        const response = await fetch(url, init);
        if (!response.ok) {
          await response.text().catch(() => 'Bilinmeyen hata');
          throw new Error(`API isteği başarısız: ${response.status} ${response.statusText}`);
        }
        return response;
      } catch (error) {
        if (error instanceof TypeError) {
          throw new Error('Ağ bağlantısı hatası');
        }
        throw error;
      }
    });
  }

  /**
   * URL güvenlik doğrulaması
   */
  private validateUrl(url: string): void {
    try {
      const parsedUrl = new URL(url);
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        throw new Error('Geçersiz protokol');
      }
    } catch (error) {
      throw new Error(`Geçersiz URL: ${error instanceof Error ? error.message : 'Bilinmeyen hata'}`);
    }
  }
}
