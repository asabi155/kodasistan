import * as vscode from 'vscode';
import * as path from 'path';
import { toolRegistry } from './registry';
import { ToolCall, ToolResult, ToolDefinition } from './types';

interface ApprovalCacheEntry {
  approved: boolean;
  timestamp: number;
}

export class ToolExecutor {
  private executionCount = 0;
  private executionWindow: number[] = [];
  private approvalCache = new Map<string, ApprovalCacheEntry>();
  private executionQueue = new Map<string, Promise<ToolResult>>();
  
  private readonly MAX_CALLS_PER_MINUTE = 60;
  private readonly APPROVAL_CACHE_TTL = 3600000; // 1 saat
  private readonly DEFAULT_TIMEOUT = 30000;

  /**
   * LLM'den gelen bir araç çağrısını güvenli bir şekilde çalıştırır.
   */
  public async execute(toolCall: ToolCall, approvalCallback?: (toolName: string, params: Record<string, unknown>) => Promise<boolean>): Promise<ToolResult> {
    const { tool: toolName, params } = toolCall;
    const toolDefinition = toolRegistry[toolName];

    if (!toolDefinition || !toolDefinition.function) {
      return { success: false, error: `Bilinmeyen araç: ${toolName}` };
    }

    // Rate limiting - sliding window
    const rateLimitResult = this.checkRateLimit();
    if (!rateLimitResult.allowed) {
      return { success: false, error: rateLimitResult.error };
    }
    
    this.executionCount++;
    
    // Concurrent execution kontrolü
    const queueKey = this.getQueueKey(toolName, params);
    if (this.executionQueue.has(queueKey)) {
      return this.executionQueue.get(queueKey)!;
    }

    // Execution promise oluştur
    const executionPromise = this.executeInternal(toolName, toolDefinition, params, approvalCallback);
    
    // Queue'ya ekle
    if (queueKey) {
      this.executionQueue.set(queueKey, executionPromise);
      executionPromise.finally(() => this.executionQueue.delete(queueKey));
    }
    
    return executionPromise;
  }
  
  private async executeInternal(
    toolName: string,
    toolDefinition: ToolDefinition,
    params: Record<string, unknown>,
    approvalCallback?: (toolName: string, params: Record<string, unknown>) => Promise<boolean>
  ): Promise<ToolResult> {
    // Auto-approval kontrolü
    const needsApproval = await this.needsUserApproval(toolName, params);
    if (needsApproval) {
      const cacheKey = this.getApprovalCacheKey(toolName, params);
      
      // Cache'de onay var mı kontrol et (TTL ile)
      const cachedEntry = this.approvalCache.get(cacheKey);
      if (cachedEntry) {
        const isExpired = Date.now() - cachedEntry.timestamp > this.APPROVAL_CACHE_TTL;
        if (isExpired) {
          this.approvalCache.delete(cacheKey);
        } else if (!cachedEntry.approved) {
          return { success: false, error: 'Kullanıcı işlemi reddetti.' };
        }
      }
      
      if (!cachedEntry || Date.now() - cachedEntry.timestamp > this.APPROVAL_CACHE_TTL) {
        if (approvalCallback) {
          const approved = await approvalCallback(toolName, params);
          this.approvalCache.set(cacheKey, { approved, timestamp: Date.now() });
          if (!approved) {
            return { success: false, error: 'Kullanıcı işlemi reddetti.' };
          }
        } else {
          return { 
            success: false, 
            error: `⚠️ ${toolName} aracı kullanıcı onayı gerektiriyor. Lütfen önce kullanıcıya sorun: "${this.getApprovalQuestion(toolName, params)}"` 
          };
        }
      }
    }

    try {
      // Pre-execution validation
      const validationResult = await this.validateToolExecution(toolName, params);
      if (!validationResult.valid) {
        return { success: false, error: validationResult.error };
      }

      const workspaceRoot = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
      
      // Parametreleri ToolDefinition'a göre hazırla
      const preparedArgs = await this.prepareToolArguments(toolDefinition, params, workspaceRoot);
      
      // Tool execution with AbortController
      const controller = new AbortController();
      const timeout = (toolDefinition as any).timeout || this.DEFAULT_TIMEOUT;
      
      const timeoutId = setTimeout(() => controller.abort(), timeout);
      
      try {
        const result = await toolDefinition.function(...preparedArgs);
        clearTimeout(timeoutId);
        
        // Log successful execution
        if (process.env.DEBUG) {
          console.log(`[ToolExecutor] ${toolName} executed:`, { params, result });
        } else {
          console.log(`[ToolExecutor] ${toolName} executed successfully (${this.executionCount})`);
        }
        
        return { success: true, data: result };
      } catch (error: any) {
        clearTimeout(timeoutId);
        if (error.name === 'AbortError') {
          throw new Error(`Tool execution timeout (${timeout}ms)`);
        }
        throw error;
      }
    } catch (error: any) {
      console.error(`[ToolExecutor] ${toolName} failed:`, error);
      return { success: false, error: `Araç (${toolName}) çalıştırılırken hata: ${error.message}` };
    }
  }

