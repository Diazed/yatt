import { ref, onMounted, onUnmounted } from 'vue'
import * as E from 'fp-ts/Either'
import {
  getProjects,
  createProject,
  updateProject,
  deleteProject,
  type Project,
} from '../../api'
import { normalizeIconName } from '../../../../shared/ui/iconPickerCatalog'

export function useProjectManager() {
  const projects = ref<Project[]>([])
  const dialog = ref(false)

  const editedItem = ref<Partial<Project>>({
    name: '',
    icon: '',
  })

  const filterProject = (item: Project, query: string): boolean => {
    return item.name.toLowerCase().includes(query.toLowerCase())
  }

  const loadItems = async (): Promise<void> => {
    const result = await getProjects()()
    if (E.isLeft(result)) {
      console.error('Error loading projects', result.left)
      return
    }
    projects.value = result.right
  }

  const openDialog = (item?: Project): void => {
    editedItem.value = item ? { ...item } : { name: '', icon: '' }
    dialog.value = true
  }

  const save = async (): Promise<void> => {
    const safeIcon = normalizeIconName(editedItem.value.icon)
    const name = editedItem.value.name || ''

    const result = editedItem.value.id
      ? await updateProject(editedItem.value.id, name, safeIcon)()
      : await createProject(name, safeIcon)()

    if (E.isLeft(result)) {
      console.error('Error saving project', result.left)
      return
    }

    await loadItems()
    dialog.value = false
  }

  const executeDelete = async (item: Project): Promise<void> => {
    const result = await deleteProject(item.id)()
    if (E.isLeft(result)) {
      console.error('Error deleting project', result.left)
      return
    }
    await loadItems()
  }

  const handleProjectsUpdated = (): void => {
    void loadItems()
  }

  onMounted(() => {
    loadItems()
    window.addEventListener('projects-updated', handleProjectsUpdated)
  })

  onUnmounted(() => {
    window.removeEventListener('projects-updated', handleProjectsUpdated)
  })

  return {
    projects,
    dialog,
    editedItem,
    filterProject,
    loadItems,
    openDialog,
    save,
    executeDelete,
  }
}
