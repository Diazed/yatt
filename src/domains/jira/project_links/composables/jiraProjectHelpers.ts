import * as E from 'fp-ts/Either'
import type { AppError } from '../../../../core/api'
import type { SyncResultDto } from '../../../gitlab/api'
import type { JiraProjectDto } from '../../api'

const EVENT_TODOS_UPDATED = 'todos-updated'
const EVENT_JIRA_PROJECTS_UPDATED = 'jira-projects-updated'

export const JIRA_SCOPE_OPTIONS = [
  { value: 'assigned_to_me', label: 'Mir zugewiesen' },
  { value: 'watched', label: 'Beobachtet' },
  { value: 'reported_by_me', label: 'Von mir gemeldet' },
  { value: 'all', label: 'Alle offenen' },
] as const

export interface JiraProjectDraft {
  defaultActivityId: string
  syncScope: string
  jqlFilter: string
}

export interface JiraStatusFeedback {
  type: 'success' | 'error'
  text: string
}

export function parseJiraScopes(raw: string): string[] {
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return parts.length > 0 ? parts : ['assigned_to_me']
}

export function toggleJiraScope(currentRaw: string, value: string): string {
  const current = parseJiraScopes(currentRaw)
  if (value === 'all') {
    return current.includes('all') ? 'assigned_to_me' : 'all'
  }
  const withoutAll = current.filter((item) => item !== 'all')
  const next = withoutAll.includes(value)
    ? withoutAll.filter((item) => item !== value)
    : [...withoutAll, value]
  return next.length > 0 ? next.join(',') : 'assigned_to_me'
}

export function formatJiraSyncSummary(result: SyncResultDto): string {
  const reopenedPart =
    result.reopened_todos > 0 ? `, ${result.reopened_todos} wieder geöffnet` : ''
  const base = `+${result.created_todos} neu, ${result.updated_todos} aktualisiert, ${result.closed_todos} geschlossen${reopenedPart}`
  if (result.errors.length > 0) {
    return `${base} — Fehler: ${result.errors.join('; ')}`
  }
  return base
}

export function buildJiraLinkFeedback(
  syncRes: E.Either<AppError, SyncResultDto>
): JiraStatusFeedback {
  if (E.isRight(syncRes)) {
    return {
      type: syncRes.right.errors.length > 0 ? 'error' : 'success',
      text: `Verknüpft & synchronisiert: ${formatJiraSyncSummary(syncRes.right)}`,
    }
  }
  return {
    type: 'error',
    text: `Projekt verknüpft, aber Initial-Sync fehlgeschlagen: ${syncRes.left.code}`,
  }
}

export function buildJiraDrafts(
  items: JiraProjectDto[]
): Record<string, JiraProjectDraft> {
  const next: Record<string, JiraProjectDraft> = {}
  for (const jp of items) {
    next[jp.id] = {
      defaultActivityId: jp.default_activity_id ?? '',
      syncScope: jp.sync_scope,
      jqlFilter: jp.jql_filter ?? '',
    }
  }
  return next
}

export function formatJiraRelativeSyncDate(iso: string | null): string {
  if (!iso) return 'Noch nie synchronisiert'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const diffMin = Math.floor((Date.now() - date.getTime()) / 60_000)
  if (diffMin < 1) return 'Gerade eben'
  if (diffMin < 60) return `Vor ${diffMin} Min.`
  const diffHours = Math.floor(diffMin / 60)
  if (diffHours < 24) return `Vor ${diffHours} Std.`
  return date.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit' })
}

export function formatJiraScopeSummary(raw: string): string {
  const values = parseJiraScopes(raw)
  if (values.includes('all')) return 'Alle offenen'
  const labels = values
    .map((v) => JIRA_SCOPE_OPTIONS.find((o) => o.value === v)?.label)
    .filter(Boolean)
  return labels.length > 0 ? labels.join(', ') : 'Mir zugewiesen'
}

export function dispatchJiraUpdatedEvents(includeTodos: boolean): void {
  if (includeTodos) {
    window.dispatchEvent(new Event(EVENT_TODOS_UPDATED))
  }
  window.dispatchEvent(new Event(EVENT_JIRA_PROJECTS_UPDATED))
}
