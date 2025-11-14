# 🤖 KodAsistan - AI Kod Asistanı

Ollama ve Gemini destekli, Türkçe AI kod asistanı.

## ✨ Özellikler

### 💬 Chat & UI
- **Hafif Arayüz** - Hızlı ve minimal tasarım
- **Streaming Responses** - Gerçek zamanlı yanıtlar
- **VS Code Tema Uyumlu** - Dark/Light mode otomatik
- **Markdown Desteği** - Kod blokları ve formatlama
- **Context Pills** - Görsel context yönetimi

### 🤖 Agent Komutları (Chat içinde kullanılır)
- `/dev` - Kod geliştirme ve yazma
- `/test` - Unit test oluşturma
- `/review` - Kod inceleme ve analiz
- `/doc` - Dokümantasyon yazma
- `/fix` - Hata düzeltme
- `/refactor` - Kod yeniden yapılandırma

**Not:** Bu komutlar chat penceresinde yazılır, VS Code komut paleti için değildir.

### 📌 Context Management
- `@file` - Dosya ekleme
- `@folder` - Klasör ekleme
- `@selection` - Seçili kodu ekleme
- `@symbol` - Fonksiyon/class arama
- `@workspace` - Workspace'te arama

**Not:** Context komutları chat'te @ yazarak kullanılır. Ayrıca sağ tık menüsünden de dosya ve seçim eklenebilir.

### ⚡ Kod Yardımcıları
- **Inline Completion** - Otomatik kod tamamlama (Alt+C)
- **Code Lens** - Fonksiyon üzerinde hızlı aksiyonlar (TypeScript, JavaScript, Python, Java, Go, Rust, C/C++)
- **Symbol Search** - Kod sembollerinde arama
- **Workspace Search** - Proje genelinde arama

### 🛠️ AI Araçları (Yeni!)
- **executeBash** - Terminal komutu çalıştırma
- **executeMultiple** - Çoklu komut çalıştırma
- **isCommandAvailable** - Komut varlık kontrolü
- **grep** - Regex ile dosya içi arama
- **codebaseSearch** - Semantic kod arama
- **readLints** - Linter hatalarını okuma
- **webSearch** - DuckDuckGo web arama
- **fsDelete** - Dosya silme
- **fsExists** - Dosya varlık kontrolü

### 🛠️ Diğer Özellikler
- **Dosya İşlemleri** - Okuma, yazma, düzenleme
- **Kod Kopyalama** - Tek tıkla kopyala/ekle
- **Model Seçimi** - Ollama modelleri arasında geçiş (Ctrl+Alt+M)
- **Status Bar** - Aktif model ve provider göstergesi

## 🚀 Kurulum

### 1. Ollama Kurulumu (Önerilen)

```bash
# Ollama'yı indirin: https://ollama.ai
ollama pull codellama
```

### 2. Extension Yükleme

#### Geliştirici Modu
```bash
# Projeyi klonlayın
git clone https://github.com/kodasistan/kodasistan
cd kodasistan

# Bağımlılıkları yükleyin
npm install

# VS Code'da F5 ile test edin
```

#### VSIX Paketi
```bash
# Package oluşturun
npm run package

# VS Code'da Extensions > Install from VSIX
# kodasistan-1.0.0.vsix dosyasını seçin
```

## ⚙️ Ayarlar

### Ollama (Varsayılan)
```json
{
  "kodasistan.provider": "ollama",
  "kodasistan.ollamaUrl": "http://localhost:11434",
  "kodasistan.ollamaModel": "codellama"
}
```

### Gemini API
```json
{
  "kodasistan.provider": "gemini",
  "kodasistan.geminiApiKey": "YOUR_API_KEY"
}
```

## 🎯 Kullanım

### Chat Komutları
- `/dev` - Kod geliştirme
- `/test` - Test yazma
- `/review` - Kod inceleme
- `/doc` - Dokümantasyon
- `/fix` - Hata düzeltme
- `/refactor` - Kod yeniden yapılandırma

### Kısayollar
- `Ctrl+Alt+K` (Mac: `Cmd+Alt+K`) - Chat aç
- `Alt+C` - Inline completion tetikle
- `Ctrl+Alt+M` (Mac: `Cmd+Alt+M`) - Ollama model seç
- `Ctrl+Alt+P` (Mac: `Cmd+Alt+P`) - Sorunları göster

### Context Commands

**Yöntem 1: Chat'te @ yazın**
```
@file          → Dosya seçici açılır
@folder        → Klasör seçici açılır
@selection     → Aktif editördeki seçimi ekler
@symbol MyFunc → MyFunc sembolünü arar ve ekler
@workspace api → "api" içeren dosyaları arar
```

**Yöntem 2: Sağ tık menüsü**
- Dosyaya sağ tık → "KodAsistan: Context'e Ekle"
- Kod seç → Sağ tık → "KodAsistan: Seçimi Context'e Ekle"

**Örnek Kullanım:**
```
@file @selection Bu kodu nasıl optimize edebilirim?
@symbol calculateTotal Bu fonksiyonu açıkla
@workspace authentication Kimlik doğrulama kodlarını incele
```

### Code Lens
Fonksiyon/class tanımlarının üzerinde otomatik butonlar görünür:
- "💬 KodAsistan ile İncele" - Kodu inceleme
- "🧪 Test Yaz" - Otomatik test oluşturma

**Desteklenen diller:** TypeScript, JavaScript, Python, Java, Go, Rust, C/C++

## 🛠️ Geliştirme

```bash
# Bağımlılıkları yükle
npm install

# Geliştirme modunda çalıştır
npm run watch

# Package oluştur
npm run package
```

## 📝 Lisans

MIT
