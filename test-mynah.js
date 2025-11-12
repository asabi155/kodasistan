// MynahUI Test Script
console.log('🧪 MynahUI Test Başlatılıyor...')

// 1. MynahUI dependency kontrolü
const fs = require('fs')
const path = require('path')

const mynahPath = path.join(__dirname, 'node_modules', '@aws', 'mynah-ui')
const mynahMainJs = path.join(mynahPath, 'dist', 'main.js')
const mynahStylesCss = path.join(mynahPath, 'dist', 'styles.css')

console.log('📁 MynahUI Dosya Kontrolü:')
console.log('- MynahUI klasörü:', fs.existsSync(mynahPath) ? '✅' : '❌')
console.log('- main.js:', fs.existsSync(mynahMainJs) ? '✅' : '❌')
console.log('- styles.css:', fs.existsSync(mynahStylesCss) ? '✅' : '❌')

if (fs.existsSync(mynahPath)) {
  const files = fs.readdirSync(path.join(mynahPath, 'dist'))
  console.log('📂 Dist klasörü içeriği:', files)
}

// 2. Package.json kontrolü
const packageJson = require('./package.json')
console.log('\n📦 Package.json MynahUI versiyonu:', packageJson.dependencies['@aws/mynah-ui'])

// 3. Build dosyası kontrolü
const distPath = path.join(__dirname, 'dist', 'extension.js')
console.log('\n🔨 Build Kontrolü:')
console.log('- extension.js:', fs.existsSync(distPath) ? '✅' : '❌')

if (fs.existsSync(distPath)) {
  const stats = fs.statSync(distPath)
  console.log('- Boyut:', Math.round(stats.size / 1024) + ' KB')
}

console.log('\n🎯 Test Tamamlandı!')