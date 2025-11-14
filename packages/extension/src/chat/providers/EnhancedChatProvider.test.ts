import * as vscode from 'vscode';
import { LLMManager } from '../../../../core/src/llm/manager';
import { ContextManager } from '../features';
import { EnhancedChatProvider } from './EnhancedChatProvider';

// Bağımlılıkları taklit et (mock)
// Not: 'vscode' modülü jest.config.js'deki moduleNameMapper ile otomatik olarak taklit edilir.
jest.mock('../../../../core/src/llm/manager');
jest.mock('../features/ContextManager');
jest.mock('../features/RulesManager');
jest.mock('../features/StreamHandler');
jest.mock('../../agents/manager');

describe('EnhancedChatProvider', () => {
  let provider: EnhancedChatProvider;
  let mockContext: vscode.ExtensionContext;
  let mockLlmManager: jest.Mocked<LLMManager>;
  let mockWebviewView: vscode.WebviewView;

  beforeEach(() => {
    // Her testten önce jest taklitlerini temizle
    jest.clearAllMocks();

    // Sahte ExtensionContext oluştur
    mockContext = {
      extensionUri: vscode.Uri.file('mock/extension/path'),
      subscriptions: [],
    } as any;

    // Sahte LLMManager oluştur
    mockLlmManager = new LLMManager({} as any) as jest.Mocked<LLMManager>;

    // Sahte bir WebviewView oluştur
    mockWebviewView = {
      webview: {
        options: {},
        html: '',
        onDidReceiveMessage: jest.fn(),
        postMessage: jest.fn(),
        asWebviewUri: jest.fn(uri => uri), // Basit bir URI döndür
      },
      show: jest.fn(),
    } as any;

    // Provider'ı oluştur
    provider = new EnhancedChatProvider(mockContext, mockLlmManager);
  });

  it('should be created successfully', () => {
    expect(provider).toBeInstanceOf(EnhancedChatProvider);
  });

  it('should return context manager', () => {
    const contextManager = provider.getContextManager();
    expect(contextManager).toBeInstanceOf(ContextManager);
  });

  it('should resolve webview view and set html', () => {
    provider.resolveWebviewView(mockWebviewView, {} as any, {} as any);

    expect(mockWebviewView.webview.html).toContain('KodAsistan');
    expect(mockWebviewView.webview.onDidReceiveMessage).toHaveBeenCalled();
  });

  describe('Webview Message Handling', () => {
    let messageHandler: (message: any) => Promise<void>;

    beforeEach(() => {
      // resolveWebviewView'ı çağırarak onDidReceiveMessage'ı kur
      provider.resolveWebviewView(mockWebviewView, {} as any, {} as any);
      // onDidReceiveMessage'a gönderilen callback fonksiyonunu yakala
      const mockFn = mockWebviewView.webview.onDidReceiveMessage as jest.Mock;
      messageHandler = mockFn.mock.calls[0][0];
    });

    it('should handle "copyCode" message', async () => {
      const testCode = 'console.log("hello");';
      await messageHandler({ type: 'copyCode', code: testCode });

      expect(vscode.env.clipboard.writeText).toHaveBeenCalledWith(testCode);
      expect(vscode.window.showInformationMessage).toHaveBeenCalledWith('✅ Kod kopyalandı');
    });

    it('should handle "insertCode" message when there is an active editor', async () => {
      const mockEditor = {
        edit: jest.fn(callback => callback({ insert: jest.fn() })),
        selection: { active: new vscode.Position(0, 0) },
      };
      // Aktif editörü ayarla
      Object.defineProperty(vscode.window, 'activeTextEditor', {
        get: () => mockEditor,
        configurable: true,
      });

      const testCode = 'const x = 1;';
      await messageHandler({ type: 'insertCode', code: testCode });

      expect(mockEditor.edit).toHaveBeenCalled();
      // const insertMock = mockEditor.edit.mock.results[0].value.insert;
      // Bu kısım mock'un yapısına göre daha detaylı kontrol edilebilir.
      // expect(insertMock).toHaveBeenCalledWith(expect.any(vscode.Position), testCode);
      expect(vscode.window.showInformationMessage).toHaveBeenCalledWith('✅ Kod eklendi');
    });
    
    it('should handle "clearContext" message', async () => {
      const contextManager = provider.getContextManager();
      await messageHandler({ type: 'clearContext' });
      expect(contextManager.clearContext).toHaveBeenCalled();
    });

    it('should handle "prompt" message and stream response', async () => {
        const streamHandlerInstance = (provider as any).streamHandler;
        const mockStream = (async function* () {
          yield 'response chunk';
        })();
        (streamHandlerInstance.streamResponse as jest.Mock).mockReturnValue(mockStream);
      
        await messageHandler({ type: 'prompt', text: 'hello' });
      
        expect(mockWebviewView.webview.postMessage).toHaveBeenCalledWith({ type: 'loading' });
        expect(streamHandlerInstance.streamResponse).toHaveBeenCalled();
        expect(mockWebviewView.webview.postMessage).toHaveBeenCalledWith({ type: 'stream', text: 'response chunk' });
        expect(mockWebviewView.webview.postMessage).toHaveBeenCalledWith({ type: 'complete', text: 'response chunk' });
    });
  });
});
