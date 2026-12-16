import { computed, ref, watch } from 'vue'
import * as E from 'fp-ts/Either'
import {
  getExternalComments,
  getExternalCommits,
  type ExternalCommentDto,
  type ExternalCommitDto,
  type TodoDto,
} from '../../api'
import { isGitLabTodo } from '../../board/composables/externalTodoHelpers'

const SORT_STORAGE_KEY = 'yatt_comments_newest_first'

export type ExternalTimelineEntry =
  | { kind: 'comment'; key: string; timestampMs: number; comment: ExternalCommentDto }
  | { kind: 'commit'; key: string; timestampMs: number; commit: ExternalCommitDto }

const toTimestampMs = (iso: string): number => {
  const ms = Date.parse(iso)
  return Number.isNaN(ms) ? 0 : ms
}

const buildTimelineEntries = (
  comments: ExternalCommentDto[],
  commits: ExternalCommitDto[],
  newestFirst: boolean
): ExternalTimelineEntry[] => {
  const entries: ExternalTimelineEntry[] = [
    ...comments.map(
      (comment): ExternalTimelineEntry => ({
        kind: 'comment',
        key: `comment:${comment.id}`,
        timestampMs: toTimestampMs(comment.created_at),
        comment,
      })
    ),
    ...commits.map(
      (commit): ExternalTimelineEntry => ({
        kind: 'commit',
        key: `commit:${commit.id}`,
        timestampMs: toTimestampMs(commit.committed_date),
        commit,
      })
    ),
  ]
  const dir = newestFirst ? -1 : 1
  return entries.sort((a, b) => (a.timestampMs - b.timestampMs) * dir)
}

export const useExternalTimeline = (getTodo: () => TodoDto) => {
  const newestFirst = ref(localStorage.getItem(SORT_STORAGE_KEY) === 'true')
  const comments = ref<ExternalCommentDto[]>([])
  const commits = ref<ExternalCommitDto[]>([])
  const loading = ref(false)
  const loadError = ref<string | null>(null)
  let activeRequestId = 0

  const timelineItems = computed(() =>
    buildTimelineEntries(comments.value, commits.value, newestFirst.value)
  )

  const toggleSortOrder = () => {
    newestFirst.value = !newestFirst.value
    localStorage.setItem(SORT_STORAGE_KEY, String(newestFirst.value))
  }

  const loadTimeline = async () => {
    const todo = getTodo()
    const todoId = todo.id
    const requestId = ++activeRequestId
    loading.value = true
    loadError.value = null

    const commitsTask = isGitLabTodo(todo)
      ? getExternalCommits(todoId)()
      : Promise.resolve(E.right<never, ExternalCommitDto[]>([]))
    const [commentsRes, commitsRes] = await Promise.all([
      getExternalComments(todoId)(),
      commitsTask,
    ])
    if (getTodo().id !== todoId || requestId !== activeRequestId) return

    loading.value = false
    if (E.isRight(commentsRes)) comments.value = commentsRes.right
    if (E.isRight(commitsRes)) commits.value = commitsRes.right
    if (E.isLeft(commentsRes)) loadError.value = commentsRes.left.code
    else if (E.isLeft(commitsRes)) loadError.value = commitsRes.left.code
  }

  watch(
    () => getTodo().id,
    () => {
      comments.value = []
      commits.value = []
      loadError.value = null
      void loadTimeline()
    },
    { immediate: true }
  )

  return { timelineItems, newestFirst, loading, loadError, toggleSortOrder, loadTimeline }
}
