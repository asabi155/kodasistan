import axios from 'axios'
import { LLMProvider, Message } from './types'

export class OllamaClient implements LLMProvider {
  name = 'ollama'
  public model: string

  constructor(
    private baseUrl: string = 'http://localhost:11434',
    model: string
  ) {
    this.model = model
  }

  async listModels(): Promise<string[]> {
    try {
      const response = await axios.get(`${this.baseUrl}/api/tags`)
      return response.data.models?.map((m: any) => m.name) || []
    } catch (error: any) {
      if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
        throw new Error('Ollama sunucusuyla bağlantı zaman aşımına uğradı. Lütfen Ollama arka plan servisinin çalıştığından ve doğru portun açık olduğundan emin olun.')
      }
      if (error.code === 'ECONNREFUSED' || error.message.includes('connect') || error.message.includes('ECONNREFUSED')) {
        throw new Error('Ollama sunucusuna ulaşılamadı. Lütfen Ollama servisinin başlatıldığını ve ağ bağlantınızın doğru olduğunu kontrol edin.')
      }
      console.error('Error listing Ollama models:', error)
      return []
    }
  }

  async chat(messages: Message[]): Promise<string> {
    try {
      const response = await axios.post(`${this.baseUrl}/api/chat`, {
        model: this.model,
        messages: messages,
        stream: false
      })
      
      if (response.data.error) {
        throw new Error(response.data.error)
      }
      
      return response.data.message.content
    } catch (error: any) {
      if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
        throw new Error('Ollama ile bağlantı zaman aşımına uğradı. Ollama servisi ve ağ bağlantısını kontrol edin.')
      }
      if (error.code === 'ECONNREFUSED' || error.message.includes('connect') || error.message.includes('ECONNREFUSED')) {
        throw new Error('Ollama sunucusuna ulaşılamadı. Lütfen Ollama servisinin çalıştığından ve doğru portun açık olduğundan emin olun.')
      }
      if (error.response?.data?.error) {
        throw new Error(`Ollama: ${error.response.data.error}`)
      }
      throw new Error(`Ollama: ${error.message}`)
    }
  }

  async *stream(messages: Message[]): AsyncGenerator<string> {
    const response = await axios({
      method: 'POST',
      url: `${this.baseUrl}/api/chat`,
      data: {
        model: this.model,
        messages: messages,
        stream: true
      },
      responseType: 'stream',
      timeout: 60000
    })

    let buffer = ''
    for await (const chunk of response.data) {
      buffer += chunk.toString()
      const lines = buffer.split('\n')
      buffer = lines.pop() || ''

      for (const line of lines) {
        if (!line.trim()) continue
        try {
          const json = JSON.parse(line)
          if (json.message?.content) {
            yield json.message.content
          }
        } catch {
          // Skip invalid JSON
        }
      }
    }
  }
}
