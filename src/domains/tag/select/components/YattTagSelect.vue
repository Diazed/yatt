<template>
  <div class="flex flex-col gap-1.5 w-full">
    <div
      v-if="label || loading"
      class="flex items-center justify-between"
    >
      <label
        v-if="label"
        class="text-xs font-medium text-text-muted select-none"
      >
        {{ label }}
      </label>
      <span
        v-if="loading"
        class="text-[10px] text-text-muted"
      >Laden...</span>
    </div>

    <div class="flex flex-wrap items-center gap-1.5 min-h-[32px]">
      <span
        v-for="id in selectedIds"
        :key="id"
        class="group inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-medium bg-surface-variant/70 border border-border/80 text-text-main"
      >
        <span
          class="w-2 h-2 rounded-full shrink-0"
          :style="{ backgroundColor: getTagColor(id) || 'var(--color-text-muted)' }"
        />
        <span class="truncate max-w-[140px]">{{ getTagName(id) }}</span>
        <button
          type="button"
          class="text-text-muted hover:text-text-main cursor-pointer transition"
          aria-label="Tag entfernen"
          @click="toggleTag(id)"
        >
          <X class="w-3 h-3" />
        </button>
      </span>

      <PopoverRoot v-model:open="popoverOpen">
        <PopoverTrigger as-child>
          <button
            type="button"
            class="inline-flex items-center gap-1 h-7 px-2 rounded-md text-xs font-medium text-text-muted hover:text-text-main bg-surface border border-dashed border-border hover:border-primary/50 hover:bg-surface-hover/50 transition cursor-pointer"
          >
            <Plus class="w-3.5 h-3.5" />
            <span>{{ selectedIds.length > 0 ? 'Tag' : 'Tag hinzufügen' }}</span>
          </button>
        </PopoverTrigger>

        <PopoverPortal>
          <PopoverContent
            align="start"
            :side-offset="6"
            class="z-[60] w-56 rounded-xl border border-border bg-surface p-2 text-text-main shadow-2xl outline-none space-y-1.5"
          >
            <div class="relative">
              <Search class="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                v-model="search"
                type="text"
                placeholder="Tag suchen..."
                class="h-7 w-full pl-7 pr-2 rounded-lg bg-surface-variant/60 border border-border/80 text-xs text-text-main placeholder:text-text-muted outline-none focus:border-primary transition"
                @keydown.enter.prevent="toggleFirstMatch"
              >
            </div>

            <div class="max-h-48 overflow-y-auto space-y-0.5">
              <button
                v-for="tag in filteredTags"
                :key="tag.id"
                type="button"
                class="w-full px-2 py-1.5 rounded-lg text-left text-xs flex items-center justify-between gap-2 hover:bg-surface-hover transition cursor-pointer"
                @click="toggleTag(tag.id)"
              >
                <span class="flex items-center gap-2 min-w-0">
                  <span
                    class="w-2.5 h-2.5 rounded-full shrink-0"
                    :style="{ backgroundColor: tag.color || 'var(--color-text-muted)' }"
                  />
                  <span class="truncate text-text-main">{{ tag.name }}</span>
                </span>
                <Check
                  v-if="selectedIds.includes(tag.id)"
                  class="w-3.5 h-3.5 text-primary shrink-0"
                />
              </button>

              <p
                v-if="filteredTags.length === 0"
                class="py-3 text-center text-[11px] text-text-muted"
              >
                Keine Tags gefunden
              </p>
            </div>
          </PopoverContent>
        </PopoverPortal>
      </PopoverRoot>
    </div>

    <span
      v-if="hint"
      class="text-[11px] text-text-muted"
    >
      {{ hint }}
    </span>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui';
import { Check, Plus, Search, X } from 'lucide-vue-next';
import { getTags, type Tag } from '../../api';
import * as E from 'fp-ts/Either';

defineProps<{
  label?: string;
  hint?: string;
  persistentHint?: boolean;
}>();

const modelValue = defineModel<string[]>({ default: () => [] });

const tags = ref<Tag[]>([]);
const loading = ref(false);
const popoverOpen = ref(false);
const search = ref('');

const selectedIds = computed(() => modelValue.value || []);
const filteredTags = computed(() => {
  const q = search.value.trim().toLowerCase();
  return q ? tags.value.filter((t) => t.name.toLowerCase().includes(q)) : tags.value;
});

const getTagName = (id: string) => tags.value.find((t) => t.id === id)?.name || id;
const getTagColor = (id: string) => tags.value.find((t) => t.id === id)?.color;

const toggleTag = (id: string) => {
  modelValue.value = selectedIds.value.includes(id)
    ? selectedIds.value.filter((item) => item !== id)
    : [...selectedIds.value, id];
};

const toggleFirstMatch = () => {
  if (filteredTags.value.length > 0) {
    toggleTag(filteredTags.value[0].id);
    search.value = '';
  }
};

watch(popoverOpen, (open) => {
  if (!open) search.value = '';
});

onMounted(async () => {
  loading.value = true;
  const res = await getTags()();
  if (E.isRight(res)) tags.value = res.right;
  loading.value = false;
});
</script>
