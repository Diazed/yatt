<template>
  <SettingsSectionCard
    :title="title"
    :description="description"
    :icon="Columns3"
  >
    <div
      :class="[
        'grid grid-cols-1 gap-4',
        fields.length > 1 ? 'sm:grid-cols-2' : 'max-w-sm',
      ]"
    >
      <div
        v-for="field in fields"
        :key="field.settingKey"
        class="flex flex-col gap-1.5"
      >
        <div class="flex items-center gap-1.5">
          <span class="text-xs font-medium text-text-muted">{{ field.label }}</span>
          <AppInfoHint
            v-if="field.hint"
            :text="field.hint"
          />
        </div>
        <AppSelect
          :model-value="getFieldValue(field.settingKey)"
          size="sm"
          class="w-full"
          :options="laneOptions"
          @update:model-value="setFieldValue(field.settingKey, $event)"
        />
      </div>
    </div>
  </SettingsSectionCard>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import * as E from 'fp-ts/Either'
import { Columns3 } from 'lucide-vue-next'
import AppInfoHint from '../../../shared/ui/AppInfoHint.vue'
import AppSelect, { type AppSelectOption } from '../../../shared/ui/AppSelect.vue'
import { getTodoStatuses, type TodoStatus } from '../../todo/api'
import { setSetting } from '../api'
import { useSettings } from '../composables/useSettings'
import SettingsSectionCard from './SettingsSectionCard.vue'

interface DefaultLaneField {
  settingKey: string
  label: string
  hint?: string
}

withDefaults(
  defineProps<{
    title: string
    description?: string
    fields: DefaultLaneField[]
  }>(),
  {
    description: '',
  }
)

const { settings } = useSettings()
const statuses = ref<TodoStatus[]>([])

const sortedStatuses = computed(() =>
  [...statuses.value].sort((a, b) => a.sort_order - b.sort_order)
)

const laneOptions = computed<AppSelectOption[]>(() => [
  { value: '', label: 'Standard', description: 'Todo-Lane' },
  ...sortedStatuses.value.map((st) => ({
    value: st.id,
    label: st.name,
  })),
])

const getFieldValue = (key: string): string => {
  const val = settings.value[key] ?? ''
  if (!val) return ''
  return statuses.value.length === 0 || statuses.value.some((s) => s.id === val) ? val : ''
}

const setFieldValue = (key: string, value: string) => {
  settings.value[key] = value
  void setSetting(key, value)()
}

onMounted(async () => {
  const res = await getTodoStatuses()()
  if (E.isRight(res)) {
    statuses.value = res.right
  }
})
</script>
