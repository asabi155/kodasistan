// LLM Types

/**
 * LLM'e gönderilecek mesaj yapısı.
 */
export interface Message {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  name?: string; // Tool mesajları için
}

/**
 * LLM yapılandırma seçenekleri.
 */
export interface LLMConfig {
  provider: 'ollama' | 'gemini';
  ollamaUrl?: string;
  ollamaModel?: string;
  geminiApiKey?: string;
  geminiModel?: string;
  contextLength?: number; // Bağlam penceresi uzunluğu
}

/**
 * LLM'den dönen yanıt yapısı.
 */
export interface LLMResponse {
  content: string;
  model?: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

/**
 * Tamamlama (completion) seçenekleri.
 */
export interface CompletionOptions {
  model?: string;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  stream?: boolean;
  stop?: string[];
  tools?: any[]; // LLM'in yerel araç çağırma yetenekleri için
}

/**
 * LLM sağlayıcısının temel arayüzü.
 */
export interface ILLM {
  model: string;
  contextLength: number;
  streamChat(messages: Message[], signal: AbortSignal, options?: CompletionOptions): AsyncGenerator<string>;
  chat(messages: Message[], options?: CompletionOptions): Promise<string>;
  listModels?(): Promise<string[]>; // Modelleri listeleme yeteneği
}
