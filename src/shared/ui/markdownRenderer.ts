const escapeHtml = (raw: string): string =>
  raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const renderInline = (line: string): string => {
  let out = escapeHtml(line)
  out = out.replace(/`([^`]+)`/g, '<code class="px-1 py-0.5 rounded bg-surface-variant font-mono text-[11px]">$1</code>')
  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold">$1</strong>')
  out = out.replace(/~~([^~]+)~~/g, '<del class="opacity-70">$1</del>')
  out = out.replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>')
  out = out.replace(
    /\[([^[\]]+)\]\((https?:\/\/[^\s()]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer" class="text-primary underline hover:opacity-80">$1</a>'
  )
  return out
}

const renderBlockLine = (line: string): string => {
  if (/^###\s+/.test(line)) {
    return `<h4 class="font-semibold text-xs text-text-main mt-2 mb-1">${renderInline(line.replace(/^###\s+/, ''))}</h4>`
  }
  if (/^##\s+/.test(line)) {
    return `<h3 class="font-semibold text-sm text-text-main mt-2 mb-1">${renderInline(line.replace(/^##\s+/, ''))}</h3>`
  }
  if (/^#\s+/.test(line)) {
    return `<h2 class="font-bold text-sm text-text-main mt-2 mb-1">${renderInline(line.replace(/^#\s+/, ''))}</h2>`
  }
  if (/^>\s?/.test(line)) {
    return `<blockquote class="border-l-2 border-primary/50 pl-2.5 text-text-muted italic my-1">${renderInline(line.replace(/^>\s?/, ''))}</blockquote>`
  }
  if (/^[-*]\s+\[[xX]\]\s+/.test(line)) {
    return `<div class="flex items-start gap-1.5 my-0.5"><span class="text-success font-bold">✓</span><span class="line-through opacity-75">${renderInline(line.replace(/^[-*]\s+\[[xX]\]\s+/, ''))}</span></div>`
  }
  if (/^[-*]\s+\[\s\]\s+/.test(line)) {
    return `<div class="flex items-start gap-1.5 my-0.5"><span class="text-text-muted">☐</span><span>${renderInline(line.replace(/^[-*]\s+\[\s\]\s+/, ''))}</span></div>`
  }
  if (/^[-*]\s+/.test(line)) {
    return `<div class="flex items-start gap-1.5 my-0.5"><span class="text-text-muted">•</span><span>${renderInline(line.replace(/^[-*]\s+/, ''))}</span></div>`
  }
  if (line.trim() === '') return '<div class="h-1.5"></div>'
  return `<p class="my-0.5 leading-relaxed">${renderInline(line)}</p>`
}

export function renderMarkdown(raw: string): string {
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
      html.push(renderBlockLine(line))
    }
  }

  if (inCodeFence && codeLines.length > 0) {
    html.push(
      `<pre class="my-1.5 p-2.5 rounded-lg bg-surface-variant/80 border border-border/70 overflow-x-auto text-[11px] font-mono"><code>${escapeHtml(codeLines.join('\n'))}</code></pre>`
    )
  }

  return html.join('')
}
