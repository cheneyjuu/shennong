// 关联业务：将后台披露正文清洗为微信小程序 RichText 可安全展示的标签和属性。
const ALLOWED_TAGS = new Set([
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'ul',
  'ol',
  'li',
  'h3',
  'h4',
  'blockquote',
  'img'
])

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function escapeAttribute(value: string): string {
  return escapeHtml(value).replace(/'/g, '&#39;')
}

function plainToHtml(value: string): string {
  return value
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => `<p>${escapeHtml(part).replace(/\n/g, '<br>')}</p>`)
    .join('')
}

function sanitizeHtml(value: string): string {
  return value
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\s*script[\s\S]*?<\s*\/\s*script\s*>/gi, '')
    .replace(/<\s*style[\s\S]*?<\s*\/\s*style\s*>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\s+(href|src)\s*=\s*("[^"]*javascript:[^"]*"|'[^']*javascript:[^']*'|[^\s>]*javascript:[^\s>]*)/gi, '')
    .replace(/<\/?([a-z0-9]+)(?:\s[^>]*)?>/gi, (match, tag: string) => {
      const safeTag = tag.toLowerCase()
      if (!ALLOWED_TAGS.has(safeTag)) return ''
      if (safeTag === 'img') {
        if (match.startsWith('</')) return ''
        const srcMatch = match.match(/\ssrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i)
        const src = String(srcMatch?.[1] ?? srcMatch?.[2] ?? srcMatch?.[3] ?? '')
        if (!/^https:\/\//i.test(src)) return ''
        const altMatch = match.match(/\salt\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i)
        const alt = String(altMatch?.[1] ?? altMatch?.[2] ?? altMatch?.[3] ?? '维修现场图片')
        return `<img src="${escapeAttribute(src)}" alt="${escapeAttribute(alt)}" style="max-width:100%;height:auto;display:block;margin:12px 0;">`
      }
      return match.startsWith('</') ? `</${safeTag}>` : `<${safeTag}>`
    })
}

export function toMiniappRichText(value?: string | null): string {
  const text = (value ?? '').trim()
  if (!text) return ''
  return (/<\/?[a-z][\s\S]*>/i.test(text) ? sanitizeHtml(text) : plainToHtml(text))
    .replace(/\s+/g, ' ')
    .replace(/>\s+</g, '><')
    .trim()
}
