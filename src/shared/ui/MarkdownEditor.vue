<template>
  <TabsRoot
    v-model="activeTab"
    class="rounded-xl border border-border bg-surface overflow-hidden focus-within:border-primary/60 transition-colors"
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
      />
    </TabsContent>

    <TabsContent
      value="preview"
      class="p-3 min-h-[76px] text-xs sm:text-sm text-text-main focus:outline-none"
    >
      <!-- eslint-disable vue/no-v-html -->
      <div
        v-if="renderedHtml"
        class="space-y-1 break-words"
        v-html="renderedHtml"
      />
      <!-- eslint-enable vue/no-v-html -->
      <p
        v-else
        class="text-xs text-text-muted/70 italic"
      >
        Nichts zum Anzeigen.
      </p>
    </TabsContent>
  </TabsRoot>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, type Component } from 'vue'
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui'
import { Bold, CheckSquare, Code, Italic, Link2, List } from 'lucide-vue-next'
import { renderMarkdown } from './markdownRenderer'
import AppTooltip from './AppTooltip.vue'

const model = defineModel<string>({ required: true })

withDefaults(
  defineProps<{
    placeholder?: string
    rows?: number
  }>(),
  { placeholder: 'Markdown schreiben...', rows: 4 }
)

const emit = defineEmits<{ (e: 'submit'): void }>()

const activeTab = ref<'write' | 'preview'>('write')
const textareaRef = ref<HTMLTextAreaElement | null>(null)
const renderedHtml = computed(() => renderMarkdown(model.value))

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

const applyWrap = (before: string, after: string, fallback: string) => {
  const el = textareaRef.value
  if (!el) return
  const start = el.selectionStart
  const end = el.selectionEnd
  const selected = model.value.slice(start, end) || fallback
  const next = `${model.value.slice(0, start)}${before}${selected}${after}${model.value.slice(end)}`
  model.value = next
  void nextTick(() => {
    el.focus()
    const selStart = start + before.length
    el.setSelectionRange(selStart, selStart + selected.length)
  })
}
</script>
