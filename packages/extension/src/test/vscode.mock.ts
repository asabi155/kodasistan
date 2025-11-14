// vscode.mock.ts
// Bu dosya, Jest testleri için VS Code API'sinin sahte bir versiyonunu sağlar.

// jest.mock('vscode', ..., { virtual: true }) yerine bu merkezi dosyayı kullanıyoruz.
const vscode = {
  window: {
    activeTextEditor: undefined,
    createOutputChannel: jest.fn(() => ({
      appendLine: jest.fn(),
      show: jest.fn(),
    })),
    showErrorMessage: jest.fn(),
    showInformationMessage: jest.fn(),
    withProgress: jest.fn((_options, task) => task()),
    showQuickPick: jest.fn(),
    registerWebviewViewProvider: jest.fn(),
  },
  workspace: {
    getConfiguration: jest.fn(() => ({
      get: jest.fn((key) => {
        const config: { [key: string]: any } = {
          provider: 'ollama',
          ollamaUrl: 'http://localhost:11434',
          ollamaModel: 'codellama',
          geminiApiKey: '',
        };
        return config[key];
      }),
      update: jest.fn(),
    })),
    asRelativePath: jest.fn(uri => (uri && uri.path) ? uri.path : ''),
    onDidChangeConfiguration: jest.fn(),
  },
  env: {
    clipboard: {
      writeText: jest.fn(),
    },
  },
  Uri: {
    file: jest.fn(path => ({
      fsPath: path,
      path: path,
      with: jest.fn(),
      toString: () => `file://${path}`,
    })),
    parse: jest.fn(str => ({
      fsPath: str.replace('file://', ''),
      path: str.replace('file://', ''),
      with: jest.fn(),
      toString: () => str,
    })),
  },
  Range: jest.fn((start, end) => ({ start, end })),
  Position: jest.fn((line, character) => ({ line, character })),
  ProgressLocation: {
    Notification: 15,
  },
  commands: {
    executeCommand: jest.fn(),
    registerCommand: jest.fn(),
  },
  languages: {
    registerInlineCompletionItemProvider: jest.fn(),
    registerCodeLensProvider: jest.fn(),
  },
  StatusBarAlignment: {
    Left: 1,
    Right: 2,
  },
};

module.exports = vscode;
