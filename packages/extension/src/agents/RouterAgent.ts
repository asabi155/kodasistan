import { LLMManager } from '../../../core/src/llm/manager';
import { Message } from '../../../core/src/llm/types';

/**
 * RouterAgent, kullanıcının niyetini anlayıp onu doğru ajana yönlendiren komutu üretir.
 */
export class RouterAgent {
  constructor(private llm: LLMManager) {}

  public async route(userPrompt: string): Promise<string> {
    const systemPrompt = `Sen bir akıllı yönlendiricisin. Görevin, kullanıcının isteğini analiz edip hangi aracın kullanılması gerektiğine karar vermek.
Cevap olarak SADECE ve SADECE ilgili komutu yaz, başka hiçbir açıklama yapma.

Kullanabileceğin komutlar:
- /dev: Yeni bir kod yazma, kod ekleme, bir özelliği geliştirme.
- /test: Bir kod parçası için test yazma.
- /fix: Bir hatayı düzeltme, kodun çalışmamasını çözme.
- /review: Bir kodu inceleme, kalitesini değerlendirme, geri bildirim verme.
- /doc: Bir kod parçası için dokümantasyon veya yorum satırı yazma.
- /refactor: Bir kodun yapısını veya okunabilirliğini iyileştirme.

Örnekler:
Kullanıcı: "bu kod çalışmıyor, yardım et"
Sen: /fix

Kullanıcı: "bana bir login formu yap"
Sen: /dev

Kullanıcı: "bu fonksiyonu daha okunaklı hale getirir misin?"
Sen: /refactor

Kullanıcı: "bu class için unit testler yazar mısın"
Sen: /test
`;

    const messages: Message[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ];

    const response = await this.llm.chat(messages);
    
    // LLM'in sadece komutu döndürdüğünden emin ol
    const command = response.trim().split(' ')[0];
    if (command.startsWith('/')) {
      return command;
    }

    // Eğer LLM beklenmedik bir cevap verirse, varsayılan olarak /dev kullan
    return '/dev';
  }
}
