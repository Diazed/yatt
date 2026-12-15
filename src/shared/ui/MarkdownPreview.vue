<template>
  <div>
    <!-- eslint-disable vue/no-v-html -->
    <div
      v-if="renderedHtml"
      class="space-y-1 break-words"
      @click="handleClick"
      v-html="renderedHtml"
    />
    <!-- eslint-enable vue/no-v-html -->
    <p
      v-else-if="emptyText"
      class="text-xs text-text-muted/70 italic"
    >
      {{ emptyText }}
    </p>

    <ImageLightbox
      :open="lightboxOpen"
      :src="lightboxSrc"
      :alt="lightboxAlt"
      @update:open="lightboxOpen = $event"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { renderMarkdown } from './markdownRenderer'
import ImageLightbox from './ImageLightbox.vue'

const props = defineProps<{
  content: string
  resolveImageUrl?: (src: string) => string | null
  emptyText?: string
}>()

const lightboxOpen = ref(false)
const lightboxSrc = ref<string | null>(null)
const lightboxAlt = ref('')

const renderedHtml = computed(() =>
  renderMarkdown(props.content, { resolveImageUrl: props.resolveImageUrl })
)

const handleClick = (event: MouseEvent) => {
  const target = event.target as HTMLElement | null
  const img = target?.closest('img[data-image-src]') as HTMLImageElement | null
  if (!img) return
  const resolved = img.getAttribute('src')
  if (!resolved) return
  lightboxSrc.value = resolved
  lightboxAlt.value = img.getAttribute('alt') ?? ''
  lightboxOpen.value = true
}
</script>
