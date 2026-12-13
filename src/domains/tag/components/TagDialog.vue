<template>
  <BaseDialog
    :model-value="modelValue"
    max-width="500px"
    :title="editedItem.id ? 'Tag bearbeiten' : 'Neuer Tag'"
    @update:model-value="emit('update:modelValue', $event)"
    @cancel="emit('update:modelValue', false)"
  >
    <div
      class="space-y-5"
      @keydown.ctrl.enter.prevent="handleSave"
    >
      <input
        v-model="editedItem.name"
        type="text"
        placeholder="Tag-Name..."
        class="w-full bg-transparent text-lg font-semibold text-text-main placeholder:text-text-muted/50 outline-none"
      >
      <AppColorPicker
        v-model="editedItem.color"
        label="Farbe"
      />
    </div>

    <template #actions="{ close }">
      <AppButton
        variant="ghost"
        size="sm"
        @click="close"
      >
        Abbrechen
      </AppButton>
      <AppButton
        variant="primary"
        size="sm"
        :disabled="!editedItem.name?.trim()"
        @click="handleSave"
      >
        {{ editedItem.id ? 'Speichern' : 'Erstellen' }}
      </AppButton>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import BaseDialog from '../../../core/components/BaseDialog.vue'
import AppButton from '../../../shared/ui/AppButton.vue'
import AppColorPicker from '../../../shared/ui/AppColorPicker.vue'
import type { Tag } from '../api'

defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'save'): void
}>()

const editedItem = defineModel<Partial<Tag>>('editedItem', { required: true })

const handleSave = () => {
  if (!editedItem.value.name?.trim()) return
  emit('save')
}
</script>
