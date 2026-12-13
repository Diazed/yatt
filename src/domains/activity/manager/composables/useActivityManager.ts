import { ref, onMounted, onUnmounted } from 'vue'
import * as E from 'fp-ts/Either'
import { getAllActivities, deleteActivity, type Activity } from '../../api'
import { getProjects, type Project } from '../../../project/api'

const matchesActivityQuery = (
  activity: Activity,
  projectName: string,
  query: string
): boolean => {
  const q = query.toLowerCase()
  if (activity.name.toLowerCase().includes(q)) return true
  if (projectName.toLowerCase().includes(q)) return true

  return activity.custom_fields.some(
    (cf) =>
      cf.field_name.toLowerCase().includes(q) ||
      cf.field_value.toLowerCase().includes(q)
  )
}

export function useActivityManager() {
  const projects = ref<Project[]>([])
  const activities = ref<Activity[]>([])
  const dialog = ref(false)
  const selectedActivity = ref<Activity | null>(null)

  const getProjectName = (id: string): string => {
    return projects.value.find((p) => p.id === id)?.name || ''
  }

  const filterActivity = (activity: Activity, query: string): boolean => {
    return matchesActivityQuery(activity, getProjectName(activity.project_id), query)
  }

  const loadData = async (): Promise<void> => {
    const [projectsRes, activitiesRes] = await Promise.all([
      getProjects()(),
      getAllActivities()(),
    ])
    if (E.isRight(projectsRes)) projects.value = projectsRes.right
    if (E.isRight(activitiesRes)) activities.value = activitiesRes.right
  }

  const openDialog = (item?: Activity): void => {
    selectedActivity.value = item ?? null
    dialog.value = true
  }

  const executeDelete = async (item: Activity): Promise<void> => {
    const result = await deleteActivity(item.id)()
    if (E.isRight(result)) {
      await loadData()
    }
  }

  const handleDataUpdated = (): void => {
    void loadData()
  }

  onMounted(() => {
    window.addEventListener('activities-updated', handleDataUpdated)
    window.addEventListener('projects-updated', handleDataUpdated)
  })

  onUnmounted(() => {
    window.removeEventListener('activities-updated', handleDataUpdated)
    window.removeEventListener('projects-updated', handleDataUpdated)
  })

  return {
    projects,
    activities,
    dialog,
    selectedActivity,
    loadData,
    openDialog,
    executeDelete,
    getProjectName,
    filterActivity,
  }
}
