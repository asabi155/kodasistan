/**
 * Belirli bir fonksiyonu, başarısız olması durumunda üstel geri çekilme (exponential backoff) ile yeniden dener.
 * @param fn Yeniden denenecek asenkron fonksiyon.
 * @param maxRetries Maksimum yeniden deneme sayısı.
 * @param baseDelay İlk yeniden deneme için temel gecikme süresi (ms).
 * @returns Fonksiyonun başarılı sonucu.
 * @throws Tüm yeniden denemeler başarısız olursa son hatayı fırlatır.
 */
export async function withExponentialBackoff<T>(
  fn: () => Promise<T>,
  maxRetries: number = 3,
  baseDelay: number = 1000
): Promise<T> {
  let lastError: Error;
  
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      
      // AbortError veya 401 Unauthorized gibi belirli hatalarda yeniden deneme yapma
      if (error.name === 'AbortError' || (error.response && error.response.status === 401)) {
        throw error;
      }
      
      if (attempt < maxRetries) {
        const delay = baseDelay * Math.pow(2, attempt);
        console.warn(`Yeniden deneme ${attempt + 1}/${maxRetries} için bekleniyor (${delay}ms)... Hata: ${error.message}`);
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }
  
  throw lastError!;
}
