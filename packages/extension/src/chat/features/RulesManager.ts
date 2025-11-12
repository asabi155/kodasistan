export interface Rule {
  id: string
  name: string
  description: string
  enabled: boolean
  pattern?: string
}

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
  
  getRulesPrompt(): string {
    const active = this.getActiveRules()
    if (active.length === 0) return ''
    
    return `\n\nKurallar:\n${active.map(r => `- ${r.description}`).join('\n')}`
  }
}
