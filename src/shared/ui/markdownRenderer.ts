export interface MarkdownRenderOptions {
  resolveImageUrl?: (src: string) => string | null
}

const escapeHtml = (raw: string): string =>
  raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const ALLOWED_IMAGE_URL_RE = /^((https?|yatt-attachment):\/\/|\/)[^\s()]+$/
const DATA_IMAGE_URL_RE = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/

const isAllowedImageUrl = (src: string): boolean =>
  ALLOWED_IMAGE_URL_RE.test(src) || DATA_IMAGE_URL_RE.test(src)

const HTML_IMG_TAG_RE = /<img\b([^>]*)>/gi
const HTML_ATTR_SRC_RE = /\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)')/i
const HTML_ATTR_ALT_RE = /\balt\s*=\s*(?:"([^"]*)"|'([^']*)')/i

const normalizeHtmlImages = (line: string): string =>
  line.replace(HTML_IMG_TAG_RE, (fullMatch, attrs: string) => {
    const srcMatch = HTML_ATTR_SRC_RE.exec(attrs)
    const rawSrc = (srcMatch?.[1] ?? srcMatch?.[2] ?? '').trim().replace(/&amp;/g, '&')
    if (!rawSrc || !isAllowedImageUrl(rawSrc)) return fullMatch
    const altMatch = HTML_ATTR_ALT_RE.exec(attrs)
    const rawAlt = (altMatch?.[1] ?? altMatch?.[2] ?? '').replace(/[[\]]/g, '')
    return `![${rawAlt}](${rawSrc})`
  })

const buildImageTag = (src: string, alt: string): string =>
  `<img src="${src}" alt="${alt}" data-image-src="${src}" class="max-h-64 rounded-lg border border-border/70 my-1.5 cursor-zoom-in object-contain bg-surface-variant/20" loading="lazy" />`

const renderImageToken = (
  alt: string,
  src: string,
  options?: MarkdownRenderOptions
): string => {
  if (!isAllowedImageUrl(src)) {
    return `![${alt}](${src})`
  }
  if (options?.resolveImageUrl || src.startsWith('yatt-attachment://')) {
    const resolved = options?.resolveImageUrl?.(src.replace(/&amp;/g, '&'))
    if (!resolved) {
      return '<span class="inline-flex items-center px-2 py-0.5 rounded bg-surface-variant text-text-muted text-xs">Bild wird geladen…</span>'
    }
    return buildImageTag(escapeHtml(resolved), alt)
  }
  return buildImageTag(src, alt)
}

const renderInline = (line: string, options?: MarkdownRenderOptions): string => {
  let out = escapeHtml(normalizeHtmlImages(line))
  out = out.replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-surface-variant font-mono text-[11px]">$1</code>')
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold">$1</strong>')
  out = out.replace(/~~([^~]+)~~/g, '<del class="opacity-70">$1</del>')
  out = out.replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
  out = out.replace(
    /!\[([^[\]]*)\]\(([^\s()]+)\)(?:\{[^{}\n]*\})?/g,
    (_, alt: string, src: string) => renderImageToken(alt, src, options)
  )
  out = out.replace(
    /\[([^[\]]+)\]\((https?:\/\/[^\s()]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-primary underline hover:opacity-80">$1</a>'
  )
  return out
}

const renderBlockLine = (line: string, options?: MarkdownRenderOptions): string => {
  if (/^###\s+/.test(line)) {
    return `<h4 class="font-semibold text-xs text-text-main mt-2 mb-1">${renderInline(line.replace(/^###\s+/, ''), options)}</h4>`
  }
  if (/^##\s+/.test(line)) {
    return `<h3 class="font-semibold text-sm text-text-main mt-2 mb-1">${renderInline(line.replace(/^##\s+/, ''), options)}</h3>`
  }
  if (/^#\s+/.test(line)) {
    return `<h2 class="font-bold text-sm text-text-main mt-2 mb-1">${renderInline(line.replace(/^#\s+/, ''), options)}</h2>`
  }
  if (/^>\s?/.test(line)) {
    return `<blockquote class="border-l-2 border-primary/50 pl-2.5 text-text-muted italic my-1">${renderInline(line.replace(/^>\s?/, ''), options)}</blockquote>`
  }
  if (/^[-*]\s+\[[xX]\]\s+/.test(line)) {
    return `<div class="flex items-start gap-1.5 my-0.5"><span class="text-success font-bold">✓</span><span class="line-through opacity-75">${renderInline(line.replace(/^[-*]\s+\[[xX]\]\s+/, ''), options)}</span></div>`
  }
  if (/^[-*]\s+\[\s\]\s+/.test(line)) {
    return `<div class="flex items-start gap-1.5 my-0.5"><span class="text-text-muted">☐</span><span>${renderInline(line.replace(/^[-*]\s+\[\s\]\s+/, ''), options)}</span></div>`
  }
  if (/^[-*]\s+/.test(line)) {
    return `<div class="flex items-start gap-1.5 my-0.5"><span class="text-text-muted">•</span><span>${renderInline(line.replace(/^[-*]\s+/, ''), options)}</span></div>`
  }
  if (line.trim() === '') return '<div class="h-1.5"></div>'
  return `<p class="my-0.5 leading-relaxed">${renderInline(line, options)}</p>`
}

export function renderMarkdown(raw: string, options?: MarkdownRenderOptions): string {
  if (!raw.trim()) return ''
  const lines = raw.replace(/\r\n/g, '\n').split('\n')
  const html: string[] = []
  let inCodeFence = false
  let codeLines: string[] = []

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      if (inCodeFence) {
        html.push(
          `<pre class="my-1.5 p-2.5 rounded-lg bg-surface-variant/80 border border-border/70 overflow-x-auto text-[11px] font-mono"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`
        )
        codeLines = []
        inCodeFence = false
      } else {
        inCodeFence = true
      }
      continue
    }
    if (inCodeFence) {
      codeLines.push(line)
    } else {
      html.push(renderBlockLine(line, options))
    }
  }

  if (inCodeFence && codeLines.length > 0) {
    html.push(
      `<pre class="my-1.5 p-2.5 rounded-lg bg-surface-variant/80 border border-border/70 overflow-x-auto text-[11px] font-mono"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`
    )
  }

  return html.join('')
}
