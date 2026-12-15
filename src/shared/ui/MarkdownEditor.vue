<template>
  <TabsRoot
    v-model="activeTab"
    :class="[
      'rounded-xl border border-border bg-surface overflow-hidden focus-within:border-primary/60 transition-colors',
      isDragging && allowImages ? 'ring-2 ring-primary/50' : '',
    ]"
    @dragover.prevent="handleDragOver"
    @dragleave="isDragging = false"
    @drop.prevent="handleDrop"
  >
    <div class="px-2.5 py-1.5 border-b border-border/70 bg-surface-variant/25 flex items-center justify-between gap-2 flex-wrap">
      <TabsList class="inline-flex items-center gap-0.5 bg-surface-variant/70 p-0.5 rounded-lg">
        <TabsTrigger
          value="write"
          class="px-2 py-0.5 rounded-md text-[11px] font-medium transition cursor-pointer data-[state=active]:bg-surface data-[state=active]:text-text-main data-[state=active]:shadow-xs text-text-muted hover:text-text-main"
        >
          Schreiben
        </TabsTrigger>
        <TabsTrigger
          value="preview"
          class="px-2 py-0.5 rounded-md text-[11px] font-medium transition cursor-pointer data-[state=active]:bg-surface data-[state=active]:text-text-main data-[state=active]:shadow-xs text-text-muted hover:text-text-main"
        >
          Vorschau
        </TabsTrigger>
      </TabsList>

      <div
        v-if="activeTab === 'write'"
        class="flex items-center gap-0.5"
      >
        <AppTooltip
          v-for="action in toolbarActions"
          :key="action.label"
          :text="action.label"
        >
          <button
            type="button"
            class="p-1 rounded-md text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
            @click="applyWrap(action.before, action.after, action.placeholder)"
          >
            <component
              :is="action.icon"
              class="w-3.5 h-3.5"
            />
          </button>
        </AppTooltip>

        <AppTooltip
          v-if="allowImages"
          text="Bild einfügen"
        >
          <button
            type="button"
            aria-label="Bild einfügen"
            class="p-1 rounded-md text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
            @click="fileInputRef?.click()"
          >
            <ImagePlus class="w-3.5 h-3.5" />
          </button>
        </AppTooltip>
        <input
          v-if="allowImages"
          ref="fileInputRef"
          type="file"
          accept="image/*"
          multiple
          class="hidden"
          @change="handleFileSelect"
        >
      </div>
    </div>

    <TabsContent
      value="write"
      class="focus:outline-none"
    >
      <textarea
        ref="textareaRef"
        v-model="model"
        :rows="rows"
        :placeholder="placeholder"
        class="w-full bg-transparent p-2.5 text-xs sm:text-sm text-text-main placeholder:text-text-muted/55 leading-relaxed outline-none resize-y block"
        @keydown.ctrl.enter.stop.prevent="emit('submit')"
        @paste="handlePaste"
      />
    </TabsContent>

    <TabsContent
      value="preview"
      class="p-3 min-h-[76px] text-xs sm:text-sm text-text-main focus:outline-none"
    >
      <MarkdownPreview
        :content="model"
        :resolve-image-url="resolveImageUrl"
        empty-text="Nichts zum Anzeigen."
      />
    </TabsContent>
  </TabsRoot>
</template>

<script setup lang="ts">
import { nextTick, ref, type Component } from 'vue'
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui'
import { Bold, CheckSquare, Code, ImagePlus, Italic, Link2, List } from 'lucide-vue-next'
import AppTooltip from './AppTooltip.vue'
import MarkdownPreview from './MarkdownPreview.vue'

const model = defineModel<string>({ required: true })

const props = withDefaults(
  defineProps<{
    placeholder?: string
    rows?: number
    allowImages?: boolean
    onImageUpload?: (file: File) => Promise<{ url: string; alt: string } | null>
    resolveImageUrl?: (src: string) => string | null
  }>(),
  { placeholder: 'Markdown schreiben...', rows: 4, allowImages: false, onImageUpload: undefined, resolveImageUrl: undefined }
)

const emit = defineEmits<{ (e: 'submit'): void }>()

const activeTab = defineModel<'write' | 'preview'>('mode', { default: 'write' })
const textareaRef = ref<HTMLTextAreaElement | null>(null)
const fileInputRef = ref<HTMLInputElement | null>(null)
const isDragging = ref(false)

interface ToolbarAction {
  label: string
  icon: Component
  before: string
  after: string
  placeholder: string
}

const toolbarActions: ToolbarAction[] = [
  { label: 'Fett', icon: Bold, before: '**', after: '**', placeholder: 'Text' },
  { label: 'Kursiv', icon: Italic, before: '*', after: '*', placeholder: 'Text' },
  { label: 'Code', icon: Code, before: '`', after: '`', placeholder: 'code' },
  { label: 'Link', icon: Link2, before: '[', after: '](https://)', placeholder: 'Linktext' },
  { label: 'Liste', icon: List, before: '- ', after: '', placeholder: 'Eintrag' },
  { label: 'Checkliste', icon: CheckSquare, before: '- [ ] ', after: '', placeholder: 'Aufgabe' },
]

const insertAtCursor = (snippet: string) => {
  const el = textareaRef.value
  const start = el?.selectionStart ?? model.value.length
  const end = el?.selectionEnd ?? model.value.length
  model.value = `${model.value.slice(0, start)}${snippet}${model.value.slice(end)}`
  void nextTick(() => {
    if (!el) return
    el.focus()
    const pos = start + snippet.length
    el.setSelectionRange(pos, pos)
  })
}

const applyWrap = (before: string, after: string, fallback: string) => {
  const el = textareaRef.value
  if (!el) return
  const start = el.selectionStart
  const end = el.selectionEnd
  const selected = model.value.slice(start, end) || fallback
  model.value = `${model.value.slice(0, start)}${before}${selected}${after}${model.value.slice(end)}`
  void nextTick(() => {
    el.focus()
    const selStart = start + before.length
    el.setSelectionRange(selStart, selStart + selected.length)
  })
}

const uploadImages = async (files: File[]) => {
  if (!props.allowImages || !props.onImageUpload) return
  for (const file of files) {
    if (!file.type.startsWith('image/')) continue
    const uploaded = await props.onImageUpload(file)
    if (uploaded) {
      insertAtCursor(`![${uploaded.alt}](${uploaded.url})\n`)
    }
  }
}

const handleFileSelect = (event: Event) => {
  const input = event.target as HTMLInputElement
  const files = input.files ? Array.from(input.files) : []
  input.value = ''
  void uploadImages(files)
}

const handlePaste = (event: ClipboardEvent) => {
  if (!props.allowImages || !props.onImageUpload) return
  const items = event.clipboardData?.items
  if (!items) return
  const images: File[] = []
  for (const item of Array.from(items)) {
    if (item.type.startsWith('image/')) {
      const file = item.getAsFile()
      if (file) images.push(file)
    }
  }
  if (images.length === 0) return
  event.preventDefault()
  void uploadImages(images)
}

const handleDragOver = () => { if (props.allowImages) isDragging.value = true }

const handleDrop = (event: DragEvent) => {
  isDragging.value = false
  if (!props.allowImages) return
  const files = event.dataTransfer?.files ? Array.from(event.dataTransfer.files) : []
  if (files.length > 0) void uploadImages(files)
}
</script>