  /**
   * LLM'e gönderilecek araç açıklamalarını oluşturur.
   */
  public getToolDescriptions(): string {
    let descriptions = 'Kullanabileceğin araçlar:\n';
    for (const toolName in toolRegistry) {
      const tool = toolRegistry[toolName];
      descriptions += `- ${toolName}: ${tool.description}\n`;
      if (tool.parameters && tool.parameters.length > 0) {
        descriptions += `  Parametreler:\n`;
        tool.parameters.forEach(param => {
          descriptions += `    - ${param.name} (${param.type}${param.required ? ', zorunlu' : ''}): ${param.description}\n`;
        });
      } else {
        descriptions += `  Parametre almaz.\n`;
      }
    }
    return descriptions;
  }

  /**
   * Rate limiting kontrolü - sliding window
   */
  private checkRateLimit(): { allowed: boolean; error?: string } {
    const now = Date.now();
    const oneMinuteAgo = now - 60000;
    
    // Eski çağrıları temizle
    this.executionWindow = this.executionWindow.filter(time => time > oneMinuteAgo);
    
    if (this.executionWindow.length >= this.MAX_CALLS_PER_MINUTE) {
      return { 
        allowed: false, 
        error: `Rate limit aşıldı. Dakikada maksimum ${this.MAX_CALLS_PER_MINUTE} çağrı yapılabilir.` 
      };
    }
    
    this.executionWindow.push(now);
    return { allowed: true };
  }
  
  /**
   * Queue key oluştur (concurrent execution kontrolü için)
   */
  private getQueueKey(toolName: string, params: Record<string, unknown>): string {
    // Dosya işlemleri için aynı dosyaya eş zamanlı erişimi engelle
    const fileTools = ['fsWrite', 'fsReplace', 'fsDelete'];
    if (fileTools.includes(toolName)) {
      const filePath = params.path || params.filePath;
      if (filePath) {
        return `${toolName}:${filePath}`;
      }
    }
    return '';
  }
  
  /**
   * Auto-approval kontrolü - güvenli araçları otomatik onayla
   */
  private async needsUserApproval(toolName: string, _params: Record<string, unknown>): Promise<boolean> {
    const toolDefinition = toolRegistry[toolName];
    
    // Tehlikeli araçlar her zaman onay gerektirir
    if (toolDefinition?.isDangerous) {
      return true;
    }
    
    // Güvenli araçlar (fsRead, getWorkspaceRoot) otomatik onaylanır
    const safeTools = ['fsRead', 'getWorkspaceRoot', 'fileSearch'];
    if (safeTools.includes(toolName)) {
      return false;
    }
    
    // Diğer araçlar için onay gerekir
    return true;
  }

  /**
   * Tool execution validation
   */
  private async validateToolExecution(_toolName: string, params: Record<string, unknown>): Promise<{valid: boolean, error?: string}> {
    const toolDefinition = toolRegistry[_toolName];
    
    // Parameter validation
    if (toolDefinition?.parameters) {
      for (const param of toolDefinition.parameters) {
        const value = params[param.name];
        
        // Required parameter check
        if (param.required && (value === undefined || value === null)) {
          return { valid: false, error: `Zorunlu parametre "${param.name}" eksik.` };
        }
        
        // Type validation
        if (value !== undefined && value !== null && param.type) {
          const actualType = value === null ? 'null' 
            : Array.isArray(value) ? 'array'
            : typeof value === 'object' ? 'object'
            : typeof value;
          
          if (actualType !== param.type) {
            return { valid: false, error: `Parametre "${param.name}" ${param.type} tipinde olmalı, ${actualType} verildi.` };
          }
        }
      }
    }
    
    return { valid: true };
  }

