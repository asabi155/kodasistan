# 🛠️ KodAsistan AI Araçları

KodAsistan, AI'ın dosya işlemleri, terminal komutları, arama ve web erişimi gibi işlemleri yapabilmesi için güçlü bir araç sistemi sunar.

## 📋 Araç Listesi

### 📂 Dosya İşlemleri

#### fsRead
Bir veya daha fazla dosyanın içeriğini okur.
```json
<tool_code>{"tool": "fsRead", "params": {"paths": ["src/index.ts", "package.json"]}}</tool_code>
```

#### fsWrite
Bir dosyaya içerik yazar. ⚠️ Tehlikeli - Kullanıcı onayı gerektirir.
```json
<tool_code>{"tool": "fsWrite", "params": {"filePath": "src/new.ts", "content": "console.log('Hello')"}}</tool_code>
```

#### fsReplace
Bir dosya içinde metin arar ve değiştirir. ⚠️ Tehlikeli - Kullanıcı onayı gerektirir.
```json
<tool_code>{"tool": "fsReplace", "params": {"filePath": "src/index.ts", "oldStr": "const x = 1", "newStr": "const x = 2"}}</tool_code>
```

#### fsDelete
Bir dosyayı siler. ⚠️ Tehlikeli - Kullanıcı onayı gerektirir.
```json
<tool_code>{"tool": "fsDelete", "params": {"filePath": "temp.txt"}}</tool_code>
```

#### fsExists
Bir dosyanın veya dizinin var olup olmadığını kontrol eder.
```json
<tool_code>{"tool": "fsExists", "params": {"filePath": "src/index.ts"}}</tool_code>
```

#### fileSearch
Bir glob deseni kullanarak proje içinde dosya arar.
```json
<tool_code>{"tool": "fileSearch", "params": {"pattern": "**/*.ts", "maxResults": 50}}</tool_code>
```

#### listDirectory
Bir dizinin içeriğini listeler.
```json
<tool_code>{"tool": "listDirectory", "params": {"dirPath": "src", "maxDepth": 2}}</tool_code>
```

#### readActiveFile
Editörde o an açık olan aktif dosyanın içeriğini okur.
```json
<tool_code>{"tool": "readActiveFile", "params": {}}</tool_code>
```

#### getWorkspaceRoot
Projenin kök dizininin yolunu döndürür.
```json
<tool_code>{"tool": "getWorkspaceRoot", "params": {}}</tool_code>
```

---

### 💻 Terminal İşlemleri

#### executeBash
Bir terminal komutu çalıştırır. ⚠️ Tehlikeli - Kullanıcı onayı gerektirir.
```json
<tool_code>{"tool": "executeBash", "params": {"command": "npm run build", "cwd": "/workspace"}}</tool_code>
```

**Özellikler:**
- 30 saniye timeout
- 10MB buffer limiti
- stdout, stderr, exitCode döner

#### executeMultiple
Birden fazla terminal komutunu sırayla çalıştırır. ⚠️ Tehlikeli - Kullanıcı onayı gerektirir.
```json
<tool_code>{"tool": "executeMultiple", "params": {"commands": ["npm install", "npm test"], "cwd": "/workspace"}}</tool_code>
```

**Not:** Hata durumunda durur.

#### isCommandAvailable
Bir terminal komutunun sistemde mevcut olup olmadığını kontrol eder.
```json
<tool_code>{"tool": "isCommandAvailable", "params": {"command": "git"}}</tool_code>
```

---

### 🔍 Arama İşlemleri

#### grep
Dosya içeriklerinde bir desen (regex) arar.
```json
<tool_code>{"tool": "grep", "params": {"pattern": "function.*\\(", "options": {"path": "src", "maxResults": 100, "caseSensitive": false}}}</tool_code>
```

**Özellikler:**
- Regex desteği
- Case-sensitive/insensitive
- Multiline arama
- Satır ve kolon numarası

#### codebaseSearch
Tüm kod tabanında anlamsal (semantic) veya anahtar kelime bazlı arama yapar.
```json
<tool_code>{"tool": "codebaseSearch", "params": {"query": "authentication login", "options": {"maxResults": 50, "fileTypes": ["ts", "js"]}}}</tool_code>
```

**Özellikler:**
- Keyword-based relevance scoring
- Function/class tanımlarına bonus
- Desteklenen diller: ts, js, tsx, jsx, py, java, go, rs

---

### ✨ Kod Kalitesi

#### readLints
Projedeki linter hatalarını ve uyarılarını okur.
```json
<tool_code>{"tool": "readLints", "params": {"paths": ["src/index.ts"]}}</tool_code>
```

