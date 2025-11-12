import * as vscode from 'vscode';
import * as path from 'path';
import { ContextItem } from '../types';
import { SymbolSearch } from '../../search/symbolSearch';
import { WorkspaceSearch } from '../../search/workspaceSearch';

export class ContextManager {
  private items: ContextItem[] = [];
  private activeFileContext: ContextItem | null = null;
  private symbolSearch = new SymbolSearch();
  private workspaceSearch = new WorkspaceSearch();

  addContext(item: ContextItem) {
    if (!this.items.some(existing => existing.path === item.path)) {
      this.items.push(item);
    }
  }

  removeContext(index: number) {
    this.items.splice(index, 1);
  }

  clearContext() {
    this.items = this.activeFileContext ? [this.activeFileContext] : [];
  }

  async setActiveFileContext(uri: vscode.Uri | undefined) {
    this.items = this.items.filter(item => !item.isTemporary);
    this.activeFileContext = null;

    if (uri) {
      try {
        const doc = await vscode.workspace.openTextDocument(uri);
        const content = doc.getText();

        const newContext: ContextItem = {
          type: 'file',
          name: `Aktif: ${vscode.workspace.asRelativePath(uri)}`,
          path: uri.fsPath,
          content: content,
          isTemporary: true,
        };
        this.activeFileContext = newContext;
        this.items.unshift(newContext);

        await this._analyzeAndAddImports(content, uri);
      } catch (error) {
        console.error("Aktif dosya bağlamı ayarlanırken hata:", error);
      }
    }
  }

  private async _analyzeAndAddImports(content: string, baseUri: vscode.Uri) {
    const importRegex = /import\s+.*\s+from\s+['"](.+?)['"]|require\(['"](.+?)['"]\)/g;
    let match;
    const importPromises: Promise<void>[] = [];

    while ((match = importRegex.exec(content)) !== null) {
      const importPath = match[1] || match[2];
      if (importPath && importPath.startsWith('.')) {
        importPromises.push(this._resolveAndAddImport(importPath, baseUri));
      }
    }
    await Promise.all(importPromises);
  }

  private async _resolveAndAddImport(importPath: string, baseUri: vscode.Uri) {
    const baseDir = vscode.Uri.file(path.dirname(baseUri.fsPath));
    const potentialPaths = [
      importPath,
      `${importPath}.ts`,
      `${importPath}.js`,
      `${importPath}/index.ts`,
      `${importPath}/index.js`,
    ];

    for (const p of potentialPaths) {
      try {
        const fileUri = vscode.Uri.joinPath(baseDir, p);
        await vscode.workspace.fs.stat(fileUri); // Dosyanın varlığını kontrol et
        
        const doc = await vscode.workspace.openTextDocument(fileUri);
        this.addContext({
          type: 'file',
          name: `İlgili: ${vscode.workspace.asRelativePath(fileUri)}`,
          path: fileUri.fsPath,
          content: doc.getText(),
          isTemporary: true,
        });
        return; // İlk bulunan dosyayı ekle ve çık
      } catch (error) {
        // Dosya bulunamadı, sonraki potansiyel yolu dene
      }
    }
  }

  getContext(): ContextItem[] {
    return this.items;
  }

  getContextPromptString(): string {
    if (this.items.length === 0) return '';
    
    return this.items.map(c => {
      const prefix = c.isTemporary ? (c.name.startsWith('Aktif') ? '' : 'İlgili ') : 'Ekstra ';
      const displayName = c.name.replace(/^(Aktif: |İlgili: )/, '');
      
      if (c.type === 'file') {
        return `\n\n${prefix}Dosya: ${displayName}\n\`\`\`\n${c.content?.substring(0, 2000)}\n\`\`\``;
      } else if (c.type === 'selection') {
        return `\n\n${prefix}Seçili kod: ${displayName}\n\`\`\`\n${c.content}\n\`\`\``;
      }
      return '';
    }).join('');
  }

  async addFileContext(uri: vscode.Uri) {
    const doc = await vscode.workspace.openTextDocument(uri);
    this.addContext({
      type: 'file',
      name: vscode.workspace.asRelativePath(uri),
      path: uri.fsPath,
      content: doc.getText(),
    });
  }
  
  async addSelectionContext() {
    const editor = vscode.window.activeTextEditor;
    if (!editor || editor.selection.isEmpty) return;
    
    const selection = editor.document.getText(editor.selection);
    this.addContext({
      type: 'selection',
      name: `${vscode.workspace.asRelativePath(editor.document.uri)} (L${editor.selection.start.line + 1}-${editor.selection.end.line + 1})`,
      path: editor.document.uri.fsPath,
      content: selection,
    });
  }
  
  async addSymbolContext(query: string) {
    const symbols = await this.symbolSearch.searchSymbols(query);
    if (symbols.length === 0) return;
    
    const selected = await vscode.window.showQuickPick(
      symbols.map(s => ({
        label: s.name,
        description: s.containerName,
        detail: vscode.workspace.asRelativePath(s.location.uri),
        symbol: s,
      })),
      { placeHolder: 'Sembol seçin' }
    );
    
    if (selected) {
      const doc = await vscode.workspace.openTextDocument(selected.symbol.location.uri);
      const content = doc.getText(selected.symbol.location.range);
      
      this.addContext({
        type: 'symbol',
        name: `${selected.label} (${selected.detail})`,
        path: selected.symbol.location.uri.fsPath,
        content,
      });
    }
  }
  
  async addWorkspaceContext(query: string) {
    const results = await this.workspaceSearch.searchInWorkspace(query, 20);
    if (results.length === 0) {
      vscode.window.showInformationMessage('Sonuç bulunamadı');
      return;
    }
    
    const selected = await vscode.window.showQuickPick(
      results.map(r => ({
        label: vscode.workspace.asRelativePath(r.uri),
        description: `${r.matches.length} eşleşme`,
        detail: r.preview,
        result: r,
      })),
      { placeHolder: 'Dosya seçin' }
    );
    
    if (selected) {
      await this.addFileContext(selected.result.uri);
    }
  }
  
  async addFolderContext(uri: vscode.Uri) {
    const files = await vscode.workspace.findFiles(
      new vscode.RelativePattern(uri, '**/*.{ts,js,tsx,jsx,py,java,go,rs}'),
      '**/node_modules/**',
      10
    );
    
    if (files.length === 0) {
      vscode.window.showInformationMessage('Klasörde dosya bulunamadı');
      return;
    }
    
    for (const file of files) {
      await this.addFileContext(file);
    }
    
    vscode.window.showInformationMessage(`${files.length} dosya eklendi`);
  }
}
