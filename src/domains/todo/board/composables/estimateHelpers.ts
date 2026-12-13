import { useSettings } from '../../../setting/composables/useSettings'
import { formatDurationDisplay } from '../../../time_tracking/composables/timeDurationHelpers'

const UNIT_MULTIPLIERS: Record<string, number> = {
  d: 8 * 3600,
  t: 8 * 3600,
  h: 3600,
  std: 3600,
  m: 60,
  min: 60,
  s: 1,
  sec: 1,
  sek: 1,
}

const parseUnitToken = (token: string): number | null => {
  const idx = token.search(/[a-z]/)
  if (idx <= 0) return null
  const num = Number.parseFloat(token.slice(0, idx).replace(',', '.'))
  const mult = UNIT_MULTIPLIERS[token.slice(idx)]
  if (Number.isNaN(num) || num <= 0 || !mult) return null
  return Math.round(num * mult)
}

export function parseEstimateToSeconds(raw: string): number | null {
  const cleaned = raw.trim().toLowerCase()
  if (!cleaned) return null

  const parts = cleaned.split(/\s+/).filter(Boolean)
  let totalSeconds = 0
  let matchedAny = false

  for (let i = 0; i < parts.length; i += 1) {
    const combined =
      i + 1 < parts.length && UNIT_MULTIPLIERS[parts[i + 1]]
        ? `${parts[i]}${parts[i + 1]}`
        : parts[i]
    const parsed = parseUnitToken(combined)
    if (parsed !== null) {
      totalSeconds += parsed
      matchedAny = true
      if (combined !== parts[i]) i += 1
    }
  }

  if (matchedAny) return totalSeconds > 0 ? totalSeconds : null

  const plainNum = Number.parseFloat(cleaned.replace(',', '.'))
  return !Number.isNaN(plainNum) && plainNum > 0 ? Math.round(plainNum * 3600) : null
}

export function formatEstimateDuration(
  seconds: number | null | undefined,
  showSeconds?: boolean
): string {
  if (!seconds || seconds <= 0) return ''
  const withSeconds = showSeconds ?? useSettings().settings.value.show_seconds === 'true'
  return formatDurationDisplay(seconds, withSeconds)
}
