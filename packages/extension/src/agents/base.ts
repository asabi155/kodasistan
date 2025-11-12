import { LLMManager } from '../../../core/src/llm/manager';
import { Message } from '../../../core/src/llm/types';
import { ToolExecutor } from '../../../core/src/tools/toolExecutor';

export abstract class BaseAgent {
  protected toolExecutor: ToolExecutor;

  constructor(protected llm: LLMManager) {
    this.toolExecutor = new ToolExecutor();
  }

  abstract getSystemPrompt(): string;
  abstract getName(): string;

  async *executeStream(userPrompt: string, context?: string): AsyncGenerator<string> {
    const turkishInstruction = 'ÖNEMLİ: SADECE TÜRKÇE YANIT VER. Tüm açıklamalar, yorumlar ve mesajlar Türkçe olmalıdır.';
    const toolUsageInstruction = `Araçları kullanmak için, şu formatta bir XML etiketi kullan: <tool_code>{"tool": "araç_adı", "params": {"parametre_adı": "değer"}}</tool_code>. Örneğin, bir dosyayı okumak için: <tool_code>{"tool": "fsRead", "params": {"paths": ["/path/to/file.ts"]}}</tool_code>`;

    const messages: Message[] = [
      {
        role: 'system',
        content: `${turkishInstruction}\n\n${this.getSystemPrompt()}\n\n${toolUsageInstruction}\n\n${this.toolExecutor.getToolDescriptions()}`,
      },
    ];

    if (context) {
      messages.push({
        role: 'user',
        content: `Context:\n${context}\n\nRequest: ${userPrompt}`,
      });
    } else {
      messages.push({
        role: 'user',
        content: userPrompt,
      });
    }

    let fullResponse = '';
    for await (const chunk of this.llm.stream(messages)) {
      fullResponse += chunk;
      yield chunk;
    }

    const toolCalls = this.toolExecutor.parseToolCalls(fullResponse);

    if (toolCalls.length > 0) {
      yield '\n\n🔧 Araçlar çalıştırılıyor...\n';
      let toolResultsContent = '';

      for (const toolCall of toolCalls) {
        yield `\n- ${toolCall.tool} çalıştırılıyor...`;
        const result = await this.toolExecutor.execute(toolCall);
        toolResultsContent += `\n\nTool: ${toolCall.tool}\nResult: ${JSON.stringify(result, null, 2)}`;
        yield result.success ? ' ✓' : ' ❌';
      }

      yield '\n\n';

      messages.push({ role: 'assistant', content: fullResponse });
      messages.push({ role: 'user', content: `Tool sonuçları:${toolResultsContent}\n\nŞimdi bu sonuçlara göre kullanıcıya nihai yanıtı ver.` });

      yield* this.llm.stream(messages);
    }
  }

  // execute metodu, executeStream'in basit bir versiyonu olarak kalabilir veya kaldırılabilir.
  async execute(userPrompt: string, context?: string): Promise<string> {
    let finalResponse = '';
    for await (const chunk of this.executeStream(userPrompt, context)) {
      finalResponse += chunk;
    }
    return finalResponse;
  }
}
