import { LLMManager } from './manager';
import { LLMConfig } from './types';
import { OllamaClient } from './ollama';
import { GeminiClient } from './gemini';

describe('LLMManager', () => {
  it('should create an OllamaClient when provider is ollama', () => {
    const config: LLMConfig = {
      provider: 'ollama',
      ollamaUrl: 'http://localhost:11434',
      ollamaModel: 'codellama',
      geminiApiKey: '',
    };
    const llmManager = new LLMManager(config);
    expect(llmManager.client).toBeInstanceOf(OllamaClient);
  });

  it('should create a GeminiClient when provider is gemini', () => {
    const config: LLMConfig = {
      provider: 'gemini',
      ollamaUrl: '',
      ollamaModel: '',
      geminiApiKey: 'test-api-key',
    };
    const llmManager = new LLMManager(config);
    expect(llmManager.client).toBeInstanceOf(GeminiClient);
  });

  it('should throw an error for an unsupported provider', () => {
    const config: any = {
      provider: 'unsupported',
    };
    expect(() => new LLMManager(config)).toThrow('Unsupported LLM provider: unsupported');
  });
});
