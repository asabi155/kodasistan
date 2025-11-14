import {
  fsRead, fsWrite, fsReplace, fileSearch, listDirectory,
  readActiveFile, getWorkspaceRoot, fsDelete, fsExists
} from './fileTools';
import { executeBash, executeMultiple, isCommandAvailable } from './terminalTool';
import { grep, codebaseSearch } from './searchTools';
import { readLints } from './lintTools';
import { webSearch } from './webTools';
import { ToolDefinition } from './types';

/**
 * Tüm araçların yeni ve daha zengin registry'si
 */
export const toolRegistry: Record<string, ToolDefinition> = {
  // File operations
  fsRead: {
    description: 'Bir veya daha fazla dosyanın içeriğini okur.',
    function: async (paths: string[]) => {
      const results = await fsRead(paths);
      // LLM için daha okunabilir format
      return results.map(r => `=== ${r.path} ===\n${r.content}`).join('\n\n');
    },
    isDangerous: false,
    parameters: [
      {
        name: 'paths',
        type: 'array',
        description: 'Okunacak dosya yollarının bir dizisi.',
        required: true,
      },
    ],
  },
  fsWrite: {
    description: 'Bir dosyaya içerik yazar. DİKKAT: Bu işlem kullanıcı onayı gerektirir ve dosyanın üzerine yazar.',
    function: fsWrite,
    isDangerous: true,
    parameters: [
      {
        name: 'filePath',
        type: 'string',
        description: 'Yazılacak dosyanın yolu.',
        required: true,
      },
      {
        name: 'content',
        type: 'string',
        description: 'Dosyaya yazılacak içerik.',
        required: true,
      },
    ],
  },
  fsReplace: {
    description: 'Bir dosya içinde metin arar ve değiştirir. DİKKAT: Bu işlem kullanıcı onayı gerektirir.',
    function: fsReplace,
    isDangerous: true,
    parameters: [
      {
        name: 'filePath',
        type: 'string',
        description: 'İşlem yapılacak dosyanın yolu.',
        required: true,
      },
      {
        name: 'oldStr',
        type: 'string',
        description: 'Değiştirilecek eski metin.',
        required: true,
      },
      {
        name: 'newStr',
        type: 'string',
        description: 'Yeni metin.',
        required: true,
      },
    ],
  },
  fsDelete: {
    description: 'Bir dosyayı siler. DİKKAT: Bu işlem kullanıcı onayı gerektirir ve geri alınamaz.',
    function: fsDelete,
    isDangerous: true,
    parameters: [
      {
        name: 'filePath',
        type: 'string',
        description: 'Silinecek dosyanın yolu.',
        required: true,
      },
    ],
  },
  fsExists: {
    description: 'Bir dosyanın veya dizinin var olup olmadığını kontrol eder.',
    function: fsExists,
    isDangerous: false,
    parameters: [
      {
        name: 'filePath',
        type: 'string',
        description: 'Kontrol edilecek dosyanın veya dizinin yolu.',
        required: true,
      },
    ],
  },
  fileSearch: {
    description: 'Bir glob deseni kullanarak proje içinde dosya arar.',
    function: fileSearch,
    isDangerous: false,
    parameters: [
      {
        name: 'pattern',
        type: 'string',
        description: 'Aranacak glob deseni (örn: "**/*.ts").',
        required: true,
      },
      {
        name: 'maxResults',
        type: 'number',
        description: 'Döndürülecek maksimum sonuç sayısı.',
        required: false,
      },
    ],
  },
  listDirectory: {
    description: 'Bir dizinin içeriğini listeler.',
    function: listDirectory,
    isDangerous: false,
    parameters: [
      {
        name: 'dirPath',
        type: 'string',
        description: 'Listelenecek dizinin yolu.',
        required: true,
      },
      {
        name: 'maxDepth',
        type: 'number',
        description: 'Dizin listeleme derinliği (varsayılan 1).',
        required: false,
      },
    ],
  },
  readActiveFile: {
    description: 'Editörde o an açık olan aktif dosyanın içeriğini okur.',
    function: readActiveFile,
    isDangerous: false,
    parameters: [], // Parametre almaz
  },
  getWorkspaceRoot: {
    description: 'Projenin kök dizininin yolunu döndürür.',
    function: async () => getWorkspaceRoot(),
    isDangerous: false,
    parameters: [], // Parametre almaz
  },
  
  // Terminal operations
  executeBash: {
    description: 'Bir terminal komutu çalıştırır. DİKKAT: Potansiyel olarak tehlikeli komutlar (örn: rm -rf) kullanıcı onayı gerektirebilir.',
    function: executeBash,
    isDangerous: true,
    parameters: [
      {
        name: 'command',
        type: 'string',
        description: 'Çalıştırılacak terminal komutu.',
        required: true,
      },
      {
        name: 'cwd',
        type: 'string',
        description: 'Komutun çalıştırılacağı dizin.',
        required: false,
      },
    ],
  },
  executeMultiple: {
    description: 'Birden fazla terminal komutunu sırayla çalıştırır.',
    function: executeMultiple,
    isDangerous: true,
    parameters: [
      {
        name: 'commands',
        type: 'array',
        description: 'Çalıştırılacak komutların dizisi.',
        required: true,
      },
      {
        name: 'cwd',
        type: 'string',
        description: 'Komutların çalıştırılacağı dizin.',
        required: false,
      },
    ],
  },
  isCommandAvailable: {
    description: 'Bir terminal komutunun sistemde mevcut olup olmadığını kontrol eder.',
    function: isCommandAvailable,
    isDangerous: false,
    parameters: [
      {
        name: 'command',
        type: 'string',
        description: 'Kontrol edilecek komut.',
        required: true,
      },
    ],
  },
  
  // Search operations
  grep: {
    description: 'Dosya içeriklerinde bir desen (regex) arar.',
    function: grep,
    isDangerous: false,
    parameters: [
      {
        name: 'pattern',
        type: 'string',
        description: 'Aranacak regex deseni.',
        required: true,
      },
      {
        name: 'path',
        type: 'string',
        description: 'Aranacak dizin yolu.',
        required: false,
      },
      {
        name: 'maxResults',
        type: 'number',
        description: 'Döndürülecek maksimum sonuç sayısı.',
        required: false,
      },
      {
        name: 'caseSensitive',
        type: 'boolean',
        description: 'Büyük/küçük harf duyarlı arama.',
        required: false,
      },
      {
        name: 'multiline',
        type: 'boolean',
        description: 'Çok satırlı arama.',
        required: false,
      },
    ],
  },
  codebaseSearch: {
    description: 'Tüm kod tabanında anlamsal (semantic) veya anahtar kelime bazlı arama yapar.',
    function: codebaseSearch,
    isDangerous: false,
    parameters: [
      {
        name: 'query',
        type: 'string',
        description: 'Aranacak sorgu.',
        required: true,
      },
      {
        name: 'maxResults',
        type: 'number',
        description: 'Döndürülecek maksimum sonuç sayısı.',
        required: false,
      },
      {
        name: 'fileTypes',
        type: 'array',
        description: 'Aranacak dosya tipleri (örn: ["ts", "js"]).',
        required: false,
      },
    ],
  },
  
  // Lint operations
  readLints: {
    description: 'Projedeki linter hatalarını ve uyarılarını okur.',
    function: readLints,
    isDangerous: false,
    parameters: [
      {
        name: 'paths',
        type: 'array',
        description: 'Linter hataları okunacak dosya yollarının dizisi.',
        required: false,
      },
    ],
  },
  
  // Web operations
  webSearch: {
    description: 'İnternet üzerinde bir arama yapar.',
    function: webSearch,
    isDangerous: false,
    parameters: [
      {
        name: 'query',
        type: 'string',
        description: 'Web arama sorgusu.',
        required: true,
      },
      {
        name: 'maxResults',
        type: 'number',
        description: 'Döndürülecek maksimum sonuç sayısı.',
        required: false,
      },
      {
        name: 'searchEngine',
        type: 'string',
        description: 'Kullanılacak arama motoru (örn: "duckduckgo").',
        required: false,
      },
      {
        name: 'apiKey',
        type: 'string',
        description: 'Arama motoru API anahtarı.',
        required: false,
      },
    ],
  },
};

/**
 * Araç çalıştır (Bu fonksiyon artık ToolExecutor içinde olmalı)
 * Bu dosya sadece registry olmalı. Şimdilik burada bırakıyorum.
 */
export async function executeTool(name: keyof typeof toolRegistry, args: any[]): Promise<any> {
  const tool = toolRegistry[name];
  
  if (!tool) {
    throw new Error(`Araç bulunamadı: ${name}`);
  }
  
  // GÜVENLİK KONTROLÜ BURAYA EKLENECEK
  if (tool.isDangerous) {
    // Onay mekanizması...
  }
  
  try {
    return await tool.function(...args);
  } catch (error: any) {
    throw new Error(`Araç çalıştırma hatası (${name}): ${error.message}`);
  }
}

/**
 * Araç listesi
 */
export function getToolList(): string[] {
  return Object.keys(toolRegistry);
}
