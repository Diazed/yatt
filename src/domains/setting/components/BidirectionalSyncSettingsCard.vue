<template>
  <section class="rounded-xl border border-border bg-surface-variant/25 overflow-hidden">
    <button
      type="button"
      class="w-full px-4 py-3 bg-surface-variant/35 hover:bg-surface-hover/50 transition flex items-center justify-between gap-3 text-left cursor-pointer"
      :class="expanded && 'border-b border-border/70'"
      :aria-expanded="expanded"
      @click="expanded = !expanded"
    >
      <div class="flex items-center gap-2.5 min-w-0">
        <div class="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
          <ArrowLeftRight class="w-3.5 h-3.5" />
        </div>
        <div class="min-w-0">
          <h4 class="text-xs font-semibold text-text-main">
            Bidirektionale Synchronisation
          </h4>
          <p class="text-[11px] text-text-muted truncate">
            Welche Änderungen aus YATT an {{ providerLabel }} zurückgeschrieben werden dürfen.
          </p>
        </div>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <span
          :class="[
            'text-[11px] font-medium px-2 py-0.5 rounded-full border tabular-nums',
            activeCount > 0
              ? 'bg-primary/10 text-primary border-primary/20'
              : 'bg-surface text-text-muted border-border',
          ]"
        >
          {{ activeCount }} / {{ items.length }} aktiv
        </span>
        <ChevronDown
          :class="[
            'w-4 h-4 text-text-muted transition-transform duration-200',
            expanded && 'rotate-180',
          ]"
        />
      </div>
    </button>

    <div
      v-if="expanded"
      class="p-3.5 space-y-3"
    >
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div
          v-for="item in items"
          :key="item.field"
          :class="[
            'flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg border transition',
            config[item.field]
              ? 'border-primary/25 bg-primary/[0.04]'
              : 'border-border/70 bg-surface hover:bg-surface-hover/40',
          ]"
        >
          <div class="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              class="text-xs font-medium text-text-main truncate text-left cursor-pointer"
              @click="onToggle(item.field, !config[item.field])"
            >
              {{ item.label }}
            </button>
            <AppInfoHint :text="item.description" />
          </div>

          <AppSwitch
            :model-value="config[item.field]"
            :aria-label="item.label"
            size="sm"
            @update:model-value="onToggle(item.field, $event)"
          />
        </div>
      </div>

      <div
        v-if="config.syncWorklog"
        class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg border border-primary/20 bg-primary/[0.04]"
      >
        <div class="flex items-center gap-1.5 min-w-0">
          <Clock class="w-3.5 h-3.5 text-primary shrink-0" />
          <span class="text-xs font-medium text-text-main">
            Zeitpunkt der Ticket-Buchung
          </span>
        </div>
        <AppSelect
          :model-value="config.worklogMode"
          size="sm"
          class="w-full sm:w-72 shrink-0"
          :options="worklogModeOptions"
          @update:model-value="onWorklogModeChange($event as WorklogSyncMode)"
        />
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ArrowLeftRight, ChevronDown, Clock } from 'lucide-vue-next'
import AppInfoHint from '../../../shared/ui/AppInfoHint.vue'
import AppSelect from '../../../shared/ui/AppSelect.vue'
import AppSwitch from '../../../shared/ui/AppSwitch.vue'
import {
  useBidirectionalSyncSettings,
  type BidiProvider,
  type BidirectionalBooleanField,
  type WorklogSyncMode,
} from '../composables/useBidirectionalSyncSettings'

const props = defineProps<{ provider: BidiProvider }>()

const expanded = ref(true)
const { config, toggle, setWorklogMode } = useBidirectionalSyncSettings(() => props.provider)
const providerLabel = computed(() => (props.provider === 'jira' ? 'Jira' : 'GitLab'))

const worklogModeOptions: { value: WorklogSyncMode; label: string }[] = [
  { value: 'manual', label: 'Nur manuell im Todo buchen' },
  { value: 'on_switch', label: 'Beim Wechseln oder Stoppen fragen' },
  { value: 'on_complete', label: 'Beim Abschließen des Todos anbieten' },
  { value: 'auto', label: 'Vollautomatisch bei neuen Zeiten buchen' },
]

const items = computed<{ field: BidirectionalBooleanField; label: string; description: string }[]>(() => [
  {
    field: 'syncStatus',
    label: 'Spaltenwechsel',
    description:
      props.provider === 'jira'
        ? 'Führt beim Verschieben auf eine zugeordnete Spalte den passenden Jira-Status-Übergang aus.'
        : 'Aktualisiert beim Verschieben auf eine zugeordnete Spalte die entsprechenden GitLab-Labels.',
  },
  {
    field: 'closeOnComplete',
    label: 'Externes Schließen',
    description: `Fragt beim Erledigen eines verknüpften Todos, ob das Ticket auch in ${providerLabel.value} geschlossen werden soll.`,
  },
  {
    field: 'syncDueDate',
    label: 'Fälligkeitsdatum',
    description: `Übernimmt Änderungen am Fälligkeitsdatum direkt nach ${providerLabel.value}.`,
  },
  {
    field: 'syncPriority',
    label: 'Priorität',
    description:
      props.provider === 'jira'
        ? 'Aktualisiert die Priorität direkt im Jira-Ticket.'
        : 'Aktualisiert das entsprechende Prioritäts-Label in GitLab.',
  },
  {
    field: 'syncDescription',
    label: 'Beschreibung',
    description: `Überträgt Änderungen an der Todo-Beschreibung zurück ins ${providerLabel.value}-Ticket.`,
  },
  {
    field: 'syncEstimate',
    label: 'Zeitschätzung',
    description: `Überträgt die geschätzte Dauer direkt als Time Estimate nach ${providerLabel.value}.`,
  },
  {
    field: 'syncWorklog',
    label: 'Zeiten buchen',
    description: `Ermöglicht das Buchen getrackter Zeiten als Arbeitsprotokoll in ${providerLabel.value}.`,
  },
  {
    field: 'allowComments',
    label: 'Kommentare senden',
    description: `Erlaubt das Verfassen neuer Kommentare an ${providerLabel.value}. Bestehende Kommentare bleiben immer lesbar.`,
  },
])

const activeCount = computed(() =>
  items.value.filter((item) => config[item.field]).length
)

const onToggle = (field: BidirectionalBooleanField, checked: boolean) => {
  void toggle(field, checked)
}

const onWorklogModeChange = (mode: WorklogSyncMode) => {
  void setWorklogMode(mode)
}
</script>
