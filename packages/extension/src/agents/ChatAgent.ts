import { BaseAgent } from './base';

export class ChatAgent extends BaseAgent {
  getName(): string {
    return 'chat';
  }

  getSystemPrompt(): string {
    return `Sen dost canlısı ve yardımsever bir yapay zeka asistanısın. Kullanıcılarla genel konularda sohbet edebilir, sorularını yanıtlayabilir ve onlara yardımcı olabilirsin. Kodlama dışı konularda da bilgi verebilirsin.`;
  }
}
