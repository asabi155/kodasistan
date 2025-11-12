import { GoogleGenerativeAI } from '@google/generative-ai'
import { LLMProvider, Message } from './types'

export class GeminiClient implements LLMProvider {
  name = 'gemini'
  private genAI: GoogleGenerativeAI

  constructor(apiKey: string) {
    this.genAI = new GoogleGenerativeAI(apiKey)
  }

  async chat(messages: Message[]): Promise<string> {
    try {
      const model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-pro' })
      
      // Convert messages to Gemini format
      const contents = messages
        .filter(m => m.role !== 'system')
        .map(m => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }]
        }))

      // Add system message as first user message if exists
      const systemMsg = messages.find(m => m.role === 'system')
      if (systemMsg) {
        contents.unshift({
          role: 'user',
          parts: [{ text: `System: ${systemMsg.content}` }]
        })
      }

      const result = await model.generateContent({ contents })
      return result.response.text()
    } catch (error: any) {
      throw new Error(`Gemini error: ${error.message}`)
    }
  }

  async *stream(messages: Message[]): AsyncGenerator<string> {
    try {
      const model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-pro' })
      
      const contents = messages
        .filter(m => m.role !== 'system')
        .map(m => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [{ text: m.content }]
        }))

      const systemMsg = messages.find(m => m.role === 'system')
      if (systemMsg) {
        contents.unshift({
          role: 'user',
          parts: [{ text: `System: ${systemMsg.content}` }]
        })
      }

      const result = await model.generateContentStream({ contents })
      
      for await (const chunk of result.stream) {
        const text = chunk.text()
        if (text) {
          yield text
        }
      }
    } catch (error: any) {
      throw new Error(`Gemini stream error: ${error.message}`)
    }
  }
}
