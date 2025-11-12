# 🛠️ Tool Calling Entegrasyonu

## ✅ Tamamlanan

### 1. StreamHandler.ts
- ToolExecutor entegre edildi
- System prompt'a tool açıklamaları eklendi
- Tool call parsing ve execution eklendi
- Stream sırasında tool sonuçları gösteriliyor

### 2. types.ts
- `toolExecution` mesaj tipi eklendi
- Tool durumları: pending, success, error

## 📋 Kullanım

AI artık şu formatta araç kullanabilir:

```xml
<tool_code>{"tool": "fsRead", "params": {"paths": ["/path/to/file.ts"]}}</tool_code>
```

## 🎯 Mevcut Araçlar

### Dosya İşlemleri
- `fsRead(paths: string[])` - Dosya okuma
- `fsWrite(filePath: string, content: string)` - Dosya yazma ⚠️
- `fsReplace(filePath: string, oldStr: string, newStr: string)` - Metin değiştirme ⚠️
- `fsDelete(filePath: string)` - Dosya silme ⚠️
- `fsExists(filePath: string)` - Dosya kontrolü
- `fileSearch(pattern: string, maxResults?: number)` - Dosya arama
- `listDirectory(dirPath: string, maxDepth?: number)` - Dizin listeleme
- `readActiveFile()` - Aktif dosya okuma
- `getWorkspaceRoot()` - Workspace root

### Terminal İşlemleri
- `executeBash(command: string)` - Komut çalıştırma ⚠️
- `executeMultiple(commands: string[])` - Çoklu komut ⚠️
- `isCommandAvailable(command: string)` - Komut kontrolü

### Arama İşlemleri
- `grep(pattern: string, paths: string[])` - Regex arama
- `codebaseSearch(query: string)` - Semantic arama

### Diğer
- `readLints()` - Linter hataları
- `webSearch(query: string)` - Web arama

⚠️ = Kullanıcı onayı gerektirir

## 🔄 Akış

1. Kullanıcı mesaj gönderir
2. AI yanıt verir ve tool call içerebilir
3. StreamHandler tool call'ları parse eder
4. ToolExecutor her tool'u çalıştırır
5. Tehlikeli araçlar için onay istenir
6. Sonuçlar stream'e eklenir

## 🚀 Test

Chat'te şunu dene:
```
"src/extension.ts dosyasını oku"
```

AI şöyle yanıt vermeli:
```xml
<tool_code>{"tool": "fsRead", "params": {"paths": ["src/extension.ts"]}}</tool_code>
```

Ve dosya içeriği gösterilecek.
