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
    function: fsRead,
    isDangerous: false,
  },
  fsWrite: {
    description: 'Bir dosyaya içerik yazar. DİKKAT: Bu işlem kullanıcı onayı gerektirir ve dosyanın üzerine yazar.',
    function: fsWrite,
    isDangerous: true,
  },
  fsReplace: {
    description: 'Bir dosya içinde metin arar ve değiştirir. DİKKAT: Bu işlem kullanıcı onayı gerektirir.',
    function: fsReplace,
    isDangerous: true,
  },
  fsDelete: {
    description: 'Bir dosyayı siler. DİKKAT: Bu işlem kullanıcı onayı gerektirir ve geri alınamaz.',
    function: fsDelete,
    isDangerous: true,
  },
  fsExists: {
    description: 'Bir dosyanın veya dizinin var olup olmadığını kontrol eder.',
    function: fsExists,
    isDangerous: false,
  },
  fileSearch: {
    description: 'Bir glob deseni kullanarak proje içinde dosya arar.',
    function: fileSearch,
    isDangerous: false,
  },
  listDirectory: {
    description: 'Bir dizinin içeriğini listeler.',
    function: listDirectory,
    isDangerous: false,
  },
  readActiveFile: {
    description: 'Editörde o an açık olan aktif dosyanın içeriğini okur.',
    function: readActiveFile,
    isDangerous: false,
  },
  getWorkspaceRoot: {
    description: 'Projenin kök dizininin yolunu döndürür.',
    function: async () => getWorkspaceRoot(),
    isDangerous: false,
  },
  
  // Terminal operations
  executeBash: {
    description: 'Bir terminal komutu çalıştırır. DİKKAT: Potansiyel olarak tehlikeli komutlar (örn: rm -rf) kullanıcı onayı gerektirebilir.',
    function: executeBash,
    isDangerous: true, // Genel olarak terminal erişimi tehlikeli kabul edilmeli
  },
  executeMultiple: {
    description: 'Birden fazla terminal komutunu sırayla çalıştırır.',
    function: executeMultiple,
    isDangerous: true,
  },
  isCommandAvailable: {
    description: 'Bir terminal komutunun sistemde mevcut olup olmadığını kontrol eder.',
    function: isCommandAvailable,
    isDangerous: false,
  },
  
  // Search operations
  grep: {
    description: 'Dosya içeriklerinde bir desen (regex) arar.',
    function: grep,
    isDangerous: false,
  },
  codebaseSearch: {
    description: 'Tüm kod tabanında anlamsal (semantic) veya anahtar kelime bazlı arama yapar.',
    function: codebaseSearch,
    isDangerous: false,
  },
  
  // Lint operations
  readLints: {
    description: 'Projedeki linter hatalarını ve uyarılarını okur.',
    function: readLints,
    isDangerous: false,
  },
  
  // Web operations
  webSearch: {
    description: 'İnternet üzerinde bir arama yapar.',
    function: webSearch,
    isDangerous: false,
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
