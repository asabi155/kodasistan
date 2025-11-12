import { LLMManager } from '../../../core/src/llm/manager';
import { BaseAgent } from './base';
import { DevAgent } from './devAgent';
import { TestAgent } from './testAgent';
import { ReviewAgent } from './reviewAgent';
import { DocAgent } from './docAgent';
import { FixAgent } from './fixAgent';
import { RefactorAgent } from './RefactorAgent'; // Yeni import

export class AgentManager {
  private agents: Map<string, BaseAgent>;
  private refactorAgent: RefactorAgent; // Yeni ajan

  constructor(llm: LLMManager) {
    this.agents = new Map([
      ['dev', new DevAgent(llm)],
      ['test', new TestAgent(llm)],
      ['review', new ReviewAgent(llm)],
      ['doc', new DocAgent(llm)],
      ['fix', new FixAgent(llm)],
    ]);
    this.refactorAgent = new RefactorAgent(); // Yeni ajanı başlat
  }

  async *executeCommandStream(command: string, context?: string): AsyncGenerator<string> {
    const parsed = this.parseCommand(command);
    
    if (!parsed) {
      throw new Error(`Geçersiz komut: ${command}`);
    }

    const { agentName, prompt } = parsed;

    // Refactor ajanı için özel durum
    if (agentName === 'refactor') {
      const result = await this.refactorAgent.handleCommand(command);
      yield result;
      return;
    }

    const agent = this.agents.get(agentName);
    
    if (!agent) {
      throw new Error(`Bilinmeyen komut: /${agentName}`);
    }

    yield* agent.executeStream(prompt, context);
  }

  private parseCommand(command: string): { agentName: string; prompt: string } | null {
    const trimmed = command.trim();
    
    if (!trimmed.startsWith('/')) {
      return null;
    }

    const parts = trimmed.substring(1).split(' ');
    const agentName = parts[0].toLowerCase();
    const prompt = parts.slice(1).join(' ');

    return { agentName, prompt };
  }
  
  // Diğer metotlar (getAvailableAgents, hasAgent, etc.) aynı kalabilir
  // veya refactor ajanını da içerecek şekilde güncellenebilir.
  getAvailableAgents(): string[] {
    return [...Array.from(this.agents.keys()), 'refactor'];
  }

  async executeCommand(command: string, context?: string): Promise<string> {
    const chunks: string[] = [];
    for await (const chunk of this.executeCommandStream(command, context)) {
      chunks.push(chunk);
    }
    return chunks.join('');
  }
}
