<template>
  <div class="pt-4 border-t border-border/60 space-y-2.5">
    <div class="flex items-center justify-between gap-2">
      <span class="text-xs font-semibold text-text-muted flex items-center gap-1.5">
        <ImageIcon class="w-3.5 h-3.5 text-primary" />
        Anhänge
        <span
          v-if="attachments.length > 0"
          class="font-mono text-[11px] font-medium"
        >
          ({{ attachments.length }})
        </span>
      </span>

      <div v-if="!readonly">
        <input
          ref="fileInputRef"
          type="file"
          accept="image/*"
          multiple
          class="hidden"
          @change="handleFileChange"
        >
        <AppButton
          variant="ghost"
          size="sm"
          :loading="uploading"
          @click="fileInputRef?.click()"
        >
          <Plus class="w-3.5 h-3.5 mr-1" />
          Bild hinzufügen
        </AppButton>
      </div>
    </div>

    <div
      v-if="attachments.length > 0"
      class="grid grid-cols-2 sm:grid-cols-3 gap-2.5"
    >
      <div
        v-for="att in attachments"
        :key="att.id"
        class="group relative aspect-video rounded-lg border border-border/60 bg-surface-hover/40 overflow-hidden"
      >
        <button
          type="button"
          class="w-full h-full block cursor-pointer focus:outline-none"
          :title="att.file_name"
          @click="openLightbox(att)"
        >
          <img
            v-if="dataUrlCache[att.id]"
            :src="dataUrlCache[att.id]"
            :alt="att.file_name"
            class="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
          >
          <div
            v-else
            class="w-full h-full flex items-center justify-center text-xs text-text-muted"
          >
            Lädt...
          </div>
        </button>

        <div
          v-if="!readonly"
          class="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-black/75 via-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-between gap-1"
        >
          <button
            type="button"
            class="px-1.5 py-0.5 rounded bg-surface/90 text-[10px] font-medium text-text-main hover:bg-surface transition cursor-pointer truncate flex items-center gap-1"
            title="In Beschreibung einfügen"
            @click.stop="emit('insert-into-description', att)"
          >
            <FilePlus2 class="w-3 h-3 shrink-0" />
            <span class="truncate">In Beschreibung einfügen</span>
          </button>
          <button
            type="button"
            aria-label="Bild löschen"
            class="p-1 rounded bg-danger/90 text-white hover:bg-danger transition cursor-pointer shrink-0"
            @click.stop="emit('remove', att.id)"
          >
            <Trash2 class="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>

    <ImageLightbox
      :open="lightboxOpen"
      :src="lightboxSrc"
      :alt="lightboxAlt"
      @update:open="lightboxOpen = $event"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { FilePlus2, Image as ImageIcon, Plus, Trash2 } from 'lucide-vue-next'
import AppButton from '../../../../shared/ui/AppButton.vue'
import ImageLightbox from '../../../../shared/ui/ImageLightbox.vue'
import type { TodoAttachmentDto } from '../../api'

const props = defineProps<{
  attachments: TodoAttachmentDto[]
  dataUrlCache: Record<string, string>
  readonly: boolean
  uploading?: boolean
}>()

const emit = defineEmits<{
  upload: [files: File[]]
  remove: [id: string]
  'insert-into-description': [att: TodoAttachmentDto]
}>()

const fileInputRef = ref<HTMLInputElement | null>(null)
const lightboxOpen = ref(false)
const lightboxSrc = ref<string | null>(null)
const lightboxAlt = ref('')

const handleFileChange = (event: Event) => {
  const input = event.target as HTMLInputElement
  const files = input.files ? Array.from(input.files) : []
  if (files.length > 0) {
    emit('upload', files)
  }
  input.value = ''
}

const openLightbox = (att: TodoAttachmentDto) => {
  const src = props.dataUrlCache[att.id]
  if (!src) return
  lightboxSrc.value = src
  lightboxAlt.value = att.file_name
  lightboxOpen.value = true
}
</script>
