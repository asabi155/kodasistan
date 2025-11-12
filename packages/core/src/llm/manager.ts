import { LLMProvider, LLMConfig, Message } from './types'
import { OllamaClient } from './ollama'
import { GeminiClient } from './gemini'

export class LLMManager {
  public client: LLMProvider

  constructor(config: LLMConfig) {
    if (config.provider === 'ollama') {
      this.client = new OllamaClient(
        config.ollamaUrl || 'http://localhost:11434',
        config.ollamaModel || 'codellama'
      )
    } else if (config.provider === 'gemini') {
      if (!config.geminiApiKey) {
        throw new Error('Gemini API key gerekli')
      }
      this.client = new GeminiClient(config.geminiApiKey)
    } else {
      throw new Error(`Bilinmeyen provider: ${config.provider}`)
    }
  }

  async chat(messages: Message[]): Promise<string> {
    return await this.client.chat(messages)
  }

  async *stream(messages: Message[]): AsyncGenerator<string> {
    if (this.client.stream) {
      yield* this.client.stream(messages)
    } else {
      const response = await this.client.chat(messages)
      yield response
    }
  }

  getProviderName(): string {
    return this.client.name
  }

  async listModels(): Promise<string[]> {
    if (this.client instanceof OllamaClient) {
      return await this.client.listModels()
    }
    return []
  }
}
