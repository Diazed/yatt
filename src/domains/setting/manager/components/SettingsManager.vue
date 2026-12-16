<template>
  <div class="flex flex-col md:flex-row gap-6 items-start pb-16 relative">
    <!-- Grouped vertical navigation sidebar -->
    <aside class="w-full md:w-60 shrink-0 select-none md:sticky md:top-4">
      <nav
        class="card p-2.5 space-y-3"
        aria-label="Einstellungsbereiche"
      >
        <div
          v-for="group in navGroups"
          :key="group.label"
          class="space-y-0.5"
        >
          <div class="px-2.5 pt-1 pb-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted/75">
            {{ group.label }}
          </div>
          <button
            v-for="item in group.items"
            :key="item.value"
            type="button"
            :class="[
              'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium transition cursor-pointer text-left',
              tab === item.value
                ? 'bg-primary/12 text-primary font-semibold ring-1 ring-primary/20'
                : 'text-text-muted hover:text-text-main hover:bg-surface-hover',
            ]"
            @click="tab = item.value"
          >
            <component
              :is="item.icon"
              class="w-4 h-4 shrink-0"
            />
            <span class="truncate">{{ item.label }}</span>
          </button>
        </div>
      </nav>
    </aside>

    <!-- Content Card with integrated footer -->
    <div class="flex-1 min-w-0 w-full card overflow-hidden flex flex-col">
      <div class="flex-1 p-6 overflow-y-auto">
        <behavior-tab v-if="tab === 'behavior'" />
        <appearance-tab v-else-if="tab === 'appearance'" />
        <work-hours-tab v-else-if="tab === 'work_hours'" />
        <reporting-tab v-else-if="tab === 'reporting'" />
        <IntegrationsSyncTab
          v-else-if="tab === 'integrations_sync'"
          @navigate-tab="tab = $event"
        />
        <GitLabSettingsTab v-else-if="tab === 'gitlab'" />
        <JiraSettingsTab v-else-if="tab === 'jira'" />
      </div>

      <div class="px-6 py-3.5 border-t border-border bg-surface-variant/30 flex items-center justify-between gap-4 flex-wrap shrink-0">
        <span class="text-[11px] text-text-muted">
          {{ footerHint }}
        </span>
        <AppButton
          variant="primary"
          size="md"
          :loading="loading"
          @click="handleSave"
        >
          <Save class="w-4 h-4 mr-1.5" />
          Einstellungen speichern
        </AppButton>
      </div>
    </div>

    <!-- Toast Notification -->
    <div
      v-if="toastVisible"
      :class="[
        'fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl shadow-2xl text-xs font-semibold flex items-center gap-2 transition-all duration-300',
        toastColor === 'success' ? 'bg-success text-white' : 'bg-danger text-white',
      ]"
    >
      <span>{{ toastText }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch, type Component } from 'vue'
import { useRoute } from 'vue-router'
import {
  Clock,
  FileBarChart2,
  GitBranch,
  Palette,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Ticket,
} from 'lucide-vue-next'
import { useSettings } from '../../composables/useSettings'
import WorkHoursTab from './tabs/WorkHoursTab.vue'
import AppearanceTab from './tabs/AppearanceTab.vue'
import BehaviorTab from './tabs/BehaviorTab.vue'
import ReportingTab from './tabs/ReportingTab.vue'
import IntegrationsSyncTab from './tabs/IntegrationsSyncTab.vue'
import GitLabSettingsTab from '../../../gitlab/settings_tab/components/GitLabSettingsTab.vue'
import JiraSettingsTab from '../../../jira/settings_tab/components/JiraSettingsTab.vue'
import AppButton from '../../../../shared/ui/AppButton.vue'

interface NavItem {
  value: string
  label: string
  icon: Component
}

interface NavGroup {
  label: string
  items: NavItem[]
}

const navGroups: NavGroup[] = [
  {
    label: 'Allgemein',
    items: [
      { value: 'behavior', label: 'Verhalten', icon: SlidersHorizontal },
      { value: 'appearance', label: 'Darstellung', icon: Palette },
    ],
  },
  {
    label: 'Zeiterfassung',
    items: [
      { value: 'work_hours', label: 'Arbeitszeiten', icon: Clock },
      { value: 'reporting', label: 'Reporting', icon: FileBarChart2 },
    ],
  },
  {
    label: 'Verknüpfungen',
    items: [
      { value: 'integrations_sync', label: 'Synchronisation', icon: RefreshCw },
      { value: 'gitlab', label: 'GitLab', icon: GitBranch },
      { value: 'jira', label: 'Jira', icon: Ticket },
    ],
  },
]

const validTabs = navGroups.flatMap((g) => g.items.map((i) => i.value))
const route = useRoute()

const resolveTab = (raw: unknown): string =>
  typeof raw === 'string' && validTabs.includes(raw) ? raw : 'behavior'

const tab = ref(resolveTab(route.query.tab))
const { loading, loadSettings, saveSettings } = useSettings()

watch(
  () => route.query.tab,
  (nextTab) => {
    if (typeof nextTab === 'string' && validTabs.includes(nextTab)) {
      tab.value = nextTab
    }
  }
)

const footerHint = computed(() =>
  tab.value === 'integrations_sync' || tab.value === 'gitlab' || tab.value === 'jira'
    ? 'Verbindungen, Lanes & Sync-Schalter werden direkt übernommen.'
    : 'Änderungen werden beim Klick auf „Einstellungen speichern“ übernommen.'
)

const toastVisible = ref(false)
const toastText = ref('')
const toastColor = ref('success')

const showToast = (text: string, color: string = 'success') => {
  toastText.value = text
  toastColor.value = color
  toastVisible.value = true
  setTimeout(() => {
    toastVisible.value = false
  }, 3000)
}

const handleSave = async () => {
  const success = await saveSettings()
  if (success) {
    window.dispatchEvent(new Event('gitlab-settings-updated'))
    showToast('Einstellungen gespeichert')
  } else {
    showToast('Fehler beim Speichern', 'error')
  }
}

onMounted(async () => {
  const success = await loadSettings()
  if (!success) {
    showToast('Fehler beim Laden der Einstellungen', 'error')
  }
})
</script>
