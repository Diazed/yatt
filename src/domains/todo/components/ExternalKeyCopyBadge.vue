<template>
  <AppTooltip
    v-if="displayKey"
    :text="copied ? 'Kopiert!' : `${fullKey} kopieren`"
  >
    <button
      type="button"
      data-testid="copy-external-key"
      :aria-label="`Ticket-Kennung ${fullKey} kopieren`"
      :class="[
        'inline-flex items-center gap-1 rounded font-mono font-semibold transition cursor-pointer hover:opacity-85',
        compact ? 'px-1.5 py-0.25 text-[11px]' : 'px-2 py-0.5 text-xs',
        badgeClass,
      ]"
      @click.stop="copyFullKey"
    >
      <GitMerge
        v-if="isMr"
        class="w-3 h-3 shrink-0"
      />
      <span>{{ displayKey }}</span>
      <template v-if="copied">
        <Check class="w-3 h-3 text-success shrink-0" />
        <span class="font-sans text-[10px] font-medium text-success">Kopiert</span>
      </template>
      <Copy
        v-else
        class="w-3 h-3 opacity-60 shrink-0"
      />
    </button>
  </AppTooltip>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { Check, Copy, GitMerge } from 'lucide-vue-next';
import AppTooltip from '../../../shared/ui/AppTooltip.vue';
import type { TodoDto } from '../api';
import {
  getExternalFullKey,
  getExternalKey,
  getExternalKeyBadgeClass,
  isGitLabMr,
} from '../board/composables/externalTodoHelpers';

const props = defineProps<{
  todo: TodoDto;
  showFullKey?: boolean;
  compact?: boolean;
}>();

const copied = ref(false);
let resetTimer: ReturnType<typeof setTimeout> | null = null;

const externalKey = computed(() => getExternalKey(props.todo));
const fullKey = computed(() => getExternalFullKey(props.todo));
const displayKey = computed(() => (props.showFullKey ? fullKey.value : externalKey.value));
const isMr = computed(() => isGitLabMr(props.todo));
const badgeClass = computed(() => getExternalKeyBadgeClass(props.todo));

watch(
  () => props.todo.id,
  () => {
    copied.value = false;
  }
);

onBeforeUnmount(() => {
  if (resetTimer) clearTimeout(resetTimer);
});

const copyFullKey = async () => {
  if (!fullKey.value) return;
  try {
    await navigator.clipboard?.writeText(fullKey.value);
    copied.value = true;
    if (resetTimer) clearTimeout(resetTimer);
    resetTimer = setTimeout(() => {
      copied.value = false;
    }, 1500);
  } catch {
    // Ignore clipboard write errors
  }
};
</script>
