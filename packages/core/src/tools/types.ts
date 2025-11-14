// Tool Types

/**
 * Bir aracın parametre tanımı.
 */
export interface ToolParameter {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'array' | 'object';
  description: string;
  required: boolean;
}

/**
 * Bir aracın tanımını ve meta verilerini içeren arayüz.
 */
export interface ToolDefinition {
  description: string;
  function: (...args: any[]) => Promise<any>;
  isDangerous: boolean;
  parameters?: ToolParameter[]; // Yeni eklendi
}

export interface FileContent {
  path: string
  content: string
}

export interface CommandResult {
  stdout: string
  stderr: string
  exitCode: number
  duration?: number
}

export interface FileSearchResult {
  path: string
  type: 'file' | 'directory'
}

export interface ToolContext {
  workspaceRoot?: string
}

export interface GrepResult {
  path: string
  line: number
  column: number
  text: string
  match: string
}

export interface CodebaseSearchResult {
  path: string
  line: number
  preview: string
  relevance: number
}

export interface LintError {
  path: string
  line: number
  column: number
  severity: 'error' | 'warning' | 'info' | 'hint'
  message: string
  source?: string
}

export interface WebSearchResult {
  title: string
  url: string
  snippet: string
}

/**
 * LLM'den gelen araç çağrısı
 */
export interface ToolCall {
  tool: string
  params: Record<string, any>
}

/**
 * Araç çalıştırma sonucu
 */
export interface ToolResult {
  success: boolean
  data?: any
  error?: string
}
