<template>
  <main-layout :has-bottom-bar="hasActiveTimer">
    <template #header-center>
      <upcoming-meeting-indicator />
    </template>

    <template #header-actions>
      <top-nav-progress-widget />
    </template>

    <router-view />

    <template #widgets="{ drawer }">
      <active-timer-widget :drawer-open="drawer" />
      <pomodoro-status-widget :drawer-open="drawer" />
      <break-reminder-banner :drawer-open="drawer" />
      <active-note-widget :drawer-open="drawer" />
      <global-todo-dialogs />
      <global-search-dialog ref="globalSearchDialog" />
      <quick-create-dialog ref="quickCreateDialog" />
      <global-context-menu />
      <update-banner />
      <away-dialog ref="awayDialog" />
      <suspend-dialog ref="suspendDialog" />
      <app-close-dialog ref="appCloseDialog" />
      <meeting-trigger-popup />
      <meeting-overtime-popup />
    </template>
  </main-layout>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import MainLayout from './shared/layout/MainLayout.vue'
import TopNavProgressWidget from './domains/time_tracking/components/TopNavProgressWidget.vue'
import ActiveTimerWidget from './domains/time_tracking/components/ActiveTimerWidget.vue'
import PomodoroStatusWidget from './domains/time_tracking/pomodoro/components/PomodoroStatusWidget.vue'
import BreakReminderBanner from './domains/time_tracking/pomodoro/components/BreakReminderBanner.vue'
import ActiveNoteWidget from './domains/time_tracking/components/ActiveNoteWidget.vue'
import AwayDialog from './domains/time_tracking/away_dialog/components/AwayDialog.vue'
import SuspendDialog from './domains/time_tracking/suspend_dialog/components/SuspendDialog.vue'
import AppCloseDialog from './domains/time_tracking/components/AppCloseDialog.vue'
import MeetingTriggerPopup from './domains/meeting/alerts/components/MeetingTriggerPopup.vue'
import MeetingOvertimePopup from './domains/meeting/alerts/components/MeetingOvertimePopup.vue'
import UpcomingMeetingIndicator from './domains/meeting/alerts/components/UpcomingMeetingIndicator.vue'
import GlobalTodoDialogs from './domains/todo/components/GlobalTodoDialogs.vue'
import GlobalSearchDialog from './domains/quick_actions/components/GlobalSearchDialog.vue'
import QuickCreateDialog from './domains/quick_actions/components/QuickCreateDialog.vue'
import GlobalContextMenu from './shared/ui/GlobalContextMenu.vue'
import UpdateBanner from './shared/components/UpdateBanner.vue'
import { useAppUpdater } from './shared/composables/useAppUpdater'
import { useIdleTracker } from './domains/time_tracking/composables/useIdleTracker'
import { useSuspendTracker } from './domains/time_tracking/suspend_dialog/composables/useSuspendTracker'
import { useAppCloseInterceptor } from './domains/time_tracking/composables/useAppCloseInterceptor'
import { useMeetingScheduler } from './domains/meeting/composables/useMeetingScheduler'
import { useGitLabAutoSync } from './domains/gitlab/sync_scheduler/useGitLabAutoSync'
import { useMeetingStore } from './domains/meeting/store'
import { useAppTheme } from './domains/setting/composables/useAppTheme'
import { useSettings } from './domains/setting/composables/useSettings'
import { useActiveTimerState } from './domains/time_tracking/composables/useActiveTimerState'
import { useTrayMenuSync } from './domains/time_tracking/composables/useTrayMenuSync'
import { runAutoStartTracking } from './domains/time_tracking/composables/useAutoStartTracking'
import { useGlobalShortcuts } from './shared/composables/useGlobalShortcuts'

const { hasActiveTimer } = useActiveTimerState()

const awayDialog = ref<InstanceType<typeof AwayDialog> | null>(null)
const suspendDialog = ref<InstanceType<typeof SuspendDialog> | null>(null)
const appCloseDialog = ref<InstanceType<typeof AppCloseDialog> | null>(null)
const globalSearchDialog = ref<InstanceType<typeof GlobalSearchDialog> | null>(null)
const quickCreateDialog = ref<InstanceType<typeof QuickCreateDialog> | null>(null)

const idleTracker = useIdleTracker((awayMinutes, idleStart, idleEnd) => {
  if (awayDialog.value?.isOpen || suspendDialog.value?.isOpen) {
    return
  }
  if (awayDialog.value) {
    awayDialog.value.open(awayMinutes, idleStart, idleEnd)
  }
})

useSuspendTracker((suspendStart, suspendEnd) => {
  if (idleTracker.isAway.value || awayDialog.value?.isOpen || suspendDialog.value?.isOpen) {
    // Wenn der Nutzer bereits vor dem Standby abwesend war, hat der AwayTracker Vorrang.
    // Wir ignorieren den SuspendTracker hier.
    return
  }
  if (suspendDialog.value) {
    suspendDialog.value.open(suspendStart, suspendEnd)
  }
})

useAppCloseInterceptor((activityName) => {
  if (appCloseDialog.value) {
    appCloseDialog.value.open(activityName)
  }
})

useMeetingScheduler()
useGitLabAutoSync()
useTrayMenuSync()

useGlobalShortcuts({
  onTogglePause: () => window.dispatchEvent(new Event('timer-toggle-pause')),
  onStopTimer: () => window.dispatchEvent(new Event('timer-stop-request')),
  onOpenSearch: () => globalSearchDialog.value?.toggle(),
  onOpenQuickCreate: () => quickCreateDialog.value?.toggle(),
  isSearchOpen: () => Boolean(globalSearchDialog.value?.isOpen),
  isQuickCreateOpen: () => Boolean(quickCreateDialog.value?.isOpen),
})

const { initTheme } = useAppTheme()
const { settings, loadSettings } = useSettings()
const { checkUpdates } = useAppUpdater()

onMounted(async () => {
  const meetingStore = useMeetingStore()
  meetingStore.loadMeetings()
  await loadSettings()
  await runAutoStartTracking(settings.value)
  await initTheme()
  window.setTimeout(() => {
    void checkUpdates(true)
  }, 5000)
})
</script>

<style>
.sync-blink {
  transition: opacity 0.5s ease-in-out;
}
</style>