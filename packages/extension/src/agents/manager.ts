import { LLMManager } from '../../../core/src/llm/manager';
import { BaseAgent } from './base';
import { DevAgent } from './devAgent';
import { TestAgent } from './testAgent';
import { ReviewAgent } from './reviewAgent';
import { DocAgent } from './docAgent';
import { FixAgent } from './fixAgent';
import { RefactorAgent } from './RefactorAgent';
import { RouterAgent } from './RouterAgent';
import { ChatAgent } from './ChatAgent';

interface RouteResult {
  agent: string;
  confidence: number;
  reasoning: string;
  prompt_for_agent: string;
}

interface ParsedCommand {
  agentName: string;
  prompt: string;
}

interface ResolvedAgent {
  agentName: string;
  promptForAgent: string;
  routeInfo?: string;
}

type ApprovalCallback = (toolName: string, params: Record<string, unknown>) => Promise<boolean>;

const CONFIDENCE_THRESHOLD = 0.3;

export class AgentManager {
  private agents: Map<string, BaseAgent>;
  private refactorAgent: RefactorAgent;
  private routerAgent: RouterAgent;

  constructor(llm: LLMManager, approvalCallback?: ApprovalCallback) {
    this.agents = new Map([
      ['dev', new DevAgent(llm, approvalCallback)],
      ['test', new TestAgent(llm, approvalCallback)],
      ['review', new ReviewAgent(llm, approvalCallback)],
      ['doc', new DocAgent(llm, approvalCallback)],
      ['fix', new FixAgent(llm, approvalCallback)],
      ['chat', new ChatAgent(llm, approvalCallback)],
    ]);
    this.refactorAgent = new RefactorAgent();
    this.routerAgent = new RouterAgent(llm);
  }

  async *executeCommandStream(commandOrPrompt: string, context?: string): AsyncGenerator<string> {
    try {
      const commandToParse = commandOrPrompt.trim();
      const resolved = await this.resolveAgent(commandToParse, context);

      if (resolved.agentName === 'unknown') {
        yield `🤷♀️ İsteğinizi anlayamadım. Lütfen ne yapmak istediğinizi daha açık belirtin veya /dev, /fix gibi bir komut kullanın.`;
        return;
      }

      if (resolved.routeInfo) {
        yield resolved.routeInfo;
      }
      
      if (resolved.agentName === 'refactor') {
        const result = await this.refactorAgent.handleCommand(resolved.promptForAgent || commandToParse);
        yield result;
        return;
      }

      const agent = this.agents.get(resolved.agentName);
      if (!agent) {
        yield `❌ Hata: Bilinmeyen ajan /${resolved.agentName}\n\nKullanılabilir ajanlar: ${this.getAvailableAgents().join(', ')}`;
        return;
      }

      yield* agent.executeStream(resolved.promptForAgent, context);
    } catch (error) {
      const err = error as Error;
      if (err.name === 'AbortError') throw err;
      yield `\n\n❌ **Hata:** ${err.message}`;
    }
  }

  private async resolveAgent(commandToParse: string, context?: string): Promise<ResolvedAgent> {
    if (!commandToParse.startsWith('/')) {
      try {
        const promptWithContext = context ? `${commandToParse}\n\nBağlam:\n${context}` : commandToParse;
        const route: RouteResult = await this.routerAgent.route(promptWithContext);
        
        if (!route || !route.agent || route.confidence < CONFIDENCE_THRESHOLD || !this.isValidAgent(route.agent)) {
          return {
            agentName: 'chat',
            promptForAgent: commandToParse,
            routeInfo: `🧠 Yönlendiriliyor: **/chat** (belirsiz istek)\n\n`
          };
        }
        
        const routeInfo = this.formatRouteInfo(route);
        
        return {
          agentName: route.agent,
          promptForAgent: route.prompt_for_agent || commandToParse,
          routeInfo
        };
      } catch (error) {
        console.error('Router hatası:', error);
        return {
          agentName: 'chat',
          promptForAgent: commandToParse,
          routeInfo: '⚠️ Yönlendirme başarısız, chat moduna geçiliyor...\n\n'
        };
      }
    }

    const parsed = this.parseCommand(commandToParse);
    if (!parsed || !this.isValidAgent(parsed.agentName)) {
      return { agentName: 'unknown', promptForAgent: commandToParse };
    }

    return {
      agentName: parsed.agentName,
      promptForAgent: parsed.prompt
    };
  }

  private parseCommand(command: string): ParsedCommand | null {
    const trimmed = command.trim();
    if (!trimmed.startsWith('/')) return null;

    const parts = trimmed.substring(1).split(' ');
    const agentName = parts[0].toLowerCase();
    const prompt = parts.slice(1).join(' ').trim();

    return { agentName, prompt };
  }

  private formatRouteInfo(route: RouteResult): string {
    const confidence = Math.round(route.confidence * 100);
    return `🧠 Yönlendiriliyor: **/${route.agent}** (Güven: ${confidence}%)\n*${route.reasoning}*\n\n`;
  }

  private isValidAgent(agentName: string): boolean {
    return this.agents.has(agentName) || agentName === 'refactor';
  }
  
  getAvailableAgents(): string[] {
    return Array.from(this.agents.keys()).concat('refactor');
  }

  dispose(): void {
    this.agents.clear();
  }
}
