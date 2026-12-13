<template>
  <div class="py-1 space-y-3.5">
    <DashboardActiveTodoHeader
      :todo="todo"
      :is-paused="isPaused"
      @back="$emit('back')"
      @open="$emit('open', todo)"
      @toggle-pause="togglePause"
      @stop-timer="$emit('stop-timer')"
    />

    <div class="space-y-2 max-w-3xl">
      <div class="flex items-start gap-2.5">
        <TodoCheckButton
          class="mt-0.5"
          spark
          :checked="completing"
          :disabled="completing"
          title="Als erledigt markieren"
          @toggle="triggerComplete"
        />

        <h2
          :class="[
            'text-base font-semibold leading-snug transition-colors duration-200',
            completing ? 'text-text-muted' : 'text-text-main',
          ]"
        >
          <span
            v-if="externalKey"
            class="font-mono text-sm font-normal text-text-muted mr-1.5"
          >{{ externalKey }}</span>
          <span :class="['todo-strike', completing && 'todo-strike-active']">
            {{ todo.title }}
          </span>
          <AppTooltip
            v-if="externalUrl"
            :text="`In ${externalProvider} öffnen`"
          >
            <button
              type="button"
              class="inline-flex items-center align-middle ml-1.5 p-0.5 rounded text-text-muted hover:text-primary transition cursor-pointer"
              @click="openExternal(externalUrl)"
            >
              <ExternalLink class="w-3.5 h-3.5" />
            </button>
          </AppTooltip>
        </h2>
      </div>

      <div class="pl-7 space-y-3">
        <!-- eslint-disable vue/no-v-html -->
        <div
          v-if="todo.description"
          class="text-sm text-text-muted leading-relaxed break-words"
          v-html="renderMarkdown(todo.description)"
        />
        <!-- eslint-enable vue/no-v-html -->

        <div
          v-if="todo.checklist_items.length > 0"
          class="pt-2 border-t border-border/50 space-y-1.5"
        >
          <div class="flex items-center gap-2 text-xs text-text-muted">
            <span class="font-medium text-text-main">Checkliste</span>
            <span class="font-mono text-[11px]">{{ checkedCount }}/{{ todo.checklist_items.length }}</span>
          </div>

          <div class="space-y-1.5 max-h-40 overflow-y-auto pr-1">
            <label
              v-for="item in todo.checklist_items"
              :key="item.id"
              class="flex items-start gap-2.5 text-sm cursor-pointer select-none group"
            >
              <input
                type="checkbox"
                :checked="item.is_checked"
                class="mt-1 accent-primary rounded cursor-pointer"
                @change="$emit('toggle-checklist', item)"
              >
              <span :class="item.is_checked ? 'line-through text-text-muted' : 'text-text-main group-hover:text-primary transition'">
                {{ item.title }}
              </span>
            </label>
          </div>
        </div>

        <div
          v-if="todo.tags.length > 0"
          class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted/80"
        >
          <span
            v-for="tag in todo.tags"
            :key="tag.id"
            class="inline-flex items-center gap-1.5"
          >
            <span
              class="w-1.5 h-1.5 rounded-full shrink-0"
              :style="{ backgroundColor: tag.color || 'var(--color-text-muted)' }"
            />
            <span>{{ tag.name }}</span>
          </span>
        </div>

        <div
          v-if="isExternal"
          class="pt-2 border-t border-border/50 space-y-3"
        >
          <button
            type="button"
            class="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted hover:text-primary transition cursor-pointer"
            @click="expandedFull = !expandedFull"
          >
            <ChevronDown
              class="w-3.5 h-3.5 transition-transform"
              :class="{ 'rotate-180': expandedFull }"
            />
            <MessageSquare class="w-3.5 h-3.5" />
            <span>{{ expandedFull ? 'Ticket-Details & Kommentare einklappen' : 'Kommentare & Ticket-Aktionen aufklappen' }}</span>
          </button>

          <div
            v-if="expandedFull"
            class="space-y-3"
          >
            <TodoGitLabInfoBanner :todo="todo" />
            <TodoExternalCommentsSection :todo="todo" />
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { openUrl } from '@tauri-apps/plugin-opener';
import { ChevronDown, ExternalLink, MessageSquare } from 'lucide-vue-next';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import { renderMarkdown } from '../../../../shared/ui/markdownRenderer';
import TodoCheckButton from '../../components/TodoCheckButton.vue';
import TodoGitLabInfoBanner from '../../detail_dialog/components/TodoGitLabInfoBanner.vue';
import TodoExternalCommentsSection from '../../detail_dialog/components/TodoExternalCommentsSection.vue';
import DashboardActiveTodoHeader from './DashboardActiveTodoHeader.vue';
import { useFeedbackSounds } from '../../../setting/composables/useFeedbackSounds';
import { useActiveTimerController } from '../../../time_tracking/composables/useActiveTimerController';
import {
  getExternalKey,
  getExternalProviderName,
  getExternalUrl,
  isExternalTodo,
} from '../../board/composables/externalTodoHelpers';
import type { TodoChecklistItem, TodoDto } from '../../api';

const props = defineProps<{ todo: TodoDto }>();

const emit = defineEmits<{
  (e: 'back'): void;
  (e: 'open', todo: TodoDto): void;
  (e: 'complete', todo: TodoDto): void;
  (e: 'stop-timer'): void;
  (e: 'toggle-checklist', item: TodoChecklistItem): void;
}>();

const completing = ref(false);
const expandedFull = ref(false);
let completeTimer: ReturnType<typeof setTimeout> | null = null;
const { playTodoComplete } = useFeedbackSounds();
const { isPaused, togglePause } = useActiveTimerController();

watch(() => props.todo.id, () => { expandedFull.value = false; });

const isExternal = computed(() => isExternalTodo(props.todo));
const externalKey = computed(() => getExternalKey(props.todo));
const externalUrl = computed(() => getExternalUrl(props.todo));
const externalProvider = computed(() => getExternalProviderName(props.todo));
const checkedCount = computed(() => props.todo.checklist_items.filter((i) => i.is_checked).length);

const triggerComplete = () => {
  if (completing.value) return;
  completing.value = true;
  playTodoComplete();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  completeTimer = setTimeout(() => emit('complete', props.todo), reduced ? 0 : 900);
};

onBeforeUnmount(() => { if (completeTimer) clearTimeout(completeTimer); });
const openExternal = (url: string) => void openUrl(url);
</script>