  /**
   * Tool arguments preparation
   */
  private async prepareToolArguments(
    toolDefinition: ToolDefinition, 
    params: Record<string, unknown>, 
    workspaceRoot?: string
  ): Promise<unknown[]> {
    const preparedArgs: unknown[] = [];
    
    if (toolDefinition?.parameters) {
      for (const param of toolDefinition.parameters) {
        let value = params[param.name];

        // Path resolution
        if (workspaceRoot && this.isPathParameter(param.name) && typeof value === 'string') {
          value = this.resolvePath(value, workspaceRoot);
        } else if (workspaceRoot && param.name === 'paths' && Array.isArray(value)) {
          value = value.map((p: string) => 
            typeof p === 'string' ? this.resolvePath(p, workspaceRoot) : p
          );
        }
        
        preparedArgs.push(value);
      }
    }
    
    return preparedArgs;
  }

  /**
   * Path parameter detection
   */
  private isPathParameter(paramName: string): boolean {
    return ['filePath', 'dirPath', 'path', 'paths'].includes(paramName);
  }

  /**
   * Path resolution helper
   */
  private resolvePath(filePath: string, workspaceRoot: string): string {
    if (path.isAbsolute(filePath)) {
      return filePath;
    }
    return path.join(workspaceRoot, filePath);
  }

  /**
   * LLM'in yanıtından araç çağırma komutlarını ayıklar.
   */
  public parseToolCalls(response: string): ToolCall[] {
    const toolCalls: ToolCall[] = [];
    
    // XML-style tags: <tool_code>{"tool": "fsWrite", "params": {"path": "...", "content": "..."}}</tool_code>
    const xmlPattern = /<tool_code>([\s\S]*?)<\/tool_code>/g;
    let xmlMatch;
    while ((xmlMatch = xmlPattern.exec(response)) !== null) {
      try {
        const jsonContent = xmlMatch[1].trim();
        const parsed = JSON.parse(jsonContent);
        
        if (parsed.tool && toolRegistry[parsed.tool]) {
          toolCalls.push({
            tool: parsed.tool,
            params: parsed.params || {},
          });
        }
      } catch (e) {
        console.error('Araç JSON parse hatası:', e);
      }
    }
    
    // Eğer XML tag bulunamazsa, direkt JSON arama yap
    if (toolCalls.length === 0) {
      const jsonPattern = /\{\s*"tool"\s*:\s*"([^"]+)"[^}]*\}/g;
      let jsonMatch;
      while ((jsonMatch = jsonPattern.exec(response)) !== null) {
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          if (parsed.tool && toolRegistry[parsed.tool]) {
            toolCalls.push({
              tool: parsed.tool,
              params: parsed.params || {},
            });
          }
        } catch (e) {
          console.error('JSON parse hatası:', e);
        }
      }
    }
    
    return toolCalls;
  }

  /**
   * Onay sorusu oluştur
   */
  private getApprovalQuestion(toolName: string, params: any): string {
    switch (toolName) {
      case 'fsWrite':
        return `${params.path} dosyasını oluşturmak/değiştirmek için izin verir misiniz?`
      case 'fsReplace':
        return `${params.path} dosyasını düzenlemek için izin verir misiniz?`
      case 'fsDelete':
        return `${params.path} dosyasını silmek için izin verir misiniz?`
      case 'executeBash':
        return `"${params.command}" komutunu çalıştırmak için izin verir misiniz?`
      default:
        return `${toolName} aracını kullanmak için izin verir misiniz?`
    }
  }

  /**
   * Onay cache key oluştur
   */
  private getApprovalCacheKey(toolName: string, params: any): string {
    // Basit cache key: toolName + kritik parametreler
    const criticalParams = this.getCriticalParams(toolName, params);
    return `${toolName}:${JSON.stringify(criticalParams)}`;
  }

  /**
   * Kritik parametreleri al (cache için)
   */
  private getCriticalParams(toolName: string, params: Record<string, unknown>): Record<string, unknown> {
    switch (toolName) {
      case 'fsWrite':
      case 'fsReplace':
      case 'fsDelete':
        return { path: params.path || params.filePath };
      case 'executeBash':
        return { command: params.command };
      default:
        return params;
    }
  }

  /**
   * Onay cache'ini temizle (expired olanları)
   */
  public clearApprovalCache(force = false): void {
    if (force) {
      this.approvalCache.clear();
      return;
    }
    
    const now = Date.now();
    for (const [key, entry] of this.approvalCache.entries()) {
      if (now - entry.timestamp > this.APPROVAL_CACHE_TTL) {
        this.approvalCache.delete(key);
      }
    }
  }

  /**
   * Execution statistics
   */
  public getStats() {
    return {
      executionCount: this.executionCount,
      executionWindowSize: this.executionWindow.length,
      cachedApprovals: this.approvalCache.size,
      queuedExecutions: this.executionQueue.size
    };
  }
}
