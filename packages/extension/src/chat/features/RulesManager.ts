export interface Rule {
  id: string
  name: string
  description: string
  enabled: boolean
  pattern?: string
}

import * as path from 'path'
import * as fs from 'fs'
import * as vscode from 'vscode'

export class RulesManager {
  private rules: Rule[] = [
    {
      id: 'turkish',
      name: 'Türkçe Yanıt',
      description: 'Tüm yanıtları Türkçe ver',
      enabled: true
    },
    {
      id: 'comments',
      name: 'Yorum Ekle',
      description: 'Kod örneklerine Türkçe yorum ekle',
      enabled: true
    },
    {
      id: 'best-practices',
      name: 'Best Practices',
      description: 'Modern best practice\'leri kullan',
      enabled: true
    }
  ]
  private aiRulesContent: string = ''
  
  getRules(): Rule[] {
    return this.rules
  }
  
  toggleRule(id: string) {
    const rule = this.rules.find(r => r.id === id)
    if (rule) rule.enabled = !rule.enabled
  }
  
  getActiveRules(): Rule[] {
    return this.rules.filter(r => r.enabled)
  }
  
  async loadAIRules() {
    try {
      const workspaceFolders = vscode.workspace.workspaceFolders
      if (!workspaceFolders) return
      
      const rulesPath = path.join(workspaceFolders[0].uri.fsPath, 'AI_RULES.md')
      if (fs.existsSync(rulesPath)) {
        this.aiRulesContent = fs.readFileSync(rulesPath, 'utf8')
      }
    } catch (error) {
      console.error('AI_RULES.md okunamadı:', error)
    }
  }
  
  getRulesPrompt(): string {
    if (this.aiRulesContent) {
      return `\n\n${this.aiRulesContent}`
    }
    
    const active = this.getActiveRules()
    if (active.length === 0) return ''
    
    return `\n\nKurallar:\n${active.map(r => `- ${r.description}`).join('\n')}`
  }
}
