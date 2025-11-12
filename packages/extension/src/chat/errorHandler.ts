export class MynahErrorHandler {
  static handleError(error: any, context: string): string {
    console.error(`[KodAsistan MynahUI] ${context}:`, error)
    
    if (error.code === 'ENOTFOUND') {
      return 'Ağ bağlantısı hatası. İnternet bağlantınızı kontrol edin.'
    }
    
    if (error.message?.includes('API key')) {
      return 'API anahtarı hatası. Ayarlarınızı kontrol edin.'
    }
    
    if (error.message?.includes('timeout')) {
      return 'İstek zaman aşımına uğradı. Lütfen tekrar deneyin.'
    }
    
    return `Beklenmeyen hata: ${error.message || 'Bilinmeyen hata'}`
  }
  
  static logInfo(message: string, data?: any) {
    console.log(`[KodAsistan MynahUI] ${message}`, data || '')
  }
  
  static logWarning(message: string, data?: any) {
    console.warn(`[KodAsistan MynahUI] ${message}`, data || '')
  }
}