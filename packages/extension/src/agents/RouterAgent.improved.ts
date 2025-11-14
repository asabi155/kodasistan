import { LLMManager } from '../../../core/src/llm/manager';
import { Message } from '../../../core/src/llm/types';

const AGENT_TYPES = ['dev', 'test', 'fix', 'review', 'doc', 'refactor', 'chat', 'unknown'] as const;
export type AgentType = typeof AGENT_TYPES[number];

export interface Route {
  agent: AgentType;
  confidence: number;
  reasoning: string;
  prompt_for_agent: string;
}

// Type guard düzeltmesi
function isValidRoute(obj: any): obj is Route {
  return (
    obj &&
    typeof obj === 'object' &&
    typeof obj.agent === 'string' &&
    (AGENT_TYPES as readonly string[]).includes(obj.agent) &&
    typeof obj.confidence === 'number' &&
    obj.confidence >= 0 &&
    obj.confidence <= 1 &&
    typeof obj.reasoning === 'string' &&
    typeof obj.prompt_for_agent === 'string'
  );
}

const ROUTER_SYSTEM_PROMPT = `Sen bir akıllı yönlendiricisin. Görevin, kullanıcının isteğini analiz edip hangi aracın kullanılması gerektiğine karar vermek.
Cevap olarak SADECE aşağıdaki formatta bir JSON nesnesi döndür.

{
  "agent": "<kullanılacak_ajan>",
  "confidence": <0.0_ile_1.0_arası_güven_skoru>,
  "reasoning": "<bu_kararı_neden_verdiğinin_kısa_açıklaması>",
  "prompt_for_agent": "<bir_sonraki_ajan_için_hazırlanmış_detaylı_istek>"
}

Kullanabileceğin ajanlar: 'dev', 'test', 'fix', 'review', 'doc', 'refactor', 'chat'.
Eğer niyet anlaşılamıyorsa, "agent" olarak "unknown" kullan.

Örnekler:
- Hata düzeltme: {"agent": "fix", "confidence": 0.95, "reasoning": "TypeError hatası mevcut", "prompt_for_agent": "TypeError hatasını düzelt"}
- Yeni kod: {"agent": "dev", "confidence": 0.9, "reasoning": "Yeni bileşen isteği", "prompt_for_agent": "Login formu oluştur"}
- Sohbet: {"agent": "chat", "confidence": 0.99, "reasoning": "Genel sohbet", "prompt_for_agent": "Dostça yanıt ver"}`;

const DEFAULT_ROUTE: Route = {
  agent: 'chat',
  confidence: 0.2,
  reasoning: 'Yönlendirme başarısız, varsayılan chat moduna geçildi.',
  prompt_for_agent: '',
};

export class RouterAgent {
  constructor(
    private llm: LLMManager,
    private timeout: number = 10000,
    private maxRetries: number = 2,
    private confidenceThreshold: number = 0.3
  ) {}

  public async route(userPrompt: string): Promise<Route> {
    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      try {
        const messages: Message[] = [
          { role: 'system', content: ROUTER_SYSTEM_PROMPT },
          { role: 'user', content: `Kullanıcı isteği: "${userPrompt}"` },
        ];

        const response = await this.callWithTimeout(messages);
        const route = this.parseResponse(response, userPrompt);

        // Düşük confidence'ta retry
        if (route.confidence < this.confidenceThreshold && attempt < this.maxRetries) {
          console.warn(`Düşük confidence (${route.confidence}), retry ${attempt + 1}`);
          continue;
        }

        return route;
      } catch (error) {
        if (attempt === this.maxRetries) {
          console.error('RouterAgent hatası (son deneme):', error);
          return { ...DEFAULT_ROUTE, prompt_for_agent: userPrompt };
        }
        console.warn(`RouterAgent hatası (deneme ${attempt + 1}):`, error);
      }
    }

    // Unreachable ama TypeScript için
    return { ...DEFAULT_ROUTE, prompt_for_agent: userPrompt };
  }

  private async callWithTimeout(messages: Message[]): Promise<string> {
    return Promise.race([
      this.llm.chat(messages),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Router timeout')), this.timeout)
      ),
    ]);
  }

  private parseResponse(response: string, fallbackPrompt: string): Route {
    try {
      // Markdown code block temizleme
      let cleaned = response.replace(/```(?:json)?\s*/g, '').trim();
      
      // JSON extraction - basit ama güvenli
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        throw new Error('JSON bulunamadı');
      }

      const parsed = JSON.parse(jsonMatch[0]);

      if (!isValidRoute(parsed)) {
        throw new Error('Geçersiz route formatı');
      }

      // Confidence normalizasyonu (immutable)
      return {
        ...parsed,
        confidence: Math.max(0, Math.min(1, parsed.confidence))
      };
    } catch (error) {
      console.warn('RouterAgent parse hatası:', error);
      return { ...DEFAULT_ROUTE, prompt_for_agent: fallbackPrompt };
    }
  }
}
