<template>
  <div class="flex flex-col gap-1.5 w-full">
    <label
      v-if="label && !compact"
      class="text-xs font-medium text-text-muted select-none"
    >
      {{ label }}
    </label>

    <PopoverRoot v-model:open="popoverOpen">
      <div class="flex items-center gap-1.5 min-w-0">
        <PopoverTrigger as-child>
          <button
            v-if="selectedTodo"
            type="button"
            class="flex-1 min-w-0 inline-flex items-center gap-2 h-8 px-2.5 rounded-lg text-xs font-medium bg-surface-variant/70 border border-border/80 text-text-main hover:border-primary/50 transition cursor-pointer"
          >
            <span
              class="w-2 h-2 rounded-full shrink-0"
              :style="{ backgroundColor: selectedTodo.status_color || 'var(--color-text-muted)' }"
            />
            <span
              v-if="formatKey(selectedTodo)"
              class="font-mono text-[11px] text-text-muted shrink-0"
            >{{ formatKey(selectedTodo) }}</span>
            <span class="truncate">{{ selectedTodo.title }}</span>
          </button>
          <button
            v-else
            type="button"
            class="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-text-muted hover:text-text-main bg-surface border border-dashed border-border hover:border-primary/50 hover:bg-surface-hover/50 transition cursor-pointer"
          >
            <Plus class="w-3.5 h-3.5" />
            <span>Todo verknüpfen</span>
          </button>
        </PopoverTrigger>

        <button
          v-if="selectedTodo"
          type="button"
          class="h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-lg text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
          aria-label="Todo-Verknüpfung entfernen"
          @click="selectTodo(null)"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>

      <PopoverPortal>
        <PopoverContent
          align="start"
          :side-offset="6"
          class="z-[60] w-72 rounded-xl border border-border bg-surface p-2 text-text-main shadow-2xl outline-none space-y-1.5"
        >
          <div class="relative">
            <Search class="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              v-model="search"
              type="text"
              placeholder="Todo suchen..."
              class="h-7 w-full pl-7 pr-2 rounded-lg bg-surface-variant/60 border border-border/80 text-xs text-text-main placeholder:text-text-muted outline-none focus:border-primary transition"
            >
          </div>

          <div class="max-h-56 overflow-y-auto space-y-0.5">
            <button
              v-if="modelValue"
              type="button"
              class="w-full px-2 py-1.5 rounded-lg text-left text-xs text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
              @click="selectTodo(null)"
            >
              Keine Verknüpfung
            </button>

            <button
              v-for="todo in filteredTodos"
              :key="todo.id"
              type="button"
              class="w-full px-2 py-1.5 rounded-lg text-left text-xs flex items-center justify-between gap-2 hover:bg-surface-hover transition cursor-pointer"
              :class="{ 'opacity-50': isDone(todo) }"
              @click="selectTodo(todo.id === modelValue ? null : todo)"
            >
              <span class="flex items-center gap-2 min-w-0">
                <span
                  class="w-2 h-2 rounded-full shrink-0"
                  :style="{ backgroundColor: todo.status_color || 'var(--color-text-muted)' }"
                />
                <span
                  v-if="formatKey(todo)"
                  class="font-mono text-[10px] text-text-muted shrink-0"
                >{{ formatKey(todo) }}</span>
                <span class="truncate">{{ todo.title }}</span>
              </span>
              <Check
                v-if="todo.id === modelValue"
                class="w-3.5 h-3.5 text-primary shrink-0"
              />
            </button>

            <p
              v-if="filteredTodos.length === 0"
              class="px-2 py-3 text-center text-xs text-text-muted"
            >
              Keine Todos gefunden
            </p>
          </div>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { Check, Plus, Search, X } from 'lucide-vue-next'
import * as E from 'fp-ts/Either'
import { getTodos, type TodoDto } from '../../api'

const props = defineProps<{
  modelValue: string | null
  label?: string
  compact?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string | null]
  select: [todo: TodoDto | null]
}>()

const todos = ref<TodoDto[]>([])
const search = ref('')
const popoverOpen = ref(false)

const loadTodos = async () => {
  const res = await getTodos(null, true)()
  if (E.isRight(res)) todos.value = res.right
}

const isDone = (todo: TodoDto) => todo.jira_status_category === 'done'
const formatKey = (todo: TodoDto) =>
  todo.gitlab_iid ? `#${todo.gitlab_iid}` : todo.jira_issue_key ?? null

const selectedTodo = computed(
  () => todos.value.find((t) => t.id === props.modelValue) ?? null
)

const statusRank = (todo: TodoDto) => {
  if (todo.jira_status_category === 'in_progress') return 0
  if (todo.jira_status_category === 'done') return 2
  return 1
}

const filteredTodos = computed(() => {
  const q = search.value.trim().toLowerCase()
  const list = q
    ? todos.value.filter((t) => {
        const key = formatKey(t)?.toLowerCase() ?? ''
        const proj = t.project_name?.toLowerCase() ?? ''
        return t.title.toLowerCase().includes(q) || key.includes(q) || proj.includes(q)
      })
    : todos.value
  return [...list].sort((a, b) => statusRank(a) - statusRank(b))
})

const selectTodo = (todo: TodoDto | null) => {
  emit('update:modelValue', todo?.id ?? null)
  emit('select', todo)
  popoverOpen.value = false
}

watch(popoverOpen, (open) => {
  if (open) {
    search.value = ''
    void loadTodos()
  }
})

onMounted(() => {
  void loadTodos()
  window.addEventListener('todos-updated', loadTodos)
})

onUnmounted(() => {
  window.removeEventListener('todos-updated', loadTodos)
})
</script>