**Dönen bilgiler:**
- Dosya yolu
- Satır ve kolon
- Severity (error, warning, info, hint)
- Mesaj
- Kaynak (eslint, tslint, vb.)

---

### 🌐 Web İşlemleri

#### webSearch
İnternet üzerinde bir arama yapar (DuckDuckGo).
```json
<tool_code>{"tool": "webSearch", "params": {"query": "typescript async await", "options": {"maxResults": 5}}}</tool_code>
```

**Özellikler:**
- DuckDuckGo Instant Answer API
- API key gerektirmez
- Title, URL, snippet döner

---

## 🔒 Güvenlik

### Tehlikeli Araçlar
Aşağıdaki araçlar kullanıcı onayı gerektirir:
- `fsWrite` - Dosya yazma
- `fsReplace` - Dosya düzenleme
- `fsDelete` - Dosya silme
- `executeBash` - Terminal komutu
- `executeMultiple` - Çoklu komut

### Güvenli Araçlar
Aşağıdaki araçlar otomatik çalışır:
- Tüm okuma işlemleri (fsRead, readActiveFile, vb.)
- Arama işlemleri (grep, codebaseSearch)
- Kontrol işlemleri (fsExists, isCommandAvailable)
- Web arama (webSearch)

---

## 💡 Kullanım Örnekleri

### Örnek 1: Dosya Okuma ve Analiz
```
Kullanıcı: "package.json dosyasını oku ve bağımlılıkları listele"

AI Yanıtı:
<tool_code>{"tool": "fsRead", "params": {"paths": ["package.json"]}}</tool_code>

Dosyayı okudum. İşte bağımlılıklar:
- vscode: ^1.85.0
- typescript: ^5.3.0
...
```

### Örnek 2: Kod Arama
```
Kullanıcı: "Projede authentication ile ilgili kodları bul"

AI Yanıtı:
<tool_code>{"tool": "codebaseSearch", "params": {"query": "authentication", "options": {"maxResults": 10}}}</tool_code>

Bulduğum authentication kodları:
1. src/auth/login.ts - login fonksiyonu
2. src/middleware/auth.ts - auth middleware
...
```

### Örnek 3: Test Çalıştırma
```
Kullanıcı: "Testleri çalıştır"

AI Yanıtı:
<tool_code>{"tool": "executeBash", "params": {"command": "npm test"}}</tool_code>

Testler çalıştırılıyor... ✅ Tüm testler başarılı!
```

### Örnek 4: Linter Hatalarını Kontrol
```
Kullanıcı: "Linter hatalarını göster"

AI Yanıtı:
<tool_code>{"tool": "readLints", "params": {}}</tool_code>

Bulunan hatalar:
- src/index.ts:15 - Unused variable 'x' (warning)
- src/utils.ts:42 - Missing return type (error)
```

---

## 🎯 En İyi Pratikler

### AI için:
1. **Önce oku, sonra yaz** - Dosyayı değiştirmeden önce oku
2. **Kullanıcıya sor** - Tehlikeli işlemler için açıklama yap
3. **Hata kontrolü** - Tool sonuçlarını kontrol et
4. **Minimal kullan** - Sadece gerekli araçları kullan

### Kullanıcı için:
1. **Açık ol** - Ne istediğini net söyle
2. **Onay ver** - Tehlikeli işlemleri onayla
3. **Kontrol et** - AI'ın yaptığı değişiklikleri gözden geçir
4. **Geri al** - Git kullanarak değişiklikleri geri alabilirsin

---

## 🔧 Geliştirme

### Yeni Araç Ekleme

1. **Tool fonksiyonunu yaz** (`packages/core/src/tools/`)
```typescript
export async function myTool(param: string): Promise<any> {
  // Implementation
}
```

2. **Registry'ye ekle** (`registry.ts`)
```typescript
myTool: {
  description: 'Açıklama',
  function: myTool,
  isDangerous: false,
}
```

3. **Type tanımla** (`types.ts`)
```typescript
export interface MyToolResult {
  // Result type
}
```

### Test Etme
```bash
npm test
```

---

## 📚 Kaynaklar

- [VS Code Extension API](https://code.visualstudio.com/api)
- [Node.js Child Process](https://nodejs.org/api/child_process.html)
- [DuckDuckGo API](https://duckduckgo.com/api)

---

**Not:** Bu araçlar sürekli geliştirilmektedir. Yeni özellikler ve iyileştirmeler için GitHub'ı takip edin.
