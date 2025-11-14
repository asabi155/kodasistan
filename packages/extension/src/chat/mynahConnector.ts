import * as vscode from 'vscode'
import { LLMManager } from '../../../core/src/llm/manager'
import { AgentManager } from '../agents/manager'
import { MynahErrorHandler } from './errorHandler'
import { ContextManager } from './features/ContextManager'

const COMMAND_PREFIX = '/'
const MESSAGE_ID_PREFIX = 'msg_'
const MAX_RETRY_ATTEMPTS = 3
const RETRY_DELAY_MS = 1000

export interface ChatMessage {
  type: 'prompt' | 'answer' | 'answer_stream' | 'system_prompt'
  body?: string
  messageId?: string
  canBeVoted?: boolean
  followUp?: FollowUpOption[]
  buttons?: MessageButton[]
}

export interface FollowUpOption {
  type: string
  pillText: string
  prompt: string
}

export interface MessageButton {
  id: string
  text: string
  icon?: string
}

interface MessageHistoryItem {
  role: 'user' | 'assistant'
  content: string
  timestamp: number
}

interface TabSession {
  history: MessageHistoryItem[]
  context: string
  abortController?: AbortController
}

export class MynahConnector {
  private agentManager: AgentManager
  private contextManager: ContextManager
  private sessions = new Map<string, TabSession>()
  private retryCount = new Map<string, number>()

  constructor(private llm: LLMManager, contextManager?: ContextManager) {
    this.agentManager = new AgentManager(llm)
    this.contextManager = contextManager || new ContextManager()
  }

  async handleChatPrompt(prompt: string, tabId: string): Promise<ChatMessage> {
    try {
      this.logPrompt(prompt)
      const session = this.getOrCreateSession(tabId)
      const contextStr = this.contextManager.getContextPromptString()
      
      let response: string
      const fullPrompt = this.buildFullPrompt(prompt, contextStr)

      if (prompt.startsWith(COMMAND_PREFIX)) {
        response = await this.executeAgentCommand(prompt, contextStr)
      } else {
        response = await this.executeChatWithRetry(session, fullPrompt)
      }

      this.addToHistory(session, 'user', prompt)
      this.addToHistory(session, 'assistant', response)

      return {
        type: 'answer',
        body: response,
        canBeVoted: true,
        messageId: this.generateMessageId(),
        followUp: this.generateFollowUps(prompt, response)
      }
    } catch (error: any) {
      return this.handleError(error, 'handleChatPrompt')
    }
  }

  async *handleChatPromptStream(prompt: string, tabId: string): AsyncGenerator<string> {
    const session = this.getOrCreateSession(tabId)
    
    try {
      this.abortPreviousRequest(session)
      session.abortController = new AbortController()
      
      this.logPrompt(prompt)
      const contextStr = this.contextManager.getContextPromptString()
      const fullPrompt = this.buildFullPrompt(prompt, contextStr)

      this.addToHistory(session, 'user', prompt)
      let fullResponse = ''

      if (prompt.startsWith(COMMAND_PREFIX)) {
        yield* this.streamAgentCommand(prompt, contextStr, session.abortController.signal)
      } else {
        yield* this.streamChatWithHistory(session, fullPrompt, session.abortController.signal)
      }

      for await (const chunk of this.getStreamChunks(prompt, contextStr, session.abortController.signal)) {
        if (session.abortController.signal.aborted) {
          yield '\n\n⚠️ İstek iptal edildi'
          return
        }
        fullResponse += chunk
        yield chunk
      }

      this.addToHistory(session, 'assistant', fullResponse)
      MynahErrorHandler.logInfo('Stream completed successfully')
    } catch (error: any) {
      if (error.name === 'AbortError') {
        yield '\n\n⚠️ İstek iptal edildi'
        return
      }
      const errorMessage = MynahErrorHandler.handleError(error, 'handleChatPromptStream')
      yield `\n\n❌ ${errorMessage}`
    } finally {
      session.abortController = undefined
    }
  }

  private async *getStreamChunks(prompt: string, context: string, signal: AbortSignal): AsyncGenerator<string> {
    if (prompt.startsWith(COMMAND_PREFIX)) {
      yield* this.agentManager.executeCommandStream(prompt, context)
    } else {
      const session = this.getOrCreateSession('default')
      const messages = this.buildMessagesWithHistory(session, prompt)
      yield* this.llm.stream(messages, { signal })
    }
  }

