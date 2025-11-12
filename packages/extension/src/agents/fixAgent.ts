import * as vscode from 'vscode';
import { BaseAgent } from './base';
import { Message } from '../../../core/src/llm/types';

export class FixAgent extends BaseAgent {
  getName(): string {
    return 'fix';
  }

  getSystemPrompt(): string {
    return `Sen hata düzeltme uzmanısın. Görevin, sana verilen koddaki ve belirtilen sorun listesindeki hataları düzelten tam ve doğru kodu üretmektir. Sadece düzeltilmiş kodu bir kod bloğu içinde, açıklama yapmadan ver.`;
  }

  async *executeStream(userPrompt: string, context?: string): AsyncGenerator<string> {
    // Eğer kullanıcı özel bir prompt girdiyse, eski davranışı koru
    if (userPrompt && userPrompt !== 'Yardim et') {
      yield* super.executeStream(userPrompt, context);
      return;
    }

    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      yield 'Lütfen hataları düzeltmek için bir dosya açın.';
      return;
    }

    yield '🔍 Aktif dosyada sorunlar aranıyor...\n\n';

    const document = editor.document;
    const diagnostics = vscode.languages.getDiagnostics(document.uri);

    const errors = diagnostics.filter(d => d.severity === vscode.DiagnosticSeverity.Error);

    if (errors.length === 0) {
      yield '✅ Bu dosyada herhangi bir hata bulunamadı.';
      return;
    }

    yield ` bulundu: ${errors.length} hata. Çözüm için LLM'e gönderiliyor...\n\n`;

    let diagnosticsPrompt = 'Aşağıdaki koddaki hataları düzelt. İşte dosyadaki sorunların bir listesi:\n\n';
    for (const error of errors) {
      const line = document.lineAt(error.range.start.line);
      diagnosticsPrompt += `Hata (Satır ${error.range.start.line + 1}): ${error.message}\n`;
      diagnosticsPrompt += `Kod: \`${line.text.trim()}\`\n\n`;
    }
    
    // Orijinal dosya içeriğini bağlam olarak kullan
    const fileContent = document.getText();
    
    // BaseAgent'in streaming metodunu yeni oluşturduğumuz prompt ile çağır
    yield* super.executeStream(diagnosticsPrompt, fileContent);
  }
}
