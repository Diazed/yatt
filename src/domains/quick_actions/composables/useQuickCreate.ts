import { ref } from 'vue'
import * as E from 'fp-ts/Either'
import { getProjects, createProject, type Project } from '../../project/api'
import { createTag, type Tag } from '../../tag/api'
import { useMeetingStore, type Meeting } from '../../meeting/store'
import { useSettings } from '../../setting/composables/useSettings'
import { normalizeIconName } from '../../../shared/ui/iconPickerCatalog'

export type QuickCreateEntityType = 'todo' | 'activity' | 'project' | 'tag' | 'meeting'

export const QUICK_CREATE_DAY_NAMES = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

const getDefaultWorkDays = (settings: Record<string, string>): string[] =>
  QUICK_CREATE_DAY_NAMES.map((_, i) => i)
    .filter((i) => Number(settings[`target_hours_${i + 1}`] ?? 0) > 0)
    .map(String)

const createEmptyMeeting = (): Partial<Meeting> => ({
  name: '',
  days_of_week: '',
  start_time: '12:00',
  estimated_duration: null,
  auto_stop: false,
  activity_id: null,
  default_tags: [],
})

const persistProject = async (item: Partial<Project>): Promise<boolean> => {
  const name = item.name?.trim()
  if (!name) return false
  const res = await createProject(name, normalizeIconName(item.icon))()
  if (!E.isRight(res)) return false
  window.dispatchEvent(new Event('projects-updated'))
  return true
}

const persistTag = async (item: Partial<Tag>): Promise<boolean> => {
  const name = item.name?.trim()
  if (!name) return false
  const res = await createTag(name, item.color || null)()
  if (!E.isRight(res)) return false
  window.dispatchEvent(new Event('tags-updated'))
  return true
}

const persistMeeting = async (
  store: ReturnType<typeof useMeetingStore>,
  item: Partial<Meeting>,
  days: string[],
  tags: string[]
): Promise<boolean> => {
  const name = item.name?.trim()
  if (!name) return false
  try {
    await store.createMeeting({
      name,
      daysOfWeek: days.join(','),
      startTime: item.start_time || '12:00',
      estimatedDuration: item.estimated_duration || null,
      autoStop: item.auto_stop || false,
      activityId: item.activity_id || null,
      tags,
    })
    return true
  } catch (error) {
    console.error('Failed to create meeting', error)
    return false
  }
}

/**
 * Manages entity creation dialogs triggered from the global quick-create picker.
 */
export function useQuickCreate() {
  const meetingStore = useMeetingStore()
  const { settings, loadSettings } = useSettings()

  const projects = ref<Project[]>([])
  const activityDialogOpen = ref(false)
  const projectDialogOpen = ref(false)
  const tagDialogOpen = ref(false)
  const meetingDialogOpen = ref(false)

  const projectItem = ref<Partial<Project>>({ name: '', icon: '' })
  const tagItem = ref<Partial<Tag>>({ name: '', color: '' })
  const meetingItem = ref<Partial<Meeting>>(createEmptyMeeting())
  const meetingDays = ref<string[]>([])
  const meetingTags = ref<string[]>([])

  const openEntity = async (type: QuickCreateEntityType): Promise<void> => {
    if (type === 'todo') {
      window.dispatchEvent(new Event('open-create-todo'))
      return
    }
    if (type === 'activity') {
      const res = await getProjects()()
      if (E.isRight(res)) projects.value = res.right
      activityDialogOpen.value = true
      return
    }
    if (type === 'project') {
      projectItem.value = { name: '', icon: '' }
      projectDialogOpen.value = true
      return
    }
    if (type === 'tag') {
      tagItem.value = { name: '', color: '' }
      tagDialogOpen.value = true
      return
    }
    await loadSettings()
    meetingItem.value = createEmptyMeeting()
    meetingDays.value = getDefaultWorkDays(settings.value)
    meetingTags.value = []
    meetingDialogOpen.value = true
  }

  const handleActivitySaved = (): void => {
    window.dispatchEvent(new Event('activities-updated'))
  }

  const saveProject = async (): Promise<void> => {
    if (await persistProject(projectItem.value)) projectDialogOpen.value = false
  }

  const saveTag = async (): Promise<void> => {
    if (await persistTag(tagItem.value)) tagDialogOpen.value = false
  }

  const saveMeeting = async (): Promise<void> => {
    const ok = await persistMeeting(meetingStore, meetingItem.value, meetingDays.value, meetingTags.value)
    if (ok) meetingDialogOpen.value = false
  }

  return {
    projects, activityDialogOpen, projectDialogOpen, tagDialogOpen, meetingDialogOpen,
    projectItem, tagItem, meetingItem, meetingDays, meetingTags,
    openEntity, handleActivitySaved, saveProject, saveTag, saveMeeting,
  }
}
