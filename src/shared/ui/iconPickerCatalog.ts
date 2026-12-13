import type { Component } from 'vue'
import { icons } from 'lucide-vue-next'

const POPULAR_ICONS: string[] = [
  'timer', 'code', 'terminal', 'cpu', 'palette', 'globe',
  'server', 'database', 'git-branch', 'bug', 'wrench', 'search-check',
  'users', 'calendar', 'briefcase', 'folder', 'layers', 'rocket',
  'zap', 'shield', 'lock', 'cloud', 'mail', 'message-square',
  'phone', 'video', 'file-text', 'book-open', 'chart-bar', 'chart-pie',
  'check-square', 'list-checks', 'clipboard', 'settings', 'sparkles', 'star',
  'heart', 'flag', 'bell', 'coffee', 'headphones', 'monitor',
  'smartphone', 'package', 'box', 'compass', 'map', 'home',
]

const toKebabCase = (pascal: string): string =>
  pascal
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1-$2')
    .toLowerCase()

const stripIconPrefix = (raw: string): string =>
  raw.trim().replace(/^mdi-/i, '').replace(/^lucide:/i, '').trim()

let cachedAllIcons: string[] | null = null
let cachedPopularIcons: string[] | null = null
let cachedIconLookup: Map<string, Component> | null = null

const getAllIconNames = (): string[] => {
  if (!cachedAllIcons) {
    cachedAllIcons = Object.keys(icons).map(toKebabCase)
  }
  return cachedAllIcons
}

const getIconLookup = (): Map<string, Component> => {
  if (!cachedIconLookup) {
    const map = new Map<string, Component>()
    for (const [key, component] of Object.entries(icons)) {
      const comp = component as Component
      map.set(toKebabCase(key), comp)
      map.set(key.toLowerCase(), comp)
    }
    cachedIconLookup = map
  }
  return cachedIconLookup
}

const getValidPopularIcons = (): string[] => {
  if (!cachedPopularIcons) {
    const allSet = new Set(getAllIconNames())
    cachedPopularIcons = POPULAR_ICONS.filter((name) => allSet.has(name))
  }
  return cachedPopularIcons
}

export const searchLucideIcons = (query: string): string[] => {
  const q = stripIconPrefix(query).toLowerCase()
  if (!q) return getValidPopularIcons()
  const matches = getAllIconNames().filter((name) => name.includes(q))
  return matches.slice(0, 48)
}

export const formatIconDisplayName = (raw: string | null | undefined): string => {
  if (!raw) return ''
  return stripIconPrefix(raw)
}

export const normalizeIconName = (icon: string | null | undefined): string | null => {
  if (!icon) return null
  const cleaned = toKebabCase(stripIconPrefix(icon))
  return cleaned ? `lucide:${cleaned}` : null
}

export const resolveLucideIcon = (raw: string | null | undefined): Component | null => {
  if (!raw) return null
  const cleaned = stripIconPrefix(raw).toLowerCase()
  if (!cleaned) return null
  const lookup = getIconLookup()
  return lookup.get(cleaned) ?? lookup.get(cleaned.replace(/[-_\s]+/g, '')) ?? null
}