  async handleFollowUp(followUpId: string, _tabId: string): Promise<ChatMessage | null> {
    const session = this.getOrCreateSession(_tabId)
    
    try {
      let response: string
      
      switch (followUpId) {
        case 'explain-more':
          response = await this.executeFollowUp(session, 'Bunu daha detaylı açıklar mısın?')
          break
        case 'show-example':
          response = await this.executeFollowUp(session, 'Bir örnek gösterir misin?')
          break
        case 'simplify':
          response = await this.executeFollowUp(session, 'Daha basit bir şekilde açıklar mısın?')
          break
        case 'alternative':
          response = await this.executeFollowUp(session, 'Alternatif bir yaklaşım önerir misin?')
          break
        default:
          return null
      }

      this.addToHistory(session, 'assistant', response)

      return {
        type: 'answer',
        body: response,
        messageId: this.generateMessageId(),
        canBeVoted: true,
        followUp: this.generateFollowUps('', response)
      }
    } catch (error: any) {
      return this.handleError(error, 'handleFollowUp')
    }
  }

  async handleCodeAction(action: string, code: string, _tabId: string): Promise<void> {
    try {
      switch (action) {
        case 'copy':
          await this.copyToClipboard(code)
          vscode.window.showInformationMessage('✅ Kod kopyalandı')
          break
          
        case 'insert':
          await this.insertToEditor(code)
          vscode.window.showInformationMessage('✅ Kod eklendi')
          break
          
        case 'replace':
          await this.replaceInEditor(code)
          vscode.window.showInformationMessage('✅ Kod değiştirildi')
          break
          
        case 'new-file':
          await this.createNewFile(code)
          break
          
        default:
          MynahErrorHandler.logWarning(`Bilinmeyen kod aksiyonu: ${action}`)
      }
    } catch (error: any) {
      const errorMessage = MynahErrorHandler.handleError(error, 'handleCodeAction')
      vscode.window.showErrorMessage(`❌ ${errorMessage}`)
    }
  }

  cancelRequest(tabId: string): void {
    const session = this.sessions.get(tabId)
    if (session?.abortController) {
      session.abortController.abort()
      MynahErrorHandler.logInfo(`Request cancelled for tab: ${tabId}`)
    }
  }

  clearHistory(tabId: string): void {
    const session = this.sessions.get(tabId)
    if (session) {
      session.history = []
      MynahErrorHandler.logInfo(`History cleared for tab: ${tabId}`)
    }
  }

  getHistory(tabId: string): MessageHistoryItem[] {
    return this.getOrCreateSession(tabId).history
  }

  private async copyToClipboard(code: string): Promise<void> {
    await vscode.env.clipboard.writeText(code)
  }

  private async insertToEditor(code: string): Promise<void> {
    const editor = vscode.window.activeTextEditor
    if (!editor) {
      throw new Error('Aktif editör bulunamadı')
    }

    await editor.edit(editBuilder => {
      editBuilder.insert(editor.selection.active, code)
    })
  }

  private async replaceInEditor(code: string): Promise<void> {
    const editor = vscode.window.activeTextEditor
    if (!editor) {
      throw new Error('Aktif editör bulunamadı')
    }

    if (editor.selection.isEmpty) {
      throw new Error('Değiştirilecek kod seçilmedi')
    }

    await editor.edit(editBuilder => {
      editBuilder.replace(editor.selection, code)
    })
  }

  private async createNewFile(code: string): Promise<void> {
    const doc = await vscode.workspace.openTextDocument({
      content: code,
      language: this.detectLanguage(code)
    })
    await vscode.window.showTextDocument(doc)
  }

  private detectLanguage(code: string): string {
    if (code.includes('import React') || code.includes('export default')) return 'typescript'
    if (code.includes('def ') || code.includes('import ')) return 'python'
    if (code.includes('package ') || code.includes('public class')) return 'java'
    if (code.includes('func ') || code.includes('package main')) return 'go'
    return 'plaintext'
  }

  private async executeAgentCommand(prompt: string, context: string): Promise<string> {
    let fullResponse = ''
    for await (const chunk of this.agentManager.executeCommandStream(prompt, context)) {
      fullResponse += chunk
    }
    MynahErrorHandler.logInfo('Agent command executed successfully')
    return fullResponse
  }

  private async *streamAgentCommand(prompt: string, context: string, signal: AbortSignal): AsyncGenerator<string> {
    for await (const chunk of this.agentManager.executeCommandStream(prompt, context)) {
      if (signal.aborted) return
      yield chunk
    }
  }

