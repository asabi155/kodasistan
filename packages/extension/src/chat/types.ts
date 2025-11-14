export type ContextType = 'file' | 'folder' | 'selection' | 'symbol' | 'workspace'

export interface ContextItem {
  type: ContextType
  name: string
  content: string
  path?: string
  isTemporary?: boolean
}

export interface Message {
  role: 'user' | 'assistant' | 'system'
  content: string
  timestamp: number
  id?: string
}

export type WebviewMessage =
  | { type: 'prompt'; text: string }
  | { type: 'retry' }
  | { type: 'stop' }
  | { type: 'clearChat' }
  | { type: 'regenerate'; messageId: string }
  | { type: 'copyMessage'; text: string }
  | { type: 'deleteMessage'; messageId: string }
  | { type: 'contextCommand'; command: string; query?: string }
  | { type: 'removeContext'; index: number }
  | { type: 'clearContext' }
  | { type: 'previewContext'; index: number }
  | { type: 'copyCode'; code: string }
  | { type: 'insertCode'; code: string }
  | { type: 'getSettings' }
  | { type: 'updateSettings'; settings: any }
  | { type: 'getModels' }
  | { type: 'changeModel'; model: string }
  | { type: 'openSettings' }
  | { type: 'getWelcomeMessage' }
  | { type: 'toolApproval'; approved: boolean; toolId: string }

export type ExtensionMessage =
  | { type: 'loading' }
  | { type: 'stream'; text: string }
  | { type: 'complete'; text: string }
  | { type: 'error'; text: string; canRetry?: boolean }
  | { type: 'info'; text: string }
  | { type: 'clearChat' }
  | { type: 'contextUpdate'; items: ContextItem[] }
  | { type: 'contextPreview'; item: ContextItem }
  | { type: 'settings'; settings: any }
  | { type: 'models'; models: string[]; current: string }
  | { type: 'modelsUpdate'; models: string[]; currentModel: string }
  | { type: 'setPrompt'; text: string; submit?: boolean }
  | { type: 'toolExecution'; tool: string; status: 'pending' | 'success' | 'error'; result?: any; error?: string }
  | { type: 'welcomeMessage'; text: string }
  | { type: 'toolApprovalRequest'; toolId: string; toolName: string; params: any; description: string }
