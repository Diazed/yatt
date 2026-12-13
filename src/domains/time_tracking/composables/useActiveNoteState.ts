import { ref, watch } from 'vue'

const storedValue = localStorage.getItem('yatt-note-minimized')
const isNoteMinimized = ref(storedValue !== 'false')

watch(isNoteMinimized, (newVal) => {
  localStorage.setItem('yatt-note-minimized', String(newVal))
})

export const useActiveNoteState = () => {
  return {
    isNoteMinimized
  }
}
