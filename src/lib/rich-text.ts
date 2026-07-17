// 关联业务：将后台披露正文清洗并渲染为微信小程序兼容的盘古文档主题。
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

/** 样式仅由客户端可信映射生成，不接受正文传入的 style，避免锁定内容携带任意样式。 */
const TRUSTED_TAG_STYLES: Record<string, string> = {
  p: 'margin:0 0 12px;line-height:1.85;color:#334155;font-size:15px;',
  h3: 'margin:24px 0 12px;padding-left:10px;border-left:4px solid #2563a6;color:#172238;font-size:18px;font-weight:700;line-height:1.5;',
  h4: 'margin:18px 0 8px;color:#1f4f79;font-size:16px;font-weight:700;line-height:1.6;',
  blockquote: 'margin:14px 0;padding:12px 14px;border-left:4px solid #d99a2b;background-color:#fff8e8;color:#5d513a;font-size:14px;line-height:1.8;',
  ul: 'margin:10px 0 14px;padding-left:24px;color:#334155;',
  ol: 'margin:10px 0 14px;padding-left:24px;color:#334155;',
  li: 'margin:5px 0;line-height:1.8;',
  strong: 'color:#172238;font-weight:700;',
  b: 'color:#172238;font-weight:700;',
  u: 'text-decoration-color:#d99a2b;text-decoration-thickness:2px;text-underline-offset:3px;'
}

function themedOpenTag(tag: string): string {
  const style = TRUSTED_TAG_STYLES[tag]
  return style ? `<${tag} style="${style}">` : `<${tag}>`
}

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

function escapeUrlAttribute(value: string): string {
  return value
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/**
 * 后端 HTML 已转义属性实体；先解码一次再统一序列化，避免签名 URL 中的 &amp;
 * 被重复转义为 &amp;amp;，导致微信 RichText 请求了错误的 OSS 地址。
 */
function decodeAttribute(value: string): string {
  return value.replace(
    /&(?:#(\d+)|#x([0-9a-f]+)|amp|quot|apos|lt|gt);/gi,
    (entity, decimal: string | undefined, hexadecimal: string | undefined) => {
      if (decimal || hexadecimal) {
        const codePoint = Number.parseInt(decimal ?? hexadecimal ?? '', decimal ? 10 : 16)
        if (!Number.isFinite(codePoint) || codePoint <= 0 || codePoint > 0x10ffff
          || (codePoint >= 0xd800 && codePoint <= 0xdfff)) {
          return entity
        }
        return String.fromCodePoint(codePoint)
      }
      switch (entity.toLowerCase()) {
        case '&amp;': return '&'
        case '&quot;': return '"'
        case '&apos;': return "'"
        case '&lt;': return '<'
        case '&gt;': return '>'
        default: return entity
      }
    }
  )
}

function plainToHtml(value: string): string {
  return value
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => `${themedOpenTag('p')}${escapeHtml(part).replace(/\n/g, '<br>')}</p>`)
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
        const src = decodeAttribute(String(srcMatch?.[1] ?? srcMatch?.[2] ?? srcMatch?.[3] ?? ''))
        if (!/^https:\/\//i.test(src)) return ''
        const altMatch = match.match(/\salt\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i)
        const alt = decodeAttribute(String(altMatch?.[1] ?? altMatch?.[2] ?? altMatch?.[3] ?? '维修现场图片'))
        return `<img src="${escapeUrlAttribute(src)}" alt="${escapeAttribute(alt)}" style="max-width:100%;height:auto;display:block;margin:16px auto;border:1px solid #e2e8f0;border-radius:6px;background-color:#f8fafc;">`
      }
      return match.startsWith('</') ? `</${safeTag}>` : themedOpenTag(safeTag)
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
