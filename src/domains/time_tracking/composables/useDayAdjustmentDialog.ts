import { computed, ref, watch, type Ref } from 'vue'
import * as E from 'fp-ts/Either'
import { format, getISODay, parseISO } from 'date-fns'
import { useSettings } from '../../setting/composables/useSettings'
import {
  deleteDayAdjustment,
  upsertDayAdjustment,
  upsertDayAdjustmentsRange,
  type DayAdjustment,
} from '../api'
import {
  emitDayAdjustmentsUpdated,
  formatTargetMinutes,
  getBaseTargetHoursForWeekday,
} from './dayAdjustmentHelpers'

interface DialogParams {
  open: Ref<boolean>
  initialDate: Ref<string>
  initialEndDate?: Ref<string>
  existingAdjustment: Ref<DayAdjustment | null>
  onSuccess: () => void
}

const buildEffectHint = (minutes: number | null): string => {
  if (minutes === null) return 'Bitte eine gültige Stundenanzahl ab 0 eingeben.'
  if (minutes === 0) return 'Soll = 0h — kein Abzug vom Überstunden-Saldo, z. B. bei Urlaub, Krankheit oder Feiertag.'
  const formatted = formatTargetMinutes(minutes)
  return `Soll = ${formatted} pro Tag — bei 0h Arbeit werden −${formatted} vom Überstunden-Saldo abgezogen.`
}

const buildPresets = (baseHours: number) => [
  { label: 'Frei / Urlaub', hours: 0, hoursLabel: '0h', defaultNote: 'Frei' },
  { label: 'Halber Tag', hours: baseHours / 2, hoursLabel: `${baseHours / 2}h`, defaultNote: '' },
  { label: 'Gleittag', hours: baseHours, hoursLabel: `${baseHours}h`, defaultNote: 'Gleittag' },
]

const persistAdjustment = async (payload: {
  existing: DayAdjustment | null
  startDate: string
  endDate: string
  targetMinutes: number
  note: string | null
  skipZeroTargetDays: boolean
}): Promise<boolean> => {
  if (payload.existing) {
    return E.isRight(await upsertDayAdjustment({ date: payload.startDate, targetMinutes: payload.targetMinutes, note: payload.note })())
  }
  return E.isRight(await upsertDayAdjustmentsRange(payload)())
}

export function useDayAdjustmentDialog(params: DialogParams) {
  const { settings, loadSettings } = useSettings()
  const startDate = ref('')
  const endDate = ref('')
  const targetHoursInput = ref('0')
  const note = ref('')
  const skipZeroTargetDays = ref(true)
  const saving = ref(false)

  const isMultiDay = computed(() => Boolean(startDate.value && endDate.value && endDate.value > startDate.value))
  const baseDayHours = computed(() => {
    const isoDay = startDate.value ? getISODay(parseISO(startDate.value)) : getISODay(new Date())
    return getBaseTargetHoursForWeekday(settings.value, isoDay) || 8
  })
  const durationPresets = computed(() => buildPresets(baseDayHours.value))
  const parsedTargetMinutes = computed(() => {
    const val = Number.parseFloat(String(targetHoursInput.value).replace(',', '.'))
    return Number.isFinite(val) && val >= 0 ? Math.round(val * 60) : null
  })
  const canSave = computed(() =>
    Boolean(startDate.value && (params.existingAdjustment.value || (endDate.value && endDate.value >= startDate.value)) && parsedTargetMinutes.value !== null)
  )
  const effectHint = computed(() => buildEffectHint(parsedTargetMinutes.value))

  const applyPreset = (preset: { hours: number; defaultNote: string }) => {
    targetHoursInput.value = String(preset.hours)
    if (!note.value && preset.defaultNote) note.value = preset.defaultNote
  }

  watch(startDate, (next) => {
    if (next && (!endDate.value || endDate.value < next)) endDate.value = next
  })

  watch(params.open, (isOpen) => {
    if (!isOpen) return
    void loadSettings()
    const existing = params.existingAdjustment.value
    const today = params.initialDate.value || format(new Date(), 'yyyy-MM-dd')
    const initialEnd = params.initialEndDate?.value || today
    const defaultEnd = initialEnd >= today ? initialEnd : today
    startDate.value = existing ? existing.date : today
    endDate.value = existing ? existing.date : defaultEnd
    targetHoursInput.value = existing ? String(Number((existing.target_minutes / 60).toFixed(2))) : '0'
    note.value = existing?.note || ''
    skipZeroTargetDays.value = true
  })

  const finishIfOk = (ok: boolean) => {
    if (!ok) return
    emitDayAdjustmentsUpdated()
    params.onSuccess()
  }

  const save = async () => {
    if (!canSave.value || parsedTargetMinutes.value === null) return
    saving.value = true
    const ok = await persistAdjustment({
      existing: params.existingAdjustment.value,
      startDate: startDate.value,
      endDate: endDate.value,
      targetMinutes: parsedTargetMinutes.value,
      note: note.value || null,
      skipZeroTargetDays: skipZeroTargetDays.value,
    })
    saving.value = false
    finishIfOk(ok)
  }

  const remove = async () => {
    const existing = params.existingAdjustment.value
    if (!existing) return
    saving.value = true
    const ok = E.isRight(await deleteDayAdjustment(existing.date)())
    saving.value = false
    finishIfOk(ok)
  }

  return {
    startDate, endDate, targetHoursInput, note, skipZeroTargetDays, saving,
    isMultiDay, baseDayHours, durationPresets, canSave, effectHint, applyPreset, save, remove,
  }
}
