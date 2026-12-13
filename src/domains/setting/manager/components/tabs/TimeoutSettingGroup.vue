<template>
  <div>
    <SettingsToggleRow
      :model-value="enabled"
      :label="label"
      :info="info"
      @update:model-value="emit('update:enabled', $event)"
    />

    <div
      v-if="enabled"
      class="px-4 pb-3.5 pt-0.5"
    >
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-md pl-3 border-l-2 border-primary/25">
        <AppInput
          :model-value="timeoutValue"
          :label="valueLabel"
          type="number"
          size="sm"
          @update:model-value="emit('update:timeoutValue', String($event ?? ''))"
        />
        <AppSelect
          :model-value="timeoutUnit"
          label="Einheit"
          size="sm"
          class="w-full"
          :options="[
            { value: 'seconds', label: 'Sekunden' },
            { value: 'minutes', label: 'Minuten' },
            { value: 'hours', label: 'Stunden' },
          ]"
          @update:model-value="emit('update:timeoutUnit', $event)"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import AppInput from '../../../../../shared/ui/AppInput.vue'
import AppSelect from '../../../../../shared/ui/AppSelect.vue'
import SettingsToggleRow from '../../../components/SettingsToggleRow.vue'

defineProps<{
  label: string
  info?: string
  valueLabel: string
  enabled: boolean
  timeoutValue: string
  timeoutUnit: string
}>()

const emit = defineEmits<{
  'update:enabled': [value: boolean]
  'update:timeoutValue': [value: string]
  'update:timeoutUnit': [value: string]
}>()
</script>
