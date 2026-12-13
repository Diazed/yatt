export const genId = (prefix: string): string =>
  `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1000)}`

export const asStr = (val: unknown, fallback = ''): string =>
  typeof val === 'string' ? val : fallback

export const asOptStr = (val: unknown): string | null =>
  typeof val === 'string' ? val : null

export const asStrArr = (val: unknown): string[] =>
  Array.isArray(val) ? val.filter((v): v is string => typeof v === 'string') : []

export const toUtcNoZ = (date: Date): string =>
  date.toISOString().replace(/\.\d{3}Z$/, '')
