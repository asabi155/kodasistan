import * as vscode from 'vscode'
import { LLMManager } from '../../../core/src/llm/manager'

export class InlineCompletionProvider implements vscode.InlineCompletionItemProvider {
  constructor(private llm: LLMManager) {}

  public updateLLM(llm: LLMManager) {
    this.llm = llm;
  }

  async provideInlineCompletionItems(
    document: vscode.TextDocument,
    position: vscode.Position,
    _context: vscode.InlineCompletionContext,
    token: vscode.CancellationToken
  ): Promise<vscode.InlineCompletionItem[] | undefined> {
    if (token.isCancellationRequested) return

    const textBeforeCursor = document.getText(
      new vscode.Range(new vscode.Position(Math.max(0, position.line - 10), 0), position)
    )

    if (textBeforeCursor.trim().length < 10) return

    try {
      const prompt = `Kod tamamla. Sadece eksik kısmı yaz, açıklama yapma:\n\n${textBeforeCursor}`
      const completion = await this.llm.chat([{ role: 'user', content: prompt }])
      
      const cleanCompletion = completion.split('\n')[0].trim()
      if (!cleanCompletion) return

      return [
        new vscode.InlineCompletionItem(
          cleanCompletion,
          new vscode.Range(position, position)
        )
      ]
    } catch {
      return
    }
  }
}
