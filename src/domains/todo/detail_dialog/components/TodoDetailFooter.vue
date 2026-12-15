<template>
  <div class="px-5 py-3 border-t border-border/80 bg-surface-variant/20 flex items-center justify-between gap-3 shrink-0">
    <button
      v-if="isEditMode"
      type="button"
      :disabled="saving"
      class="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-text-muted hover:text-danger hover:bg-danger/10 transition cursor-pointer disabled:opacity-50"
      @click="$emit('delete')"
    >
      <Trash2 class="w-3.5 h-3.5" />
      <span>Löschen</span>
    </button>
    <span v-else />
    <div class="flex items-center gap-2">
      <span
        v-if="savedFeedback"
        class="inline-flex items-center gap-1 text-xs font-medium text-success mr-1"
      >
        <Check class="w-3.5 h-3.5" />
        <span>Gespeichert</span>
      </span>
      <template v-if="!isEditing">
        <AppButton
          variant="ghost"
          size="sm"
          @click="$emit('close')"
        >
          Schließen
        </AppButton>
        <AppButton
          variant="primary"
          size="sm"
          @click="$emit('edit')"
        >
          <Pencil class="w-3.5 h-3.5 mr-1.5" />
          Bearbeiten
        </AppButton>
      </template>
      <template v-else>
        <AppButton
          variant="ghost"
          size="sm"
          @click="$emit('cancel')"
        >
          Abbrechen
        </AppButton>
        <AppButton
          variant="primary"
          size="sm"
          :loading="saving"
          @click="$emit('save')"
        >
          {{ isEditMode ? 'Speichern' : 'Erstellen' }}
        </AppButton>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Check, Pencil, Trash2 } from 'lucide-vue-next'
import AppButton from '../../../../shared/ui/AppButton.vue'

defineProps<{
  isEditMode: boolean
  isEditing: boolean
  saving: boolean
  savedFeedback: boolean
}>()

defineEmits<{
  (e: 'delete'): void
  (e: 'close'): void
  (e: 'edit'): void
  (e: 'cancel'): void
  (e: 'save'): void
}>()
</script>
