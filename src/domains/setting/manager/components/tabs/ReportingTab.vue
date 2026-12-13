<template>
  <div class="space-y-5">
    <SettingsTabHeader
      title="Reporting & Export"
      description="Passe Standardzeitraum, Zahlen- und Zeitformate sowie sichtbare Spalten und deren Reihenfolge an."
      :icon="FileBarChart2"
    />

    <SettingsSectionCard
      title="Standardwerte & Formate"
      description="Legt die Vorauswahl beim Öffnen des Reportings und das Exportformat fest."
      :icon="SlidersHorizontal"
    >
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AppSelect
          v-model="settings.reporting_default_date_range"
          label="Standard-Zeitraum"
          size="sm"
          class="w-full"
          :options="dateRangePresets.map((p) => ({ value: p.value, label: p.title }))"
        />

        <AppSelect
          v-model="settings.reporting_time_format"
          label="Zeitanzeige im Report"
          size="sm"
          class="w-full"
          :options="timeFormatOptions"
        />

        <AppSelect
          v-model="settings.reporting_number_format"
          label="Zahlenformat"
          size="sm"
          class="w-full"
          :options="numberFormatOptions"
        />
      </div>
    </SettingsSectionCard>

    <ReportingVisibleColumns
      :standard-columns="standardColumns"
      :hidden-columns="hiddenColumns"
      :available-custom-fields="availableCustomFields"
      :visible-custom-fields="visibleCustomFields"
      @toggle-standard="toggleStandardCol"
      @toggle-custom="toggleCustomField"
    />

    <ReportingColumnOrderList
      :columns="activeColumnsList"
      @move="moveColumn"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import * as E from 'fp-ts/Either'
import { FileBarChart2, SlidersHorizontal } from 'lucide-vue-next'
import { useSettings } from '../../../composables/useSettings'
import { getAllCustomFieldNames } from '../../../../activity/api'
import SettingsTabHeader from '../../../components/SettingsTabHeader.vue'
import SettingsSectionCard from '../../../components/SettingsSectionCard.vue'
import ReportingVisibleColumns from './ReportingVisibleColumns.vue'
import ReportingColumnOrderList from './ReportingColumnOrderList.vue'
import AppSelect from '../../../../../shared/ui/AppSelect.vue'

const { settings } = useSettings()
const availableCustomFields = ref<string[]>([])

const numberFormatOptions = [
  { value: 'eu', label: 'Europäisch · Komma', description: 'Beispiel: 1,50' },
  { value: 'us', label: 'Amerikanisch · Punkt', description: 'Beispiel: 1.50' },
]

const timeFormatOptions = computed(() => [
  { value: 'hhmm', label: 'Stunden & Minuten · 1h 30m' },
  {
    value: 'decimal',
    label:
      settings.value.reporting_number_format === 'us'
        ? 'Dezimal · 1.50 h'
        : 'Dezimal · 1,50 h',
  },
])

const standardColumns = [
  { title: 'Projekt', value: 'project' },
  { title: 'Tätigkeit', value: 'activity' },
  { title: 'Todo', value: 'todo' },
  { title: 'Datum', value: 'date' },
  { title: 'Startzeit', value: 'start_time' },
  { title: 'Endzeit', value: 'end_time' },
  { title: 'Dauer', value: 'duration' },
  { title: 'Notiz', value: 'note' },
  { title: 'Tags', value: 'tags' },
]

const dateRangePresets = [
  { title: 'Heute', value: 'today' },
  { title: 'Gestern', value: 'yesterday' },
  { title: 'Diese Woche', value: 'this_week' },
  { title: 'Letzte Woche', value: 'last_week' },
  { title: 'Dieser Monat', value: 'this_month' },
  { title: 'Letzter Monat', value: 'last_month' },
]

const createJsonListSetting = (key: string) =>
  computed<string[]>({
    get: () => {
      try {
        return JSON.parse(settings.value[key] || '[]')
      } catch {
        return []
      }
    },
    set: (val: string[]) => {
      settings.value[key] = JSON.stringify(val)
    },
  })

const visibleCustomFields = createJsonListSetting('reporting_visible_custom_fields')
const hiddenColumns = createJsonListSetting('reporting_hidden_columns')
const columnOrder = createJsonListSetting('reporting_column_order')

const toggleListItem = (list: string[], item: string, include: boolean): string[] => {
  if (!include) return list.filter((c) => c !== item)
  return list.includes(item) ? list : [...list, item]
}

const toggleStandardCol = (colValue: string, checked: boolean) => {
  hiddenColumns.value = toggleListItem(hiddenColumns.value, colValue, !checked)
}

const toggleCustomField = (cf: string, checked: boolean) => {
  visibleCustomFields.value = toggleListItem(visibleCustomFields.value, cf, checked)
}

const activeColumnsList = computed(() => {
  const cols: Array<{ title: string; key: string }> = [
    ...standardColumns
      .filter((c) => !hiddenColumns.value.includes(c.value))
      .map((c) => ({ title: c.title, key: c.value })),
    ...visibleCustomFields.value.map((cf) => ({ title: cf, key: `cf_${cf}` })),
  ]

  const orderArray = columnOrder.value
  return cols.sort((a, b) => {
    const idxA = orderArray.indexOf(a.key)
    const idxB = orderArray.indexOf(b.key)
    if (idxA !== -1 && idxB !== -1) return idxA - idxB
    if (idxA !== -1) return -1
    if (idxB !== -1) return 1
    return 0
  })
})

const moveColumn = (index: number, direction: number) => {
  const currentList = [...activeColumnsList.value]
  const targetIndex = index + direction
  if (targetIndex < 0 || targetIndex >= currentList.length) return

  const temp = currentList[index]
  currentList[index] = currentList[targetIndex]
  currentList[targetIndex] = temp
  columnOrder.value = currentList.map((c) => c.key)
}

watch([visibleCustomFields, hiddenColumns], () => {
  columnOrder.value = activeColumnsList.value.map((c) => c.key)
})

onMounted(async () => {
  const res = await getAllCustomFieldNames()()
  if (E.isRight(res)) {
    availableCustomFields.value = res.right
  }
})
</script>
