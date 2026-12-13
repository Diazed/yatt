import { format } from 'date-fns'
import type { TimelineEntryDto } from '../../api'
import type { Tag } from '../../../tag/api'
import {
  computeNetWorkedSeconds,
  formatDurationDisplay,
} from '../../composables/timeDurationHelpers'

export interface ReportHeader {
  title: string
  key: string
  sortable?: boolean
}

export type ReportRow = Record<string, unknown> & {
  id: string
  date: string
  start_time: string
  end_time: string
  durationSeconds: number
  project: string
  activity: string
  meetingName: string | null
  todo: string
  tags: Tag[]
  note: string
}

const BASE_HEADERS: ReportHeader[] = [
  { title: 'Projekt', key: 'project', sortable: true },
  { title: 'Tätigkeit', key: 'activity', sortable: true },
  { title: 'Todo', key: 'todo', sortable: true },
  { title: 'Datum', key: 'date', sortable: true },
  { title: 'Startzeit', key: 'start_time', sortable: true },
  { title: 'Endzeit', key: 'end_time', sortable: true },
  { title: 'Dauer', key: 'duration', sortable: true },
  { title: 'Notiz', key: 'note', sortable: false },
  { title: 'Tags', key: 'tags', sortable: false },
]

export const parseJsonArray = (raw: string | undefined): string[] => {
  try {
    const parsed: unknown = JSON.parse(raw || '[]')
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : []
  } catch {
    return []
  }
}

const formatTodoCell = (entry: TimelineEntryDto): string => {
  if (!entry.todo_title) return '-'
  if (entry.todo_gitlab_iid != null) {
    return `#${entry.todo_gitlab_iid} ${entry.todo_title}`
  }
  return entry.todo_title
}

export const buildReportHeaders = (params: {
  hiddenColumns: string[]
  visibleCustomFields: string[]
  columnOrder: string[]
}): ReportHeader[] => {
  const currentHeaders: ReportHeader[] = BASE_HEADERS.filter(
    (h) => !params.hiddenColumns.includes(h.key)
  )

  for (const cf of params.visibleCustomFields) {
    currentHeaders.push({ title: cf, key: `cf_${cf}`, sortable: true })
  }

  return currentHeaders.sort((a, b) => {
    const idxA = params.columnOrder.indexOf(a.key)
    const idxB = params.columnOrder.indexOf(b.key)
    if (idxA !== -1 && idxB !== -1) return idxA - idxB
    if (idxA !== -1) return -1
    if (idxB !== -1) return 1
    return 0
  })
}

export const buildReportRows = (
  entries: TimelineEntryDto[],
  visibleCustomFields: string[]
): ReportRow[] =>
  entries.map((entry) => {
    const sDate = new Date(entry.start_time)
    const eDate = entry.end_time ? new Date(entry.end_time) : null

    const row: ReportRow = {
      id: entry.id,
      date: format(sDate, 'dd.MM.yyyy'),
      start_time: format(sDate, 'HH:mm:ss'),
      end_time: eDate ? format(eDate, 'HH:mm:ss') : 'Läuft...',
      durationSeconds: computeNetWorkedSeconds(entry),
      project: entry.project_name || '-',
      activity: entry.activity_name,
      meetingName: entry.meeting_name || null,
      todo: formatTodoCell(entry),
      tags: entry.tags,
      note: entry.note || '',
    }

    for (const cf of visibleCustomFields) {
      const field = entry.activity_custom_fields?.find(
        (f) => f.field_name === cf
      )
      row[`cf_${cf}`] = field ? field.field_value : ''
    }

    return row
  })

export const formatDecimalHours = (
  seconds: number,
  numberFormat?: string
): string => {
  const raw = (seconds / 3600).toFixed(2)
  return numberFormat === 'us' ? raw : raw.replace('.', ',')
}

export const formatReportDuration = (
  seconds: number,
  timeFormat: string | undefined,
  numberFormat?: string,
  showSeconds = false
): string => {
  if (timeFormat === 'decimal') {
    return `${formatDecimalHours(seconds, numberFormat)} h`
  }
  return formatDurationDisplay(seconds, showSeconds)
}
