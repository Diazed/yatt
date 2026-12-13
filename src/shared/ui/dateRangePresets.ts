import {
  startOfDay,
  endOfDay,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  subDays,
  subWeeks,
  subMonths,
} from 'date-fns'

export interface DateRangePreset {
  title: string
  value: string
}

export const DATE_RANGE_PRESETS: DateRangePreset[] = [
  { title: 'Heute', value: 'today' },
  { title: 'Gestern', value: 'yesterday' },
  { title: 'Diese Woche', value: 'this_week' },
  { title: 'Letzte Woche', value: 'last_week' },
  { title: 'Dieser Monat', value: 'this_month' },
  { title: 'Letzter Monat', value: 'last_month' },
]

export const resolvePresetRange = (
  preset: string,
  now: Date
): [Date, Date] => {
  switch (preset) {
    case 'yesterday': {
      const y = subDays(now, 1)
      return [startOfDay(y), endOfDay(y)]
    }
    case 'this_week':
      return [
        startOfWeek(now, { weekStartsOn: 1 }),
        endOfWeek(now, { weekStartsOn: 1 }),
      ]
    case 'last_week': {
      const lw = subWeeks(now, 1)
      return [
        startOfWeek(lw, { weekStartsOn: 1 }),
        endOfWeek(lw, { weekStartsOn: 1 }),
      ]
    }
    case 'this_month':
      return [startOfMonth(now), endOfMonth(now)]
    case 'last_month': {
      const lm = subMonths(now, 1)
      return [startOfMonth(lm), endOfMonth(lm)]
    }
    default:
      return [startOfDay(now), endOfDay(now)]
  }
}
