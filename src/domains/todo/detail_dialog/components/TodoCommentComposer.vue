<template>
  <div
    v-if="allowComments"
    class="space-y-2"
  >
    <MarkdownEditor
      v-model="commentText"
      :rows="2"
      :placeholder="`Kommentar an ${providerName} senden...`"
      @submit="emit('send')"
    />
    <div class="flex items-center justify-between gap-2 flex-wrap">
      <label
        v-if="supportsInternal"
        class="inline-flex items-center gap-1.5 text-[11px] font-medium text-text-muted hover:text-text-main cursor-pointer select-none"
      >
        <input
          v-model="isInternal"
          type="checkbox"
          class="rounded border-border text-warning focus:ring-warning cursor-pointer"
        >
        <Lock class="w-3 h-3 text-warning" />
        <span>Interner Kommentar</span>
      </label>
      <span v-else />

      <AppButton
        variant="secondary"
        size="sm"
        :loading="sending"
        :disabled="!commentText.trim()"
        @click="emit('send')"
      >
        <Send class="w-3.5 h-3.5 mr-1" />
        Senden
      </AppButton>
    </div>
    <p
      v-if="feedback"
      :class="['text-[11px]', feedback.ok ? 'text-success' : 'text-danger']"
    >
      {{ feedback.text }}
    </p>
  </div>

  <p
    v-else
    class="text-[11px] text-text-muted italic"
  >
    Das Senden neuer Kommentare ist in den Einstellungen deaktiviert.
  </p>
</template>

<script setup lang="ts">
import { Lock, Send } from 'lucide-vue-next'
import AppButton from '../../../../shared/ui/AppButton.vue'
import MarkdownEditor from '../../../../shared/ui/MarkdownEditor.vue'

const commentText = defineModel<string>('commentText', { required: true })
const isInternal = defineModel<boolean>('isInternal', { required: true })

defineProps<{
  providerName: string
  allowComments: boolean
  supportsInternal: boolean
  sending: boolean
  feedback: { ok: boolean; text: string } | null
}>()

const emit = defineEmits<{ (e: 'send'): void }>()
</script>
