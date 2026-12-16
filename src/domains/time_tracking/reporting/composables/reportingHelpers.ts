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
  defaultHidden?: boolean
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

const formatTodoCell = (entry: TimelineEntryDto): string => {
  if (!entry.todo_title) return '-'
  if (entry.todo_gitlab_iid != null) {
    return `#${entry.todo_gitlab_iid} ${entry.todo_title}`
  }
  return entry.todo_title
}

export const buildReportHeaders = (customFields: string[]): ReportHeader[] => [
  ...BASE_HEADERS,
  ...customFields.map((cf) => ({
    title: cf,
    key: `cf_${cf}`,
    sortable: true,
    defaultHidden: true,
  })),
]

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
