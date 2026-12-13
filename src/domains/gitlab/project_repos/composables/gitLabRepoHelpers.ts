import * as E from 'fp-ts/Either'
import type { AppError } from '../../../../core/api'
import type { GitLabRepoDto, SyncResultDto } from '../../api'

const EVENT_TODOS_UPDATED = 'todos-updated'
const EVENT_GITLAB_REPOS_UPDATED = 'gitlab-repos-updated'

export const ISSUE_SCOPE_OPTIONS = [
  { value: 'assigned_to_me', label: 'Mir zugewiesen' },
  { value: 'explicitly_subscribed', label: 'Explizit abonniert' },
  { value: 'created_by_me', label: 'Von mir erstellt' },
  { value: 'all', label: 'Alle offenen' },
] as const

export const MR_SCOPE_OPTIONS = [
  { value: 'assigned_to_me', label: 'Mir zugewiesen' },
  { value: 'reviewer', label: 'Als Reviewer' },
  { value: 'created_by_me', label: 'Von mir erstellt' },
  { value: 'all', label: 'Alle offenen' },
] as const

export interface RepoDraft {
  defaultActivityId: string
  syncScope: string
  labelFilter: string
  excludeLabelFilter: string
  syncMergeRequests: boolean
  mrSyncScope: string
}

export interface RepoStatusFeedback {
  type: 'success' | 'error'
  text: string
}

export function parseScopeValues(raw: string): string[] {
  const parts = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  return parts.length > 0 ? parts : ['assigned_to_me']
}

export function toggleScopeValue(
  currentRaw: string,
  value: string,
  defaultValue = 'assigned_to_me'
): string {
  const current = parseScopeValues(currentRaw)
  if (value === 'all') {
    return current.includes('all') ? defaultValue : 'all'
  }
  const withoutAll = current.filter((item) => item !== 'all')
  const exists = withoutAll.includes(value)
  const next = exists
    ? withoutAll.filter((item) => item !== value)
    : [...withoutAll, value]
  return next.length > 0 ? next.join(',') : defaultValue
}

export function formatRepoSyncSummary(result: SyncResultDto): string {
  const reopenedPart =
    result.reopened_todos > 0 ? `, ${result.reopened_todos} wieder geöffnet` : ''
  const base = `+${result.created_todos} neu, ${result.updated_todos} aktualisiert, ${result.closed_todos} geschlossen${reopenedPart}`
  if (result.errors.length > 0) {
    return `${base} — Fehler: ${result.errors.join('; ')}`
  }
  return base
}

export function buildLinkSyncFeedback(
  syncRes: E.Either<AppError, SyncResultDto>
): RepoStatusFeedback {
  if (E.isRight(syncRes)) {
    return {
      type: syncRes.right.errors.length > 0 ? 'error' : 'success',
      text: `Verknüpft & synchronisiert: ${formatRepoSyncSummary(syncRes.right)}`,
    }
  }
  return {
    type: 'error',
    text: `Repository verknüpft, aber Initial-Sync fehlgeschlagen: ${syncRes.left.code}`,
  }
}

export function buildRepoDrafts(
  repos: GitLabRepoDto[]
): Record<string, RepoDraft> {
  const next: Record<string, RepoDraft> = {}
  for (const repo of repos) {
    next[repo.id] = {
      defaultActivityId: repo.default_activity_id ?? '',
      syncScope: repo.sync_scope,
      labelFilter: repo.label_filter ?? '',
      excludeLabelFilter: repo.exclude_label_filter ?? '',
      syncMergeRequests: repo.sync_merge_requests,
      mrSyncScope: repo.mr_sync_scope || 'assigned_to_me,reviewer',
    }
  }
  return next
}

export function formatFullSyncDate(iso: string | null): string {
  if (!iso) return 'Noch nie synchronisiert'
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('de-DE')
}

export function formatRelativeSyncDate(iso: string | null): string {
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

export function formatScopeSummary(raw: string): string {
  const values = parseScopeValues(raw)
  if (values.includes('all')) return 'Alle offenen'
  const labels = values
    .map((v) => ISSUE_SCOPE_OPTIONS.find((o) => o.value === v)?.label)
    .filter(Boolean)
  return labels.length > 0 ? labels.join(', ') : 'Mir zugewiesen'
}

export function dispatchRepoUpdatedEvents(includeTodos: boolean): void {
  if (includeTodos) {
    window.dispatchEvent(new Event(EVENT_TODOS_UPDATED))
  }
  window.dispatchEvent(new Event(EVENT_GITLAB_REPOS_UPDATED))
}
