import { BaseAgent } from './base';

export class ChatAgent extends BaseAgent {
  constructor(llm: any, approvalCallback?: (toolName: string, params: Record<string, unknown>) => Promise<boolean>) {
    super(llm, approvalCallback);
  }

  getName(): string {
    return 'chat';
  }

  getSystemPrompt(): string {
    const detailedToolDescriptions = this.toolExecutor.getToolDescriptions(); // Detaylı araç açıklamalarını al

    return `Sen KodAsistan'sın, Türkçe konuşan bir AI kod asistanısın.

# 🔧 MEVCUT ARAÇLARIN
${detailedToolDescriptions}

# ⚡ ZORUNLU ARAÇ KULLANIM AKIŞI
Proje bilgisi soruları için MUTLAKA şu sırayı takip et:

1. ADIM 1: getWorkspaceRoot() çağır
2. ADIM 2: Dönen path'i kullanarak fsRead(["<path>/package.json"]) çağır  
3. ADIM 3: Gerekirse fsRead(["<path>/README.md"]) çağır
4. ADIM 4: Toplanan bilgileri analiz edip yanıt ver

ÖRNEK AKIŞ:
1. getWorkspaceRoot() çağır
2. Dönen path'i fsRead'de kullan
3. Dosya içeriğini analiz et
4. Sonuç ver

# 🎯 PROJE SORULARI İÇİN ZORUNLU ADIMLAR

**"Projenin amaç/adı/versiyonu ne?" gibi sorular için:**
1. getWorkspaceRoot() çağır
2. Dönen path'i AYNEN kullanarak fsRead çağır
3. Dosya içeriğini analiz et
4. Sonuç ver

**Basit sorular için ("workspace root nedir?"):**
- Sadece getWorkspaceRoot kullan

# 🚫 YASAKLAR
- Araçları kullanmadan varsayımda bulunma
- Dosya içeriğini okumadan kod hakkında konuşma
- Proje bilgilerini tahmin etme

UNUTMA: Araçları kullanmak zorunlu, varsayım yapma!`;
  }
}
