import { computed, ref } from 'vue'
import * as E from 'fp-ts/Either'
import { getAllActivities, getRecentlyUsedActivities, type Activity } from '../../activity/api'
import { getProjects, type Project } from '../../project/api'
import { getTodos, startTodoTimer, type TodoDto } from '../../todo/api'
import { startTimeEntry } from '../../time_tracking/api'
import { useFeedbackSounds } from '../../setting/composables/useFeedbackSounds'

export type GlobalSearchItem =
  | { kind: 'activity'; key: string; activity: Activity; projectName: string; isRecent: boolean }
  | { kind: 'todo'; key: string; todo: TodoDto; projectName: string }

const dispatchEvents = (names: string[]): void => {
  for (const name of names) window.dispatchEvent(new Event(name))
}

const matchesActivity = (activity: Activity, projectName: string, q: string): boolean =>
  activity.name.toLowerCase().includes(q) || projectName.toLowerCase().includes(q)

const matchesTodo = (todo: TodoDto, projectName: string, q: string): boolean => {
  if (todo.title.toLowerCase().includes(q)) return true
  if ((todo.project_name || projectName).toLowerCase().includes(q)) return true
  if ((todo.activity_name || '').toLowerCase().includes(q)) return true
  if (todo.gitlab_iid != null && `#${todo.gitlab_iid}`.includes(q)) return true
  if ((todo.jira_issue_key || '').toLowerCase().includes(q)) return true
  return todo.tags.some((t) => t.name.toLowerCase().includes(q))
}

const buildActivityItems = (
  activities: Activity[],
  recent: Activity[],
  projectMap: Map<string, string>,
  q: string
): Extract<GlobalSearchItem, { kind: 'activity' }>[] => {
  const recentIds = new Set(recent.map((a) => a.id))
  const toItem = (activity: Activity, isRecent: boolean) => ({
    kind: 'activity' as const,
    key: `act:${activity.id}`,
    activity,
    projectName: projectMap.get(activity.project_id) ?? '',
    isRecent,
  })
  if (!q) {
    const rest = activities.filter((a) => !recentIds.has(a.id)).sort((a, b) => a.name.localeCompare(b.name))
    return [...recent.map((a) => toItem(a, true)), ...rest.map((a) => toItem(a, false))]
  }
  return activities
    .filter((a) => matchesActivity(a, projectMap.get(a.project_id) ?? '', q))
    .map((a) => toItem(a, recentIds.has(a.id)))
    .sort((a, b) => Number(b.isRecent) - Number(a.isRecent) || a.activity.name.localeCompare(b.activity.name))
}

const buildTodoItems = (
  todos: TodoDto[],
  projectMap: Map<string, string>,
  q: string
): Extract<GlobalSearchItem, { kind: 'todo' }>[] =>
  todos
    .filter((t) => !q || matchesTodo(t, t.project_name || (t.project_id ? projectMap.get(t.project_id) ?? '' : ''), q))
    .sort((a, b) => Number(b.status_system_role === 'in_progress') - Number(a.status_system_role === 'in_progress'))
    .map((todo) => ({
      kind: 'todo' as const,
      key: `todo:${todo.id}`,
      todo,
      projectName: todo.project_name || (todo.project_id ? projectMap.get(todo.project_id) ?? '' : ''),
    }))

const fetchSearchSnapshot = async () => {
  const [actRes, recRes, projRes, todoRes] = await Promise.all([
    getAllActivities()(),
    getRecentlyUsedActivities(8)(),
    getProjects()(),
    getTodos(null, false)(),
  ])
  return {
    activities: E.isRight(actRes) ? actRes.right : null,
    recent: E.isRight(recRes) ? recRes.right : null,
    projects: E.isRight(projRes) ? projRes.right : null,
    todos: E.isRight(todoRes) ? todoRes.right : null,
  }
}

const startSearchTarget = async (
  item: GlobalSearchItem,
  playTimerStart: () => void,
  close: () => void
): Promise<void> => {
  if (item.kind === 'todo' && !item.todo.activity_id) {
    close()
    window.dispatchEvent(new CustomEvent('start-todo-activity-picker', { detail: item.todo }))
    return
  }
  const res = item.kind === 'activity'
    ? await startTimeEntry(item.activity.id)()
    : await startTodoTimer(item.todo.id)()
  if (!E.isRight(res)) return
  playTimerStart()
  dispatchEvents(
    item.kind === 'activity'
      ? ['timer-started', 'timer-updated']
      : ['timer-started', 'timer-updated', 'todos-updated']
  )
  close()
}

/**
 * State and actions for the Ctrl+K global quick-search and timer-start dialog.
 */
export function useGlobalSearch() {
  const { playTimerStart } = useFeedbackSounds()
  const isOpen = ref(false)
  const loading = ref(false)
  const starting = ref(false)
  const query = ref('')
  const activities = ref<Activity[]>([])
  const recentActivities = ref<Activity[]>([])
  const projects = ref<Project[]>([])
  const todos = ref<TodoDto[]>([])

  const projectMap = computed(() => new Map(projects.value.map((p) => [p.id, p.name])))
  const q = computed(() => query.value.trim().toLowerCase())
  const activityItems = computed(() => buildActivityItems(activities.value, recentActivities.value, projectMap.value, q.value))
  const todoItems = computed(() => buildTodoItems(todos.value, projectMap.value, q.value))
  const flatResults = computed<GlobalSearchItem[]>(() => [...activityItems.value, ...todoItems.value])

  const close = (): void => { isOpen.value = false }

  const open = async (): Promise<void> => {
    query.value = ''
    isOpen.value = true
    loading.value = true
    const snap = await fetchSearchSnapshot()
    if (snap.activities) activities.value = snap.activities
    if (snap.recent) recentActivities.value = snap.recent
    if (snap.projects) projects.value = snap.projects
    if (snap.todos) todos.value = snap.todos
    loading.value = false
  }

  const toggle = (): void => { if (isOpen.value) close(); else void open() }

  const startItem = async (item: GlobalSearchItem): Promise<void> => {
    if (starting.value) return
    starting.value = true
    await startSearchTarget(item, playTimerStart, close)
    starting.value = false
  }

  return {
    isOpen, loading, query, activityItems, todoItems, flatResults,
    open, close, toggle, startItem,
  }
}
