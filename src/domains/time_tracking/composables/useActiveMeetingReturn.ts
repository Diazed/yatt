import { computed, ref, type Ref } from 'vue'
import type { TimelineEntryDto } from '../api'
import { useMeetingStore } from '../../meeting/store'
import { useMeetingTimeTracking } from '../../meeting/composables/useMeetingTimeTracking'

export function useActiveMeetingReturn(
  activeEntry: Ref<TimelineEntryDto | null>
) {
  const meetingStore = useMeetingStore()
  const { stopMeetingAndResumePrevious } = useMeetingTimeTracking()
  const returningFromMeeting = ref(false)

  const ongoingMeeting = computed(() => {
    const entry = activeEntry.value
    if (!entry) return null
    return (
      meetingStore.ongoingMeetings.value.find(
        (m) =>
          m.meeting.activity_id === entry.activity_id &&
          m.previousActivityId !== null
      ) ?? null
    )
  })

  const returnTooltip = computed(() => {
    const label = ongoingMeeting.value?.previousLabel
    return label
      ? `Meeting beenden & zurück zu: ${label}`
      : 'Meeting beenden & zur vorherigen Aktivität zurückkehren'
  })

  const returnToPrevious = async () => {
    const ongoing = ongoingMeeting.value
    if (!ongoing || returningFromMeeting.value) return
    returningFromMeeting.value = true
    try {
      await stopMeetingAndResumePrevious(
        ongoing.meeting.id,
        ongoing.meeting.activity_id,
        new Date()
      )
    } finally {
      returningFromMeeting.value = false
    }
  }

  return {
    ongoingMeeting,
    returnTooltip,
    returningFromMeeting,
    returnToPrevious,
  }
}
