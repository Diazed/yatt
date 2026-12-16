<template>
  <PopoverRoot v-model:open="open">
    <PopoverTrigger as-child>
      <button
        type="button"
        aria-label="Labels bearbeiten"
        title="Labels &amp; Tags bearbeiten"
        :class="[
          'inline-flex items-center gap-0.5 rounded-full border border-dashed border-border/80 bg-surface-variant/40 text-text-muted hover:text-text-main hover:border-primary/50 hover:bg-surface-hover transition cursor-pointer shrink-0',
          compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]',
        ]"
        @click.stop
      >
        <Tag class="w-2.5 h-2.5" />
        <Plus class="w-2.5 h-2.5" />
      </button>
    </PopoverTrigger>

    <PopoverPortal>
      <PopoverContent
        align="start"
        :side-offset="6"
        :collision-padding="8"
        class="z-[60] w-64 rounded-xl border border-border bg-surface p-2 text-text-main shadow-2xl outline-none space-y-2"
        @click.stop
      >
        <div class="relative">
          <Search class="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            v-model="query"
            type="text"
            placeholder="Label suchen oder hinzufügen..."
            class="h-7 w-full pl-7 pr-2 rounded-lg bg-surface-variant/60 border border-border/80 text-xs text-text-main placeholder:text-text-muted outline-none focus:border-primary transition"
            @keydown.enter.prevent="onEnter"
          >
        </div>

        <p
          v-if="errorMessage"
          class="text-[11px] text-danger px-1"
        >
          {{ errorMessage }}
        </p>

        <div class="max-h-60 overflow-y-auto space-y-2 pr-0.5">
          <div
            v-if="isExternal"
            class="space-y-1"
          >
            <div class="flex items-center justify-between px-1">
              <span class="text-[10px] font-semibold uppercase tracking-wider text-text-muted">
                {{ externalSectionTitle }}
              </span>
              <span
                v-if="loading"
                class="text-[10px] text-text-muted"
              >
                Laden...
              </span>
            </div>

            <button
              v-if="canCreateCustomExternal"
              type="button"
              :disabled="saving"
              class="w-full px-2 py-1.5 rounded-lg text-left text-xs flex items-center gap-1.5 text-primary hover:bg-primary/10 transition cursor-pointer disabled:opacity-50"
              @click="addCustomExternalLabel"
            >
              <Plus class="w-3.5 h-3.5 shrink-0" />
              <span class="truncate">„{{ query.trim() }}“ hinzufügen</span>
            </button>

            <button
              v-for="label in filteredExternalLabels"
              :key="label"
              type="button"
              :disabled="saving"
              class="w-full px-2 py-1 rounded-lg text-left text-xs flex items-center justify-between gap-2 hover:bg-surface-hover transition cursor-pointer disabled:opacity-50"
              @click="toggleExternalLabel(label)"
            >
              <span class="truncate text-text-main">{{ label }}</span>
              <Check
                v-if="selectedExtLabels.includes(label)"
                class="w-3.5 h-3.5 text-primary shrink-0"
              />
            </button>

            <p
              v-if="!loading && filteredExternalLabels.length === 0 && !canCreateCustomExternal"
              class="px-2 py-1 text-[11px] text-text-muted"
            >
              Keine externen Labels
            </p>
          </div>

          <div class="space-y-1">
            <span class="block px-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">
              Lokale Tags
            </span>

            <button
              v-for="tag in filteredTags"
              :key="tag.id"
              type="button"
              :disabled="saving"
              class="w-full px-2 py-1 rounded-lg text-left text-xs flex items-center justify-between gap-2 hover:bg-surface-hover transition cursor-pointer disabled:opacity-50"
              @click="toggleTag(tag.id)"
            >
              <span class="flex items-center gap-2 min-w-0">
                <span
                  class="w-2 h-2 rounded-full shrink-0"
                  :style="{ backgroundColor: tag.color || 'var(--color-text-muted)' }"
                />
                <span class="truncate text-text-main">{{ tag.name }}</span>
              </span>
              <Check
                v-if="selectedTagIds.includes(tag.id)"
                class="w-3.5 h-3.5 text-primary shrink-0"
              />
            </button>

            <p
              v-if="!loading && filteredTags.length === 0"
              class="px-2 py-1 text-[11px] text-text-muted"
            >
              Keine Tags gefunden
            </p>
          </div>
        </div>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<script setup lang="ts">
import { toRef } from 'vue';
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui';
import { Check, Plus, Search, Tag } from 'lucide-vue-next';
import type { TodoDto } from '../api';
import { useTodoLabelsPopover } from '../composables/useTodoLabelsPopover';

const props = withDefaults(
  defineProps<{
    todo: TodoDto;
    compact?: boolean;
  }>(),
  { compact: false }
);

const emit = defineEmits<{
  updated: [todo: TodoDto];
}>();

const {
  open,
  query,
  loading,
  saving,
  errorMessage,
  isExternal,
  externalSectionTitle,
  selectedTagIds,
  selectedExtLabels,
  filteredExternalLabels,
  filteredTags,
  canCreateCustomExternal,
  toggleExternalLabel,
  addCustomExternalLabel,
  toggleTag,
} = useTodoLabelsPopover(toRef(props, 'todo'), (updated) => emit('updated', updated));

const onEnter = () => {
  if (canCreateCustomExternal.value) {
    addCustomExternalLabel();
  }
};
</script>
