# Manager Dosyaları İyileştirme Önerileri

## AgentManager İyileştirmeleri

### 1. Hata Yönetimi
- Stream içinde throw yerine yield kullan
- Router hataları için fallback mekanizması
- Agent bulunamadığında kullanıcı dostu mesaj

### 2. Router Güven Seviyesi
```typescript
if (route.confidence < 0.3) {
  // Çok düşük güven - chat'e yönlendir
} else if (route.confidence < 0.5) {
  // Orta güven - kullanıcıya onay sor
  yield `🤔 "${route.agent}" ajanını kullanmak istediğinizi düşünüyorum. Devam edilsin mi?`;
}
```

### 3. Agent Factory Pattern
```typescript
class AgentFactory {
  static create(type: string, llm: LLMManager, approval?: ApprovalCallback): BaseAgent {
    // Merkezi agent oluşturma
  }
}
```

### 4. Runtime Validation
```typescript
import { z } from 'zod';

const RouteResultSchema = z.object({
  agent: z.string(),
  confidence: z.number().min(0).max(1),
  reasoning: z.string(),
  prompt_for_agent: z.string()
});
```

## LLMManager İyileştirmeleri

### 1. Error Handling
```typescript
async chat(messages: Message[], options?: { signal?: AbortSignal }): Promise<string> {
  try {
    return await this._client.chat(messages);
  } catch (error) {
    throw new Error(`LLM çağrısı başarısız (${this.config.provider}): ${error.message}`);
  }
}
```

### 2. Config Update
```typescript
updateConfig(config: LLMConfig): void {
  this.config = config;
  this._client = this.createClient(config);
}
```

### 3. Logging/Monitoring
```typescript
private async logRequest(messages: Message[], startTime: number, error?: Error) {
  const duration = Date.now() - startTime;
  console.log(`[LLM] ${this.config.provider} - ${duration}ms - ${error ? 'FAIL' : 'OK'}`);
}
```

### 4. Signal Handling
```typescript
async *stream(messages: Message[], options?: { signal?: AbortSignal }): AsyncGenerator<string> {
  yield* this._client.streamChat(messages, options?.signal); // undefined geçebilir
}
```

### 5. listModels İyileştirme
```typescript
async listModels(): Promise<string[]> {
  if (!this._client.listModels) {
    console.warn(`${this.config.provider} provider listModels desteklemiyor`);
    return [];
  }
  return await this._client.listModels();
}
```

## Öncelik Sırası

1. **Yüksek Öncelik:**
   - LLMManager error handling
   - AgentManager stream error handling
   - Signal kullanımı düzeltme

2. **Orta Öncelik:**
   - Router güven seviyesi iyileştirme
   - Config update desteği
   - Logging ekleme

3. **Düşük Öncelik:**
   - Agent factory pattern
   - Runtime validation
   - Monitoring metrikleri
