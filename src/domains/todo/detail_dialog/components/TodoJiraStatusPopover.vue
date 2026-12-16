<template>
  <PopoverRoot v-model:open="open">
    <PopoverTrigger as-child>
      <button
        type="button"
        aria-label="Jira-Status ändern"
        class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-surface border border-border text-text-main hover:border-primary/60 hover:text-primary transition cursor-pointer"
      >
        <span>{{ state }}</span>
        <ChevronDown class="w-3 h-3 text-text-muted" />
      </button>
    </PopoverTrigger>
    <PopoverPortal>
      <PopoverContent
        align="start"
        :side-offset="4"
        class="z-[60] min-w-44 max-w-64 rounded-xl border border-border bg-surface p-1.5 shadow-xl space-y-0.5 outline-none"
      >
        <div
          v-if="loading"
          class="px-2 py-1.5 text-xs text-text-muted flex items-center gap-1.5"
        >
          <Loader2 class="w-3.5 h-3.5 animate-spin" />
          <span>Status werden geladen...</span>
        </div>
        <p
          v-else-if="error"
          class="px-2 py-1.5 text-xs text-danger"
        >
          {{ error }}
        </p>
        <p
          v-else-if="transitions.length === 0"
          class="px-2 py-1.5 text-xs text-text-muted"
        >
          Keine Übergänge verfügbar
        </p>
        <button
          v-for="tr in transitions"
          v-else
          :key="tr.id"
          type="button"
          :disabled="transitioning"
          class="w-full text-left px-2 py-1.5 rounded-lg text-xs text-text-main hover:bg-surface-hover transition flex items-center justify-between gap-2 cursor-pointer disabled:opacity-50"
          @click="handleSelectTransition(tr)"
        >
          <span class="truncate">{{ tr.name }}</span>
          <span
            v-if="tr.target_status_name && tr.target_status_name !== tr.name"
            class="text-[10px] text-text-muted truncate"
          >
            {{ tr.target_status_name }}
          </span>
        </button>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import * as E from 'fp-ts/Either';
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui';
import { ChevronDown, Loader2 } from 'lucide-vue-next';
import {
  getJiraTodoTransitions,
  transitionJiraTodo,
  type JiraTransitionOptionDto,
  type TodoDto,
} from '../../api';
import { formatAppError } from '../../board/composables/todoHelpers';

const props = defineProps<{
  todoId: string;
  state: string;
}>();

const emit = defineEmits<{
  (e: 'updated', todo: TodoDto): void;
}>();

const open = ref(false);
const loading = ref(false);
const transitioning = ref(false);
const error = ref('');
const transitions = ref<JiraTransitionOptionDto[]>([]);

const loadTransitions = async () => {
  loading.value = true;
  error.value = '';
  const res = await getJiraTodoTransitions(props.todoId)();
  loading.value = false;
  if (E.isRight(res)) {
    transitions.value = res.right;
  } else {
    error.value = formatAppError(res.left);
  }
};

watch(open, (isOpen) => {
  if (isOpen) void loadTransitions();
});

watch(
  () => props.todoId,
  () => {
    open.value = false;
    transitions.value = [];
    error.value = '';
  }
);

const handleSelectTransition = async (tr: JiraTransitionOptionDto) => {
  if (transitioning.value) return;
  transitioning.value = true;
  error.value = '';
  const res = await transitionJiraTodo(props.todoId, tr.id)();
  transitioning.value = false;
  if (E.isRight(res)) {
    open.value = false;
    emit('updated', res.right);
  } else {
    error.value = formatAppError(res.left);
  }
};
</script>
