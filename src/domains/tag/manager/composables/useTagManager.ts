import { ref, onMounted, onUnmounted } from 'vue'
import { getTags, createTag, deleteTag, updateTag } from '../../api'
import type { Tag } from '../../api'
import * as E from 'fp-ts/Either'

export function useTagManager() {
  const tags = ref<Tag[]>([])
  const dialog = ref(false)

  const editedItem = ref<Partial<Tag>>({
    name: '',
    color: ''
  })

  const filterTag = (item: Tag, query: string): boolean => {
    const lowerQuery = query.toLowerCase()
    if (item.name.toLowerCase().includes(lowerQuery)) return true
    if (item.color && item.color.toLowerCase().includes(lowerQuery)) return true
    return false
  }

  const loadItems = async () => {
    const result = await getTags()()
    if (E.isRight(result)) {
      tags.value = result.right
    }
  }

  const openDialog = (item?: Tag) => {
    if (item) {
      editedItem.value = { ...item }
    } else {
      editedItem.value = { name: '', color: '' }
    }
    dialog.value = true
  }

  const save = async () => {
    if (!editedItem.value.id) {
      const result = await createTag(editedItem.value.name || '', editedItem.value.color || null)()
      if (E.isRight(result)) {
        loadItems()
        dialog.value = false
      }
    } else {
      const result = await updateTag(editedItem.value.id, editedItem.value.name || '', editedItem.value.color || null)()
      if (E.isRight(result)) {
        loadItems()
        dialog.value = false
      }
    }
  }

  const executeDelete = async (item: Tag) => {
    const result = await deleteTag(item.id)()
    if (E.isRight(result)) {
      loadItems()
    }
  }

  const handleTagsUpdated = (): void => {
    void loadItems()
  }

  onMounted(() => {
    loadItems()
    window.addEventListener('tags-updated', handleTagsUpdated)
  })

  onUnmounted(() => {
    window.removeEventListener('tags-updated', handleTagsUpdated)
  })

  return {
    tags,
    dialog,
    editedItem,
    filterTag,
    loadItems,
    openDialog,
    save,
    executeDelete
  }
}