  private async executeChatWithRetry(session: TabSession, prompt: string): Promise<string> {
    const retryKey = `${Date.now()}`
    this.retryCount.set(retryKey, 0)

    while (this.retryCount.get(retryKey)! < MAX_RETRY_ATTEMPTS) {
      try {
        const messages = this.buildMessagesWithHistory(session, prompt)
        const response = await this.llm.chat(messages)
        MynahErrorHandler.logInfo('LLM chat completed successfully')
        this.retryCount.delete(retryKey)
        return response
      } catch (error: any) {
        const attempts = this.retryCount.get(retryKey)! + 1
        this.retryCount.set(retryKey, attempts)

        if (attempts >= MAX_RETRY_ATTEMPTS) {
          this.retryCount.delete(retryKey)
          throw error
        }

        MynahErrorHandler.logWarning(`Retry attempt ${attempts}/${MAX_RETRY_ATTEMPTS}`)
        await this.delay(RETRY_DELAY_MS * attempts)
      }
    }

    throw new Error('Max retry attempts reached')
  }

  private async *streamChatWithHistory(session: TabSession, prompt: string, signal: AbortSignal): AsyncGenerator<string> {
    const messages = this.buildMessagesWithHistory(session, prompt)
    yield* this.llm.stream(messages, { signal })
  }

  private async executeFollowUp(session: TabSession, followUpPrompt: string): Promise<string> {
    this.addToHistory(session, 'user', followUpPrompt)
    const messages = this.buildMessagesWithHistory(session, followUpPrompt)
    return await this.llm.chat(messages)
  }

  private getOrCreateSession(tabId: string): TabSession {
    if (!this.sessions.has(tabId)) {
      this.sessions.set(tabId, {
        history: [],
        context: ''
      })
    }
    return this.sessions.get(tabId)!
  }

  private abortPreviousRequest(session: TabSession): void {
    if (session.abortController) {
      session.abortController.abort()
      session.abortController = undefined
    }
  }

  private buildFullPrompt(prompt: string, context: string): string {
    return context ? `${prompt}\n\n${context}` : prompt
  }

  private buildMessagesWithHistory(session: TabSession, currentPrompt: string): Array<{ role: 'user' | 'assistant', content: string }> {
    const messages: Array<{ role: 'user' | 'assistant', content: string }> = []
    
    const recentHistory = session.history.slice(-10)
    for (const item of recentHistory) {
      messages.push({ role: item.role, content: item.content })
    }
    
    if (!messages.some(m => m.content === currentPrompt)) {
      messages.push({ role: 'user', content: currentPrompt })
    }
    
    return messages
  }

  private addToHistory(session: TabSession, role: 'user' | 'assistant', content: string): void {
    session.history.push({
      role,
      content,
      timestamp: Date.now()
    })

    if (session.history.length > 50) {
      session.history = session.history.slice(-50)
    }
  }

  private generateFollowUps(prompt: string, response: string): FollowUpOption[] {
    const followUps: FollowUpOption[] = []

    if (response.length > 200) {
      followUps.push({
        type: 'simplify',
        pillText: '🔍 Basitleştir',
        prompt: 'Daha basit bir şekilde açıklar mısın?'
      })
    }

    if (response.includes('```')) {
      followUps.push({
        type: 'explain-more',
        pillText: '📖 Detaylı Açıkla',
        prompt: 'Bu kodu daha detaylı açıklar mısın?'
      })
      followUps.push({
        type: 'show-example',
        pillText: '💡 Örnek Göster',
        prompt: 'Başka bir örnek gösterir misin?'
      })
    }

    if (prompt.includes('nasıl') || prompt.includes('ne yapmalı')) {
      followUps.push({
        type: 'alternative',
        pillText: '🔄 Alternatif',
        prompt: 'Alternatif bir yaklaşım önerir misin?'
      })
    }

    return followUps.slice(0, 3)
  }

  private handleError(error: any, context: string): ChatMessage {
    const errorMessage = MynahErrorHandler.handleError(error, context)
    return {
      type: 'answer',
      body: `❌ ${errorMessage}`,
      canBeVoted: false,
      messageId: this.generateMessageId()
    }
  }

  private logPrompt(prompt: string): void {
    const preview = prompt.length > 50 ? `${prompt.substring(0, 50)}...` : prompt
    MynahErrorHandler.logInfo(`Chat prompt received: ${preview}`)
  }

  private generateMessageId(): string {
    return `${MESSAGE_ID_PREFIX}${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms))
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
- \`/refactor\` - Kod yeniden yapılandırma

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
          pillText: '💻 Kod örnekleri',
          prompt: '/dev Basit bir React component örneği yaz'
        },
        {
          type: 'TestExamples',
          pillText: '🧪 Test örnekleri',
          prompt: '/test Bu fonksiyon için test yaz'
        },
        {
          type: 'Help',
          pillText: '❓ Yardım',
          prompt: 'Hangi komutları kullanabilirim?'
        }
      ]
    }
  }

  dispose(): void {
    for (const session of this.sessions.values()) {
      session.abortController?.abort()
    }
    this.sessions.clear()
    this.retryCount.clear()
  }
}
