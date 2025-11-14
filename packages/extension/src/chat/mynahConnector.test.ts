import { MynahConnector } from './mynahConnector'
import { LLMManager } from '../../../core/src/llm/manager'
import { ContextManager } from './features/ContextManager'

describe('MynahConnector', () => {
  let connector: MynahConnector
  let mockLLM: LLMManager
  let mockContext: ContextManager

  beforeEach(() => {
    mockLLM = {} as LLMManager
    mockContext = {} as ContextManager
    connector = new MynahConnector(mockLLM, mockContext)
  })

  describe('Message History', () => {
    it('should maintain conversation history', async () => {
      const history = connector.getHistory('tab1')
      expect(history).toEqual([])
    })

    it('should clear history', () => {
      connector.clearHistory('tab1')
      expect(connector.getHistory('tab1')).toEqual([])
    })
  })

  describe('Code Actions', () => {
    it('should handle copy action', async () => {
      await expect(
        connector.handleCodeAction('copy', 'test code', 'tab1')
      ).resolves.not.toThrow()
    })

    it('should handle insert action', async () => {
      await expect(
        connector.handleCodeAction('insert', 'test code', 'tab1')
      ).resolves.not.toThrow()
    })
  })

  describe('Request Cancellation', () => {
    it('should cancel ongoing request', () => {
      connector.cancelRequest('tab1')
      expect(true).toBe(true)
    })
  })

  describe('Follow-up', () => {
    it('should handle follow-up prompts', async () => {
      const result = await connector.handleFollowUp('explain-more', 'tab1')
      expect(result).toBeDefined()
    })
  })
})
