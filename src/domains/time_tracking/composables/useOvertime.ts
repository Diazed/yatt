import { ref, computed } from 'vue'
import { getOvertimeBalance } from '../api'
import { useSettings } from '../../setting/composables/useSettings'
import { formatSignedDurationDisplay } from './timeDurationHelpers'
import * as E from 'fp-ts/Either'

export const useOvertime = () => {
  const balanceSeconds = ref<number | null>(null)
  const loading = ref(false)
  const { settings, loadSettings } = useSettings()

  const isEnabled = computed(() => settings.value.enable_overtime_tracking === 'true')
  const showSeconds = computed(() => settings.value.show_seconds === 'true')

  const fetchBalance = async () => {
    loading.value = true
    await loadSettings()
    const result = await getOvertimeBalance()()
    if (E.isRight(result)) {
      balanceSeconds.value = result.right
    }
    loading.value = false
  }

  const formatBalance = (seconds: number) =>
    formatSignedDurationDisplay(seconds, showSeconds.value)

  const formattedBalance = computed(() => {
    if (balanceSeconds.value === null) return ''
    return formatBalance(balanceSeconds.value)
  })

  return {
    balanceSeconds,
    loading,
    isEnabled,
    fetchBalance,
    formattedBalance,
    formatBalance,
  }
}
