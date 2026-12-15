<template>
  <div class="pt-4 border-t border-border/60 space-y-2.5">
    <div class="flex items-center justify-between">
      <span class="text-xs font-semibold text-text-muted flex items-center gap-1.5">
        <ListChecks class="w-3.5 h-3.5 text-primary" />
        Checkliste
      </span>
      <span
        v-if="items.length > 0"
        :class="[
          'font-mono text-[11px] font-medium transition-colors duration-200',
          allChecked ? 'text-success' : 'text-text-muted',
        ]"
      >
        {{ checkedCount }} / {{ items.length }}
      </span>
    </div>

    <ChecklistProgressBar
      v-if="items.length > 0"
      :checked="checkedCount"
      :total="items.length"
    />

    <TransitionGroup
      v-if="items.length > 0"
      name="todo-list"
      tag="div"
      class="space-y-1 max-h-44 overflow-y-auto pr-1"
    >
      <div
        v-for="item in items"
        :key="item.id"
        class="group flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg hover:bg-surface-hover/50 text-sm transition"
      >
        <div
          class="flex items-center gap-2.5 flex-1 min-w-0 cursor-pointer select-none"
          @click="handleToggle(item)"
        >
          <TodoCheckButton
            size="sm"
            variant="primary"
            :checked="item.is_checked"
            @toggle="handleToggle(item)"
          />
          <span
            :class="[
              'truncate transition-colors duration-200',
              item.is_checked ? 'text-text-muted' : 'text-text-main',
            ]"
          >
            <span :class="['todo-strike', item.is_checked && 'todo-strike-active']">
              {{ item.title }}
            </span>
          </span>
        </div>
        <AppTooltip
          v-if="!readonly"
          text="Unterpunkt entfernen"
        >
          <button
            type="button"
            class="opacity-0 group-hover:opacity-100 p-1 rounded text-text-muted hover:text-danger transition cursor-pointer shrink-0"
            @click="$emit('delete', item.id)"
          >
            <Trash2 class="w-3.5 h-3.5" />
          </button>
        </AppTooltip>
      </div>
    </TransitionGroup>

    <div
      v-if="!readonly"
      class="flex items-center gap-2 pt-1"
    >
      <Plus class="w-3.5 h-3.5 text-text-muted shrink-0" />
      <input
        :value="newTitle"
        type="text"
        class="flex-1 bg-transparent text-sm text-text-main placeholder:text-text-muted/60 outline-none py-1 border-b border-transparent focus:border-primary/50 transition"
        placeholder="Unterpunkt hinzufügen + Enter..."
        :disabled="busy"
        @input="$emit('update:newTitle', ($event.target as HTMLInputElement).value)"
        @keydown.enter.prevent="$emit('add')"
      >
      <AppButton
        v-if="newTitle.trim()"
        variant="ghost"
        size="sm"
        :loading="busy"
        @click="$emit('add')"
      >
        Hinzufügen
      </AppButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { ListChecks, Plus, Trash2 } from 'lucide-vue-next';
import AppButton from '../../../../shared/ui/AppButton.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import TodoCheckButton from '../../components/TodoCheckButton.vue';
import ChecklistProgressBar from '../../components/ChecklistProgressBar.vue';
import { useFeedbackSounds } from '../../../setting/composables/useFeedbackSounds';

const props = defineProps<{
  items: Array<{ id: string; title: string; is_checked: boolean }>;
  newTitle: string;
  busy: boolean;
  readonly?: boolean;
}>();

const emit = defineEmits<{
  (e: 'update:newTitle', value: string): void;
  (e: 'add'): void;
  (e: 'toggle', itemId: string, checked: boolean): void;
  (e: 'delete', itemId: string): void;
}>();

const { playChecklistTick } = useFeedbackSounds();

const handleToggle = (item: { id: string; is_checked: boolean }) => {
  const next = !item.is_checked;
  if (next) playChecklistTick();
  emit('toggle', item.id, next);
};

const checkedCount = computed(() => props.items.filter((item) => item.is_checked).length);
const allChecked = computed(() => props.items.length > 0 && checkedCount.value >= props.items.length);
</script>
