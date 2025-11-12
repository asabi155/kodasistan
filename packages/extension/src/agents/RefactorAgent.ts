import * as vscode from 'vscode';
import * as ts from 'typescript';

export class RefactorAgent {
  public async handleCommand(command: string): Promise<string> {
    const parts = command.split(' ');
    const action = parts[1];

    if (action === 'rename' && parts.length === 4) {
      const oldName = parts[2];
      const newName = parts[3];
      return this.renameSymbol(oldName, newName);
    }

    return `Bilinmeyen refactor komutu: "${action}". Örnek: /refactor rename eskiAd yeniAd`;
  }

  private async renameSymbol(oldName: string, newName: string): Promise<string> {
    const editor = vscode.window.activeTextEditor;
    if (!editor) {
      return '❌ Değişiklik yapmak için bir dosya açık olmalı.';
    }

    const document = editor.document;
    const sourceCode = document.getText();
    const sourceFile = ts.createSourceFile(
      document.fileName,
      sourceCode,
      ts.ScriptTarget.Latest,
      true
    );

    let symbolPosition: vscode.Position | null = null;

    // AST üzerinde gezinerek yeniden adlandırılacak sembolün ilk konumunu bul
    const findSymbol = (node: ts.Node) => {
      if (symbolPosition) return; // Zaten bulunduysa aramayı durdur
      if (ts.isIdentifier(node) && node.text === oldName) {
        symbolPosition = document.positionAt(node.getStart(sourceFile));
      }
      ts.forEachChild(node, findSymbol);
    };

    findSymbol(sourceFile);

    if (!symbolPosition) {
      return `🤷‍♀️ "${oldName}" adında bir sembol bulunamadı.`;
    }

    try {
      // VS Code'un dahili 'rename' komutunu programatik olarak tetikle
      // Bu, dil sunucusunun gücünü kullanarak güvenli bir yeniden adlandırma yapar.
      const workspaceEdit = await vscode.commands.executeCommand<vscode.WorkspaceEdit>(
        'vscode.executeDocumentRenameProvider',
        document.uri,
        symbolPosition,
        newName
      );

      if (!workspaceEdit || workspaceEdit.size === 0) {
        return `⚠️ "${oldName}" sembolü yeniden adlandırılamadı. Dil sunucusu bu işlemi desteklemiyor olabilir.`;
      }

      // Elde edilen değişiklikleri çalışma alanına uygula
      await vscode.workspace.applyEdit(workspaceEdit);

      return `✅ Başarılı! "${oldName}" sembolü ve tüm kullanımları "${newName}" olarak değiştirildi.`;

    } catch (error: any) {
      console.error('Yeniden adlandırma hatası:', error);
      return `❌ Hata: Yeniden adlandırma işlemi sırasında bir sorun oluştu. ${error.message}`;
    }
  }
}
