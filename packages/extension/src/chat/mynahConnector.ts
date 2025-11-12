import { LLMManager } from '../../../core/src/llm/manager'
import { AgentManager } from '../agents/manager'
import { MynahErrorHandler } from './errorHandler'

export interface ChatMessage {
  type: 'prompt' | 'answer' | 'answer_stream' | 'system_prompt'
  body?: string
  messageId?: string
  canBeVoted?: boolean
  followUp?: any
  buttons?: any[]
}

export class MynahConnector {
  private agentManager: AgentManager

  constructor(private llm: LLMManager) {
    this.agentManager = new AgentManager(llm)
  }

  async handleChatPrompt(prompt: string, tabId: string): Promise<ChatMessage> {
    try {
      MynahErrorHandler.logInfo(`Chat prompt received: ${prompt.substring(0, 50)}...`)
      let response: string

      if (prompt.startsWith('/')) {
        // Agent komutları
        response = await this.agentManager.executeCommand(prompt, '')
        MynahErrorHandler.logInfo('Agent command executed successfully')
      } else {
        // Normal chat
        response = await this.llm.chat([{ role: 'user', content: prompt }])
        MynahErrorHandler.logInfo('LLM chat completed successfully')
      }

      return {
        type: 'answer',
        body: response,
        canBeVoted: true,
        messageId: this.generateMessageId()
      }
    } catch (error: any) {
      const errorMessage = MynahErrorHandler.handleError(error, 'handleChatPrompt')
      return {
        type: 'answer',
        body: `❌ ${errorMessage}`,
        canBeVoted: false,
        messageId: this.generateMessageId()
      }
    }
  }

  async *handleChatPromptStream(prompt: string, tabId: string): AsyncGenerator<string> {
    try {
      MynahErrorHandler.logInfo(`Chat prompt stream received: ${prompt.substring(0, 50)}...`)
      
      if (prompt.startsWith('/')) {
        // Agent komutları için streaming
        yield* this.agentManager.executeCommandStream(prompt, '')
      } else {
        // Normal chat streaming
        yield* this.llm.stream([{ role: 'user', content: prompt }])
      }
      
      MynahErrorHandler.logInfo('Stream completed successfully')
    } catch (error: any) {
      const errorMessage = MynahErrorHandler.handleError(error, 'handleChatPromptStream')
      yield `❌ ${errorMessage}`
    }
  }

  async handleFollowUp(followUpId: string, tabId: string): Promise<ChatMessage | null> {
    // Follow-up işlemleri
    switch (followUpId) {
      case 'explain-more':
        return {
          type: 'answer',
          body: 'Daha detaylı açıklama...',
          messageId: this.generateMessageId()
        }
      default:
        return null
    }
  }

  async handleCodeAction(action: string, code: string, tabId: string): Promise<void> {
    // Kod aksiyonları (kopyala, ekle, vs.)
    switch (action) {
      case 'copy':
        // VS Code clipboard API kullan
        break
      case 'insert':
        // VS Code editor API kullan
        break
    }
  }

  private generateMessageId(): string {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  getWelcomeMessage(): ChatMessage {
    return {
      type: 'answer',
      body: `# 🤖 KodAsistan'a Hoş Geldiniz!

Ben size kod geliştirmede yardımcı olan AI asistanınızım.

## 🚀 Neler Yapabilirim?

### Agent Komutları:
- \`/dev\` - Kod geliştirme ve yazma
- \`/test\` - Unit test yazma
- \`/review\` - Kod inceleme ve analiz
- \`/doc\` - Dokümantasyon oluşturma
- \`/fix\` - Hata düzeltme

### Genel Özellikler:
- 💬 Sohbet edebilirsiniz
- 🔍 Kod analizi yapabilirim
- 📝 Açıklama verebilirim
- 🛠️ Çözüm önerebilirim

**Başlamak için bir soru sorun veya komut kullanın!**`,
      messageId: this.generateMessageId(),
      followUp: [
        {
          type: 'DevExamples',
          pillText: 'Kod örnekleri',
          prompt: '/dev Basit bir React component örneği yaz'
        },
        {
          type: 'TestExamples', 
          pillText: 'Test örnekleri',
          prompt: '/test Bu fonksiyon için test yaz'
        },
        {
          type: 'Help',
          pillText: 'Yardım',
          prompt: 'Hangi komutları kullanabilirim?'
        }
      ]
    }
  }
}