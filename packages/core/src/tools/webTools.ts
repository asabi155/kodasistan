import * as https from 'https'
import * as http from 'http'
import { URL } from 'url'
import { WebSearchResult } from './types'

/**
 * Web araması (basit HTTP isteği)
 * Not: Gerçek web search için API key gerekir (Google, Bing, DuckDuckGo)
 * Bu basit bir implementasyon, gerçek search API'si entegre edilebilir
 */
export async function webSearch(
  query: string,
  options?: {
    maxResults?: number
    searchEngine?: 'duckduckgo' | 'custom'
    apiKey?: string
  }
): Promise<WebSearchResult[]> {
  const maxResults = options?.maxResults || 5
  const searchEngine = options?.searchEngine || 'duckduckgo'

  try {
    // DuckDuckGo Instant Answer API (API key gerektirmez)
    if (searchEngine === 'duckduckgo') {
      return await searchDuckDuckGo(query, maxResults)
    }

    // Custom API için placeholder
    if (options?.apiKey) {
      // Google Custom Search veya başka bir API entegre edilebilir
      throw new Error('Custom search API henüz implement edilmedi. DuckDuckGo kullanın.')
    }

    throw new Error('Geçersiz search engine')
  } catch (error: any) {
    throw new Error(`Web search hatası: ${error.message}`)
  }
}

async function searchDuckDuckGo(
  query: string,
  maxResults: number
): Promise<WebSearchResult[]> {
  return new Promise((resolve, reject) => {
    const encodedQuery = encodeURIComponent(query)
    const url = `https://api.duckduckgo.com/?q=${encodedQuery}&format=json&no_html=1&skip_disambig=1`

    https.get(url, (res) => {
      let data = ''

      res.on('data', (chunk) => {
        data += chunk
      })

      res.on('end', () => {
        try {
          const json = JSON.parse(data)
          const results: WebSearchResult[] = []

          // RelatedTopics'dan sonuçları al
          if (json.RelatedTopics && Array.isArray(json.RelatedTopics)) {
            json.RelatedTopics.slice(0, maxResults).forEach((topic: any) => {
              if (topic.Text && topic.FirstURL) {
                results.push({
                  title: topic.Text.split(' - ')[0] || 'Sonuç',
                  url: topic.FirstURL,
                  snippet: topic.Text.substring(0, 200)
                })
              }
            })
          }

          // Abstract varsa ekle
          if (json.Abstract && json.AbstractURL) {
            results.unshift({
              title: json.Heading || query,
              url: json.AbstractURL,
              snippet: json.Abstract
            })
          }

          resolve(results.slice(0, maxResults))
        } catch (error: any) {
          reject(new Error(`DuckDuckGo parse hatası: ${error.message}`))
        }
      })
    }).on('error', (error) => {
      reject(new Error(`DuckDuckGo request hatası: ${error.message}`))
    })
  })
}

/**
 * HTTP GET isteği (genel amaçlı)
 */
export async function httpGet(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(url)
    const client = parsedUrl.protocol === 'https:' ? https : http

    client.get(url, (res) => {
      let data = ''

      res.on('data', (chunk) => {
        data += chunk
      })

      res.on('end', () => {
        if (res.statusCode && res.statusCode >= 200 && res.statusCode < 300) {
          resolve(data)
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${res.statusMessage}`))
        }
      })
    }).on('error', (error) => {
      reject(new Error(`HTTP request hatası: ${error.message}`))
    })
  })
}

