export class MarkdownRenderer {
  render(text: string): string {
    if (!text) return ''
    
    let html = text
    const bt = String.fromCharCode(96)
    
    // Code blocks with language
    const codeBlockPattern = bt + bt + bt + '([\\w]+)?\\n([\\s\\S]*?)' + bt + bt + bt
    const codeBlockRegex = new RegExp(codeBlockPattern, 'g')
    let codeBlockCounter = 0
    
    html = html.replace(codeBlockRegex, (match, lang, code) => {
      const id = 'code-' + (codeBlockCounter++)
      const langLabel = lang ? `<span class="code-lang">${this.escapeHtml(lang)}</span>` : ''
      return `<pre><div class="code-header">${langLabel}<div class="code-actions"><button class="code-btn" onclick="copyCode('${id}')">📋</button><button class="code-btn" onclick="insertCode('${id}')">📝</button></div></div><code id="${id}">${this.escapeHtml(code.trim())}</code></pre>`
    })
    
    // Inline code
    const inlineCodePattern = bt + '([^' + bt + '\\n]+)' + bt
    const inlineCodeRegex = new RegExp(inlineCodePattern, 'g')
    html = html.replace(inlineCodeRegex, '<code>$1</code>')
    
    // Headers
    html = html.replace(/^#### (.*$)/gim, '<h4>$1</h4>')
    html = html.replace(/^### (.*$)/gim, '<h3>$1</h3>')
    html = html.replace(/^## (.*$)/gim, '<h2>$1</h2>')
    html = html.replace(/^# (.*$)/gim, '<h1>$1</h1>')
    
    // Bold
    html = html.replace(/\*\*([^\*]+)\*\*/g, '<strong>$1</strong>')
    html = html.replace(/__([^_]+)__/g, '<strong>$1</strong>')
    
    // Italic
    html = html.replace(/(^|[^\*])\*([^\*\n]+)\*([^\*]|$)/g, '$1<em>$2</em>$3')
    html = html.replace(/(^|[^_])_([^_\n]+)_([^_]|$)/g, '$1<em>$2</em>$3')
    
    // Links
    html = html.replace(/\[([^\]]+)\]\(([^\)]+)\)/g, '<a href="$2" target="_blank">$1</a>')
    
    // Blockquotes
    html = html.replace(/^> (.*$)/gim, '<blockquote>$1</blockquote>')
    
    // Lists
    html = this.renderLists(html)
    
    // Line breaks
    html = html.replace(/\n/g, '<br>')
    
    return html
  }
  
  private renderLists(html: string): string {
    const lines = html.split('\n')
    let inList = false
    let listType: 'ul' | 'ol' | null = null
    let listItems: string[] = []
    let processedLines: string[] = []
    
    lines.forEach(line => {
      const ulMatch = line.match(/^(\*|-) (.+)$/)
      const olMatch = line.match(/^(\d+)\. (.+)$/)
      
      if (ulMatch) {
        if (!inList || listType !== 'ul') {
          if (inList) {
            processedLines.push(`<${listType}>${listItems.join('')}</${listType}>`)
            listItems = []
          }
          inList = true
          listType = 'ul'
        }
        listItems.push(`<li>${ulMatch[2]}</li>`)
      } else if (olMatch) {
        if (!inList || listType !== 'ol') {
          if (inList) {
            processedLines.push(`<${listType}>${listItems.join('')}</${listType}>`)
            listItems = []
          }
          inList = true
          listType = 'ol'
        }
        listItems.push(`<li>${olMatch[2]}</li>`)
      } else {
        if (inList && listItems.length > 0) {
          processedLines.push(`<${listType}>${listItems.join('')}</${listType}>`)
          listItems = []
          inList = false
          listType = null
        }
        processedLines.push(line)
      }
    })
    
    if (inList && listItems.length > 0) {
      processedLines.push(`<${listType}>${listItems.join('')}</${listType}>`)
    }
    
    return processedLines.join('\n')
  }
  
  private escapeHtml(text: string): string {
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;')
  }
}
