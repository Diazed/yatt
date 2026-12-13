<template>
  <div class="space-y-5">
    <SettingsTabHeader
      title="Verhalten"
      description="Steuere Dashboard-Interaktionen, automatische Erkennungen, Widgets und das System Tray."
      :icon="SlidersHorizontal"
    />

    <SettingsSectionCard
      title="Dashboard & Zeitleiste"
      description="Lege fest, wie Klicks auf laufende Elemente und die Tagesansicht funktionieren."
      :icon="LayoutDashboard"
    >
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="flex flex-col gap-1.5">
          <div class="flex items-center gap-1.5">
            <span class="text-xs font-medium text-text-muted">Klick auf aktives Element</span>
            <AppInfoHint text="Legt fest, ob ein Klick auf eine laufende Tätigkeit oder ein aktives Todo den Timer pausiert oder beendet." />
          </div>
          <AppSelect
            v-model="settings.dashboard_activity_click_behavior"
            size="sm"
            class="w-full"
            :options="[
              { value: 'pause', label: 'Pausieren' },
              { value: 'stop', label: 'Beenden' },
            ]"
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <div class="flex items-center gap-1.5">
            <span class="text-xs font-medium text-text-muted">Sortierung der Tages-Einträge</span>
            <AppInfoHint text="Steuert, ob innerhalb eines Tagesblocks die neuesten einschließlich laufender Einträge oder die ältesten Einträge oben stehen." />
          </div>
          <AppSelect
            v-model="timelineSortOrder"
            size="sm"
            class="w-full"
            :options="[
              { value: 'desc', label: 'Neueste zuerst' },
              { value: 'asc', label: 'Älteste zuerst' },
            ]"
          />
        </div>
      </div>
    </SettingsSectionCard>

    <SettingsSectionCard
      title="Abwesenheits- & Ruhezustand-Erkennung"
      description="Erkennt längere Inaktivität oder Standby-Phasen und bietet an, die Zeit als Pause zu verbuchen."
      :icon="TimerReset"
      no-padding
    >
      <div class="divide-y divide-border/60">
        <TimeoutSettingGroup
          v-model:enabled="triggerAwayDialog"
          v-model:timeout-value="settings.idle_timeout_value"
          v-model:timeout-unit="settings.idle_timeout_unit"
          label="Abwesenheitsdialog anzeigen"
          info="Erkennt längere Inaktivität am PC und bietet an, die abwesende Zeit als Pause zu verbuchen."
          value-label="Abwesenheit nach"
        />

        <TimeoutSettingGroup
          v-model:enabled="triggerSuspendDialog"
          v-model:timeout-value="settings.suspend_timeout_value"
          v-model:timeout-unit="settings.suspend_timeout_unit"
          label="Ruhezustand-Dialog anzeigen"
          info="Erkennt, wenn der Rechner im Ruhezustand oder Standby war, und fragt nach, wie die Zeit behandelt werden soll."
          value-label="Erkennen nach Ausfall von"
        />
      </div>
    </SettingsSectionCard>

    <SettingsSectionCard
      title="Widgets & Feedback"
      description="Steuere das Notiz-Widget bei laufender Erfassung und dezente akustische Rückmeldungen."
      :icon="Sparkles"
      no-padding
    >
      <div class="divide-y divide-border/60">
        <div>
          <SettingsToggleRow
            v-model="showActiveNoteWidget"
            label="Notiz-Feld bei laufender Tätigkeit einblenden"
            description="Zeigt ein kompaktes Notizfeld direkt beim aktiven Timer an."
          />
          <div
            v-if="showActiveNoteWidget"
            class="border-t border-border/50 bg-surface-variant/30 pl-5"
          >
            <SettingsToggleRow
              v-model="hideActiveNoteOnPause"
              label="Widget bei pausierter Tätigkeit ausblenden"
              compact
            />
          </div>
        </div>

        <SettingsToggleRow
          v-model="soundFeedbackEnabled"
          label="Subtile Sound-Effekte beim Abhaken & Timer-Start"
          description="Spielt leise Bestätigungstöne bei erledigten Todos und Timer-Aktionen ab."
        >
          <template #extra>
            <button
              type="button"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium text-text-muted hover:text-text-main hover:bg-surface-hover border border-border transition cursor-pointer"
              @click="playTodoComplete(true)"
            >
              <Volume2 class="w-3.5 h-3.5" />
              Testen
            </button>
          </template>
        </SettingsToggleRow>
      </div>
    </SettingsSectionCard>

    <DefaultLaneSelectCard
      title="Todos"
      description="Standard-Lane für neu angelegte lokale Todos über Schnell-Hinzufügen oder den Dialog."
      :fields="[
        { settingKey: 'todo_default_status_id', label: 'Standard-Lane für neue Todos' },
      ]"
    />

    <MeetingSettingsSection />

    <SystemTraySettingsSection />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import {
  LayoutDashboard,
  SlidersHorizontal,
  Sparkles,
  TimerReset,
  Volume2,
} from 'lucide-vue-next'
import { useSettings } from '../../../composables/useSettings'
import { useFeedbackSounds } from '../../../composables/useFeedbackSounds'
import SettingsTabHeader from '../../../components/SettingsTabHeader.vue'
import SettingsSectionCard from '../../../components/SettingsSectionCard.vue'
import SettingsToggleRow from '../../../components/SettingsToggleRow.vue'
import DefaultLaneSelectCard from '../../../components/DefaultLaneSelectCard.vue'
import TimeoutSettingGroup from './TimeoutSettingGroup.vue'
import MeetingSettingsSection from './MeetingSettingsSection.vue'
import SystemTraySettingsSection from './SystemTraySettingsSection.vue'
import AppSelect from '../../../../../shared/ui/AppSelect.vue'
import AppInfoHint from '../../../../../shared/ui/AppInfoHint.vue'

const { settings } = useSettings()
const { playTodoComplete } = useFeedbackSounds()

const createBooleanSetting = (key: string, defaultTrue = false) =>
  computed({
    get: () =>
      defaultTrue
        ? settings.value[key] !== 'false'
        : settings.value[key] === 'true',
    set: (val: boolean) => {
      settings.value[key] = val ? 'true' : 'false'
    },
  })

const triggerAwayDialog = createBooleanSetting('trigger_away_dialog', true)
const triggerSuspendDialog = createBooleanSetting('trigger_suspend_dialog', true)
const showActiveNoteWidget = createBooleanSetting('show_active_note_widget')
const hideActiveNoteOnPause = createBooleanSetting('hide_active_note_on_pause')
const soundFeedbackEnabled = createBooleanSetting('sound_feedback_enabled', true)

const timelineSortOrder = computed({
  get: () => settings.value.timeline_sort_order || 'desc',
  set: (val: string) => {
    settings.value.timeline_sort_order = val
  },
})
</script>
