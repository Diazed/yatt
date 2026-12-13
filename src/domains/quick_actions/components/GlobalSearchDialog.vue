<template>
  <DialogRoot
    :open="isOpen"
    @update:open="(val) => (val ? open() : close())"
  >
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs transition-opacity" />
      <DialogContent
        class="fixed left-1/2 top-[14vh] z-50 w-[94vw] max-w-2xl -translate-x-1/2 rounded-2xl bg-surface border border-border shadow-2xl overflow-hidden flex flex-col focus:outline-none"
        @open-auto-focus="handleOpenAutoFocus"
        @keydown.esc.prevent="close"
      >
        <DialogTitle class="sr-only">
          Schnellsuche und Timer starten
        </DialogTitle>
        <DialogDescription class="sr-only">
          Tätigkeiten und Todos suchen und direkt starten
        </DialogDescription>

        <ListboxRoot
          ref="listboxRef"
          highlight-on-hover
          loop
          :model-value="undefined"
          class="flex flex-col"
        >
          <div class="flex items-center gap-3 px-4 py-3 border-b border-border/80 bg-surface-variant/20">
            <Search class="w-4 h-4 text-text-muted shrink-0" />
            <ListboxFilter
              v-model="query"
              as-child
            >
              <input
                ref="searchInputRef"
                type="text"
                placeholder="Tätigkeit oder Todo suchen und starten..."
                class="w-full bg-transparent text-sm text-text-main placeholder:text-text-muted/60 outline-none"
              >
            </ListboxFilter>
            <button
              v-if="query"
              type="button"
              class="text-[11px] text-text-muted hover:text-text-main px-1.5 py-0.5 rounded bg-surface-variant cursor-pointer"
              @click="clearQuery"
            >
              Leeren
            </button>
          </div>

          <ListboxContent class="max-h-[54vh] overflow-y-auto p-2 space-y-3 outline-none">
            <div
              v-if="loading && flatResults.length === 0"
              class="py-8 text-center text-xs text-text-muted"
            >
              Lade Tätigkeiten und Todos...
            </div>
            <div
              v-else-if="flatResults.length === 0"
              class="py-8 text-center text-xs text-text-muted"
            >
              Keine passenden Tätigkeiten oder Todos gefunden.
            </div>

            <ListboxGroup v-if="activityItems.length > 0">
              <ListboxGroupLabel class="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Tätigkeiten
              </ListboxGroupLabel>
              <ListboxItem
                v-for="item in activityItems"
                :key="item.key"
                :value="item.key"
                class="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left text-text-main transition cursor-pointer outline-none hover:bg-surface-hover data-[highlighted]:bg-primary/15 data-[highlighted]:text-text-main"
                @select.prevent="startItem(item)"
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <span
                    class="w-2.5 h-2.5 rounded-full shrink-0"
                    :style="{ backgroundColor: item.activity.color || '#64748b' }"
                  />
                  <DynamicLucideIcon
                    v-if="item.activity.icon"
                    :name="item.activity.icon"
                    icon-class="w-3.5 h-3.5 text-text-muted shrink-0"
                  />
                  <span class="text-sm font-medium truncate">{{ item.activity.name }}</span>
                  <span
                    v-if="item.projectName"
                    class="text-xs text-text-muted truncate"
                  >· {{ item.projectName }}</span>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  <span
                    v-if="item.isRecent"
                    class="px-1.5 py-0.5 rounded text-[10px] font-medium bg-surface-variant text-text-muted"
                  >Zuletzt</span>
                  <Play class="w-3.5 h-3.5 text-primary" />
                </div>
              </ListboxItem>
            </ListboxGroup>

            <ListboxGroup v-if="todoItems.length > 0">
              <ListboxGroupLabel class="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                Todos
              </ListboxGroupLabel>
              <ListboxItem
                v-for="item in todoItems"
                :key="item.key"
                :value="item.key"
                class="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left text-text-main transition cursor-pointer outline-none hover:bg-surface-hover data-[highlighted]:bg-primary/15 data-[highlighted]:text-text-main"
                @select.prevent="startItem(item)"
              >
                <div class="flex items-center gap-2.5 min-w-0">
                  <span
                    class="w-2 h-2 rounded-full shrink-0"
                    :style="{ backgroundColor: item.todo.status_color || '#64748b' }"
                  />
                  <span
                    v-if="item.todo.gitlab_iid || item.todo.jira_issue_key"
                    class="font-mono text-xs text-primary shrink-0"
                  >{{ item.todo.jira_issue_key || `#${item.todo.gitlab_iid}` }}</span>
                  <span class="text-sm font-medium truncate">{{ item.todo.title }}</span>
                  <span
                    v-if="item.projectName"
                    class="text-xs text-text-muted truncate"
                  >· {{ item.projectName }}</span>
                </div>
                <div class="flex items-center gap-1.5 shrink-0">
                  <span
                    v-if="item.todo.status_system_role === 'in_progress'"
                    class="px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary/15 text-primary"
                  >{{ item.todo.status_name }}</span>
                  <span
                    v-for="tag in item.todo.tags.slice(0, 2)"
                    :key="tag.id"
                    class="px-1.5 py-0.5 rounded text-[10px] bg-surface-variant text-text-muted"
                  >{{ tag.name }}</span>
                  <Play class="w-3.5 h-3.5 text-primary ml-1" />
                </div>
              </ListboxItem>
            </ListboxGroup>
          </ListboxContent>
        </ListboxRoot>

        <div class="px-4 py-2 border-t border-border/70 bg-surface-variant/15 flex items-center justify-between text-[11px] text-text-muted">
          <div class="flex items-center gap-3">
            <span>↑↓ Navigieren</span>
            <span>↵ Timer starten</span>
          </div>
          <span>Esc Schließen</span>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import {
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
  ListboxContent,
  ListboxFilter,
  ListboxGroup,
  ListboxGroupLabel,
  ListboxItem,
  ListboxRoot,
} from 'reka-ui'
import { Play, Search } from 'lucide-vue-next'
import DynamicLucideIcon from '../../../shared/ui/DynamicLucideIcon.vue'
import { useGlobalSearch } from '../composables/useGlobalSearch'

const searchInputRef = ref<HTMLInputElement | null>(null)
const listboxRef = ref<{ highlightFirstItem: () => void } | null>(null)

const {
  isOpen, loading, query, activityItems, todoItems, flatResults,
  open, close, toggle, startItem,
} = useGlobalSearch()

const focusSearchInput = async (): Promise<void> => {
  await nextTick()
  searchInputRef.value?.focus()
}

const clearQuery = (): void => {
  query.value = ''
  void focusSearchInput()
  listboxRef.value?.highlightFirstItem()
}

const handleOpenAutoFocus = (event: Event): void => {
  event.preventDefault()
  void focusSearchInput()
}

watch(isOpen, (val) => {
  if (val) void focusSearchInput()
})

watch(loading, (isLoading) => {
  if (!isLoading && isOpen.value && flatResults.value.length > 0) {
    listboxRef.value?.highlightFirstItem()
  }
})

defineExpose({ open, close, toggle, isOpen })
</script>
