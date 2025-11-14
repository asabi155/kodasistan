import * as vscode from 'vscode';
import { BaseAgent } from './base';

export class ReviewAgent extends BaseAgent {
  getName(): string {
    return 'review';
  }

  getSystemPrompt(): string {
    return `Sen kod inceleme uzmanısın. Görevin, sana verilen kodu ve ek analiz bilgilerini kullanarak detaylı bir kod incelemesi yapmaktır. Yanıtlarını "Genel Değerlendirme", "İyi Yanlar", "İyileştirme Önerileri" gibi başlıklar altında yapılandır.`;
  }

  async *executeStream(_userPrompt: string, _context?: string): AsyncGenerator<string> {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      yield 'Lütfen incelemek için bir dosya açın.';
      return;
    }

    const document = editor.document;
    const selection = editor.selection;
    const codeToReview = !selection.isEmpty ? document.getText(selection) : document.getText();

    if (!codeToReview) {
      yield 'İncelenecek bir kod bulunamadı.';
      return;
    }

    yield '🔍 Kod analiz ediliyor ve ek bilgiler toplanıyor...\n\n';

    // 1. Diagnostics (Hatalar ve Uyarılar)
    const diagnostics = vscode.languages.getDiagnostics(document.uri);
    let diagnosticsInfo = 'Bu kodda herhangi bir sorun tespit edilmedi.';
    if (diagnostics.length > 0) {
      diagnosticsInfo = 'Tespit edilen sorunlar:\n';
      diagnostics.forEach(d => {
        diagnosticsInfo += `- **${d.severity === vscode.DiagnosticSeverity.Error ? 'Hata' : 'Uyarı'}** (Satır ${d.range.start.line + 1}): ${d.message}\n`;
      });
    }

    // 2. Basit Karmaşıklık Analizi
    const lineCount = codeToReview.split('\n').length;
    let complexityInfo = `Kod ${lineCount} satırdan oluşuyor.`;
    if (lineCount > 100) {
      complexityInfo += ' Bu, fonksiyonun veya bileşenin çok uzun olduğunu ve bölünmesi gerekebileceğini gösterebilir.';
    }

    // LLM için geliştirilmiş prompt oluştur
    const enhancedPrompt = `Aşağıdaki kodu incele.

**Kod Analizi:**
- **Karmaşıklık:** ${complexityInfo}
- **Mevcut Sorunlar:** ${diagnosticsInfo}

Lütfen bu bilgileri göz önünde bulundurarak detaylı bir kod incelemesi yap.`;

    // BaseAgent'in metodunu yeni prompt ve incelenecek kod ile çağır
    yield* super.executeStream(enhancedPrompt, codeToReview);
  }
}
