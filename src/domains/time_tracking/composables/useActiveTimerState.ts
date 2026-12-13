import { ref } from 'vue'

const hasActiveTimer = ref(false)

export const useActiveTimerState = () => {
  return {
    hasActiveTimer
  }
}
