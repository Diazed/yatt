<template>
  <BaseDialog
    v-model="isOpen"
    title="Externes Ticket abschließen"
    max-width="480px"
  >
    <div
      v-if="todo"
      class="space-y-4"
    >
      <div class="p-3 rounded-xl bg-surface-variant/35 border border-border space-y-1">
        <div class="flex items-center gap-2 text-xs">
          <span class="font-mono font-semibold px-1.5 py-0.5 rounded bg-primary/15 text-primary">
            {{ getExternalKey(todo) }}
          </span>
          <span class="text-text-muted">{{ providerName }}</span>
        </div>
        <p class="text-sm font-medium text-text-main break-words">
          {{ todo.title }}
        </p>
      </div>

      <label class="flex items-center gap-2.5 text-xs font-medium text-text-main cursor-pointer select-none">
        <input
          v-model="closeExternally"
          type="checkbox"
          class="rounded border-border text-primary focus:ring-primary"
        >
        <span>Auch in {{ isJiraTodo(todo) ? 'Jira' : 'GitLab' }} abschließen</span>
      </label>

      <label
        v-if="showWorklogOption"
        class="flex items-center gap-2.5 text-xs font-medium text-text-main cursor-pointer select-none"
      >
        <input
          v-model="bookWorklog"
          type="checkbox"
          class="rounded border-border text-primary focus:ring-primary"
        >
        <span class="inline-flex items-center gap-1.5 flex-wrap">
          <span>Ungebuchte Zeit ans Ticket buchen</span>
          <span class="px-1.5 py-0.5 rounded-md bg-primary/15 text-primary font-mono text-[11px] font-semibold tabular-nums">
            +{{ unloggedLabel }}
          </span>
        </span>
      </label>

      <div
        v-if="bidiConfig.allowComments"
        class="space-y-1.5"
      >
        <div class="flex items-center justify-between gap-2">
          <label class="block text-xs font-medium text-text-muted">
            Kommentar
          </label>
          <button
            v-if="activeNote"
            type="button"
            class="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline cursor-pointer"
            @click="applyActiveNote"
          >
            <FileText class="w-3 h-3" />
            Aktive Notiz übernehmen
          </button>
        </div>
        <textarea
          v-model="comment"
          rows="3"
          placeholder="Abschlusskommentar schreiben..."
          class="w-full rounded-lg border border-border bg-surface p-2.5 text-xs text-text-main placeholder:text-text-muted/60 outline-none focus:border-primary resize-y"
        />
      </div>

      <p
        v-if="errorMessage"
        class="text-xs text-danger"
      >
        {{ errorMessage }}
      </p>
    </div>

    <template #actions>
      <AppButton
        variant="ghost"
        size="sm"
        :disabled="busy"
        @click="isOpen = false"
      >
        Abbrechen
      </AppButton>
      <AppButton
        variant="secondary"
        size="sm"
        :disabled="busy"
        @click="submit(false)"
      >
        Nur lokal erledigen
      </AppButton>
      <AppButton
        variant="primary"
        size="sm"
        :loading="busy"
        @click="submit(closeExternally)"
      >
        Erledigen &amp; Senden
      </AppButton>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import * as E from 'fp-ts/Either';
import { FileText } from 'lucide-vue-next';
import BaseDialog from '../../../core/components/BaseDialog.vue';
import AppButton from '../../../shared/ui/AppButton.vue';
import { getActiveTimelineEntry } from '../../time_tracking/api';
import { useBidirectionalSyncSettings } from '../../setting/composables/useBidirectionalSyncSettings';
import { completeExternalTodo, getTodo, logExternalWorklog, type TodoDto } from '../api';
import { formatEstimateDuration } from '../board/composables/estimateHelpers';
import {
  getExternalKey,
  getExternalProviderName,
  isGitLabMr,
  isJiraTodo,
} from '../board/composables/externalTodoHelpers';

const props = defineProps<{ modelValue: boolean; todo: TodoDto | null }>();
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void; (e: 'completed'): void }>();

const isOpen = computed({
  get: () => props.modelValue,
  set: (v: boolean) => emit('update:modelValue', v),
});

const { config: bidiConfig } = useBidirectionalSyncSettings(() =>
  props.todo && isJiraTodo(props.todo) ? 'jira' : 'gitlab'
);
const closeExternally = ref(true);
const bookWorklog = ref(false);
const comment = ref('');
const activeNote = ref('');
const freshTodo = ref<TodoDto | null>(null);
const busy = ref(false);
const errorMessage = ref('');

const currentTodo = computed(() => freshTodo.value ?? props.todo);
const providerName = computed(() => (currentTodo.value ? getExternalProviderName(currentTodo.value) : ''));
const unloggedSeconds = computed(() =>
  currentTodo.value ? Math.max(0, currentTodo.value.tracked_seconds - currentTodo.value.external_logged_seconds) : 0
);
const unloggedLabel = computed(() => formatEstimateDuration(unloggedSeconds.value) || '1m');
const showWorklogOption = computed(
  () =>
    bidiConfig.syncWorklog &&
    unloggedSeconds.value >= 60 &&
    (bidiConfig.worklogMode === 'on_complete' || bidiConfig.worklogMode === 'auto')
);

watch(
  () => [props.modelValue, props.todo] as const,
  async ([open, target]) => {
    if (!open || !target) return;
    freshTodo.value = null;
    closeExternally.value = !isGitLabMr(target);
    comment.value = '';
    activeNote.value = '';
    errorMessage.value = '';
    busy.value = false;

    const [todoRes, activeRes] = await Promise.all([getTodo(target.id)(), getActiveTimelineEntry()()]);
    if (E.isRight(todoRes)) freshTodo.value = todoRes.right;
    bookWorklog.value = showWorklogOption.value;
    if (E.isRight(activeRes) && activeRes.right?.note?.trim()) {
      activeNote.value = activeRes.right.note.trim();
    }
  },
  { immediate: true }
);

const applyActiveNote = () => {
  if (!activeNote.value) return;
  comment.value = comment.value.trim() ? `${comment.value.trim()}\n\n${activeNote.value}` : activeNote.value;
};

const submit = async (shouldCloseExternally: boolean) => {
  if (!props.todo || busy.value) return;
  busy.value = true;
  errorMessage.value = '';

  if (shouldCloseExternally && bookWorklog.value && unloggedSeconds.value >= 60) {
    const wlRes = await logExternalWorklog(props.todo.id, unloggedSeconds.value)();
    if (E.isLeft(wlRes)) {
      busy.value = false;
      errorMessage.value = wlRes.left.code;
      return;
    }
  }

  const trimmedComment = comment.value.trim();
  const res = await completeExternalTodo(props.todo.id, shouldCloseExternally, trimmedComment || null)();
  busy.value = false;

  if (E.isLeft(res)) {
    errorMessage.value = res.left.code;
    return;
  }
  isOpen.value = false;
  emit('completed');
};
</script>
