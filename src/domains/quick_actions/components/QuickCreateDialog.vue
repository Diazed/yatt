<template>
  <DialogRoot
    :open="isOpen"
    @update:open="(val) => (val ? open() : close())"
  >
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs transition-opacity" />
      <DialogContent
        class="fixed left-1/2 top-[18vh] z-50 w-[94vw] max-w-md -translate-x-1/2 rounded-2xl bg-surface border border-border shadow-2xl overflow-hidden flex flex-col focus:outline-none"
        @open-auto-focus="handleOpenAutoFocus"
        @keydown="handleKeyDown"
      >
        <div class="px-4 py-3 border-b border-border/80 flex items-center justify-between gap-3 bg-surface-variant/20">
          <DialogTitle class="text-xs font-semibold uppercase tracking-wider text-text-muted">
            Schnell erstellen
          </DialogTitle>
          <button
            type="button"
            class="p-1 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
            aria-label="Schließen"
            @click="close"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <DialogDescription class="sr-only">
          Wähle einen Eintragstyp zum Erstellen aus
        </DialogDescription>

        <ListboxRoot
          ref="listboxRef"
          highlight-on-hover
          loop
          :model-value="undefined"
          class="flex flex-col"
        >
          <ListboxContent class="p-2 space-y-1 outline-none">
            <ListboxItem
              v-for="opt in OPTIONS"
              :key="opt.type"
              :value="opt.type"
              class="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left text-text-main transition cursor-pointer outline-none hover:bg-surface-hover data-[highlighted]:bg-primary/15 data-[highlighted]:text-text-main"
              @select.prevent="selectOption(opt.type)"
            >
              <div class="flex items-center gap-3 min-w-0">
                <div class="w-8 h-8 rounded-lg bg-surface-variant border border-border/70 flex items-center justify-center shrink-0">
                  <component
                    :is="opt.icon"
                    class="w-4 h-4 text-primary"
                  />
                </div>
                <div class="min-w-0">
                  <div class="text-sm font-medium text-text-main">
                    {{ opt.label }}
                  </div>
                  <div class="text-xs text-text-muted truncate">
                    {{ opt.description }}
                  </div>
                </div>
              </div>
              <kbd class="px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold bg-surface-variant border border-border text-text-muted shrink-0">
                {{ opt.shortcut }}
              </kbd>
            </ListboxItem>
          </ListboxContent>
        </ListboxRoot>

        <div class="px-4 py-2 border-t border-border/70 bg-surface-variant/15 flex items-center justify-between text-[11px] text-text-muted">
          <div class="flex items-center gap-3">
            <span>1–5 Direktwahl</span>
            <span>↑↓ Navigieren</span>
            <span>↵ Öffnen</span>
          </div>
          <span>Esc Schließen</span>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>

  <QuickCreateEntityHost ref="entityHostRef" />
</template>

<script setup lang="ts">
import { nextTick, ref, watch, type Component } from 'vue'
import {
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
  ListboxContent,
  ListboxItem,
  ListboxRoot,
} from 'reka-ui'
import { CalendarPlus, CheckSquare, FolderPlus, Layers, Tag, X } from 'lucide-vue-next'
import QuickCreateEntityHost from './QuickCreateEntityHost.vue'
import type { QuickCreateEntityType } from '../composables/useQuickCreate'

interface QuickCreateOption {
  type: QuickCreateEntityType
  label: string
  description: string
  shortcut: string
  icon: Component
}

const OPTIONS: QuickCreateOption[] = [
  { type: 'todo', label: 'Todo', description: 'Neue Aufgabe anlegen', shortcut: '1', icon: CheckSquare },
  { type: 'activity', label: 'Tätigkeit', description: 'Neue Tätigkeit für Zeiterfassung', shortcut: '2', icon: Layers },
  { type: 'project', label: 'Projekt', description: 'Neues Projekt erstellen', shortcut: '3', icon: FolderPlus },
  { type: 'tag', label: 'Tag', description: 'Neuen Tag mit Farbe anlegen', shortcut: '4', icon: Tag },
  { type: 'meeting', label: 'Meeting', description: 'Wiederkehrendes Meeting planen', shortcut: '5', icon: CalendarPlus },
]

const isOpen = ref(false)
const listboxRef = ref<{ highlightItem: (value: QuickCreateEntityType) => void } | null>(null)
const entityHostRef = ref<InstanceType<typeof QuickCreateEntityHost> | null>(null)

const open = (): void => {
  isOpen.value = true
}

const close = (): void => {
  isOpen.value = false
}

const toggle = (): void => {
  if (isOpen.value) close()
  else open()
}

const selectOption = (type: QuickCreateEntityType): void => {
  close()
  void entityHostRef.value?.openEntity(type)
}

const focusFirstOption = async (): Promise<void> => {
  await nextTick()
  const first = OPTIONS[0]
  if (first) listboxRef.value?.highlightItem(first.type)
}

const handleOpenAutoFocus = (event: Event): void => {
  event.preventDefault()
  void focusFirstOption()
}

watch(isOpen, (val) => {
  if (val) void focusFirstOption()
})

const handleKeyDown = (event: KeyboardEvent): void => {
  if (event.ctrlKey || event.metaKey || event.altKey) return
  if (event.key === 'Escape') {
    event.preventDefault()
    close()
    return
  }
  const num = Number(event.key)
  if (num >= 1 && num <= OPTIONS.length) {
    event.preventDefault()
    selectOption(OPTIONS[num - 1].type)
  }
}

defineExpose({ open, close, toggle, isOpen })
</script>
