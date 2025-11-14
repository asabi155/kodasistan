import { ILLM, LLMConfig, Message } from './types';
import { OllamaClient } from './ollama';
import { GeminiClient } from './gemini';

export class LLMManager {
  private _client: ILLM;
  private config: LLMConfig;

  constructor(config: LLMConfig) {
    this.config = config;
    this._client = this.createClient(config);
  }

  private createClient(config: LLMConfig): ILLM {
    switch (config.provider) {
      case 'ollama':
        return new OllamaClient(config);
      case 'gemini':
        return new GeminiClient(config);
      default:
        throw new Error(`Bilinmeyen LLM sağlayıcısı: ${config.provider}`);
    }
  }

  public get client(): ILLM {
    return this._client;
  }

  // LLMManager'ın kendisi artık LLM çağrılarını doğrudan yapmayacak,
  // bunun yerine _client üzerinden yönlendirecek.
  async chat(messages: Message[], _options?: { signal?: AbortSignal }): Promise<string> {
    try {
      return await this._client.chat(messages);
    } catch (error) {
      const err = error as Error;
      throw new Error(`${this.config.provider} hatası: ${err.message}`);
    }
  }

  async *stream(messages: Message[], options?: { signal?: AbortSignal }): AsyncGenerator<string> {
    const signal = options?.signal || new AbortController().signal;
    try {
      yield* this._client.streamChat(messages, signal);
    } catch (error) {
      const err = error as Error;
      if (err.name === 'AbortError') throw err;
      throw new Error(`${this.config.provider} stream hatası: ${err.message}`);
    }
  }

  getProviderName(): string {
    // Bu metod artık doğrudan client'ın adını döndürmek yerine config'den alabiliriz.
    return this.config.provider;
  }

  async listModels(): Promise<string[]> {
    if (!this._client.listModels) {
      console.warn(`[LLM] ${this.config.provider} listModels desteklemiyor`);
      return [];
    }
    try {
      return await this._client.listModels();
    } catch (error) {
      console.error(`[LLM] Model listesi alınamadı:`, error);
      return [];
    }
  }

  updateConfig(config: LLMConfig): void {
    this.config = config;
    this._client = this.createClient(config);
  }
}
