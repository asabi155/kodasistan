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

/**
 * RouterAgent, kullanıcının niyetini ve sağlanan bağlamı analiz edip
 * yapısal bir yönlendirme kararı üretir.
 */
export class RouterAgent {
  constructor(
    private llm: LLMManager,
    private timeout: number = 10000
  ) {}

  private async callWithTimeout(messages: Message[]): Promise<string> {
    return Promise.race([
      this.llm.chat(messages),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('Router timeout')), this.timeout)
      ),
    ]);
  }

  public async route(userPrompt: string): Promise<Route> {
    try {
      const messages: Message[] = [
        { role: 'system', content: ROUTER_SYSTEM_PROMPT },
        { role: 'user', content: `Kullanıcı isteği: "${userPrompt}"` },
      ];

      const response = await this.callWithTimeout(messages);
      return this.parseResponse(response, userPrompt);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error('RouterAgent hatası:', {
        error: errorMessage,
        prompt: userPrompt.substring(0, 100),
        timestamp: new Date().toISOString()
      });
      return {
        ...DEFAULT_ROUTE,
        prompt_for_agent: userPrompt,
      };
    }
  }

  private parseResponse(response: string, fallbackPrompt: string): Route {
    try {
      const cleaned = response.replace(/```(?:json)?\s*/g, '').trim();
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      
      if (!jsonMatch) {
        throw new Error('JSON bulunamadı');
      }

      const parsed = JSON.parse(jsonMatch[0]);

      if (!isValidRoute(parsed)) {
        throw new Error('Geçersiz route formatı');
      }

      return {
        ...parsed,
        confidence: Math.max(0, Math.min(1, parsed.confidence))
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.warn('RouterAgent parse hatası:', {
        error: errorMessage,
        responsePreview: response.substring(0, 200),
        timestamp: new Date().toISOString()
      });
      return {
        ...DEFAULT_ROUTE,
        prompt_for_agent: fallbackPrompt,
      };
    }
  }

}
