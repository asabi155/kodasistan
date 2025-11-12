// LLM Types
export interface Message {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface LLMConfig {
  provider: 'ollama' | 'gemini'
  ollamaUrl?: string
  ollamaModel?: string
  geminiApiKey?: string
}

export interface LLMProvider {
  name: string
  chat(messages: Message[]): Promise<string>
  stream?(messages: Message[]): AsyncGenerator<string>
}

export interface LLMResponse {
  content: string
  model?: string
  usage?: {
    promptTokens: number
    completionTokens: number
    totalTokens: number
  }
}
