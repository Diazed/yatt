<template>
  <div class="space-y-2.5">
    <div class="flex items-center justify-between gap-2">
      <h4 class="text-xs font-semibold uppercase tracking-wider text-text-muted">
        {{ title }}
      </h4>
      <span
        v-if="loading"
        class="text-[11px] text-text-muted"
      >
        Lade Vorschläge...
      </span>
    </div>

    <div class="flex items-center gap-1.5">
      <input
        v-model="query"
        type="text"
        class="input-text flex-1 text-xs py-1.5 px-2.5"
        :placeholder="placeholder"
        @keydown.enter.prevent="addRule(query)"
      >
      <button
        type="button"
        class="btn-secondary text-xs py-1.5 px-2.5 shrink-0 flex items-center gap-1"
        :disabled="!canAdd"
        @click="addRule(query)"
      >
        <Plus class="w-3.5 h-3.5" />
        Hinzufügen
      </button>
    </div>

    <div
      v-if="filteredSuggestions.length > 0"
      class="flex flex-wrap gap-1.5"
    >
      <button
        v-for="item in filteredSuggestions"
        :key="item"
        type="button"
        class="px-2 py-0.5 rounded-md text-[11px] font-medium border border-border/70 bg-surface-variant/30 text-text-muted hover:text-text-main hover:border-primary/50 transition cursor-pointer"
        @click="addRule(item)"
      >
        + {{ item }}
      </button>
    </div>

    <div
      v-if="modelValue.length === 0"
      class="text-xs text-text-muted py-2 px-3 rounded-lg border border-dashed border-border/70 text-center"
    >
      Keine Regeln konfiguriert
    </div>

    <div
      v-else
      class="space-y-1.5"
    >
      <div
        v-for="rule in modelValue"
        :key="rule.value"
        class="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-border/70 bg-surface-variant/20"
      >
        <span :class="['px-2 py-0.5 rounded text-xs font-medium truncate', badgeClass]">
          {{ rule.value }}
        </span>

        <div class="flex items-center gap-1.5 shrink-0">
          <div class="inline-flex rounded-md border border-border/80 bg-surface p-0.5">
            <AppTooltip text="Auto-Sync: Ordnet Tickets zu und setzt Status/Label beim Verschieben automatisch">
              <button
                type="button"
                :class="[toggleBaseClass, rule.auto_apply ? activeToggleClass : inactiveToggleClass]"
                @click="setAutoApply(rule.value, true)"
              >
                <ArrowLeftRight class="w-3 h-3" />
                Auto-Sync
              </button>
            </AppTooltip>
            <AppTooltip text="Nur Lesen: Ordnet Tickets beim Sync zu, ohne Status/Label automatisch anzuwenden">
              <button
                type="button"
                :class="[toggleBaseClass, !rule.auto_apply ? activeToggleClass : inactiveToggleClass]"
                @click="setAutoApply(rule.value, false)"
              >
                <Eye class="w-3 h-3" />
                Nur Lesen
              </button>
            </AppTooltip>
          </div>

          <AppTooltip text="Regel entfernen">
            <button
              type="button"
              aria-label="Regel entfernen"
              class="btn-icon p-1 text-text-muted hover:text-danger"
              @click="removeRule(rule.value)"
            >
              <Trash2 class="w-3.5 h-3.5" />
            </button>
          </AppTooltip>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { ArrowLeftRight, Eye, Plus, Trash2 } from 'lucide-vue-next';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import type { StatusMappingRule } from '../../api';

const props = withDefaults(
  defineProps<{
    modelValue: StatusMappingRule[];
    title: string;
    suggestions: string[];
    loading?: boolean;
    accent: 'gitlab' | 'jira';
    placeholder: string;
  }>(),
  {
    loading: false,
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: StatusMappingRule[]): void;
}>();

const query = ref('');

const toggleBaseClass = 'inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition cursor-pointer';
const activeToggleClass = 'bg-primary text-white shadow-xs';
const inactiveToggleClass = 'text-text-muted hover:text-text-main';

const badgeClass = computed(() =>
  props.accent === 'gitlab'
    ? 'bg-orange-500/15 text-orange-600 dark:text-orange-400'
    : 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
);

const existingSet = computed(() => new Set(props.modelValue.map((r) => r.value.toLowerCase())));

const canAdd = computed(() => {
  const trimmed = query.value.trim();
  return trimmed.length > 0 && !existingSet.value.has(trimmed.toLowerCase());
});

const filteredSuggestions = computed(() => {
  const needle = query.value.trim().toLowerCase();
  return props.suggestions
    .filter((s) => !existingSet.value.has(s.toLowerCase()))
    .filter((s) => !needle || s.toLowerCase().includes(needle))
    .slice(0, 10);
});

const addRule = (rawValue: string) => {
  const trimmed = rawValue.trim();
  if (!trimmed || existingSet.value.has(trimmed.toLowerCase())) return;
  emit('update:modelValue', [...props.modelValue, { value: trimmed, auto_apply: true }]);
  query.value = '';
};

const setAutoApply = (value: string, autoApply: boolean) => {
  emit(
    'update:modelValue',
    props.modelValue.map((r) => (r.value === value ? { ...r, auto_apply: autoApply } : r))
  );
};

const removeRule = (value: string) => {
  emit('update:modelValue', props.modelValue.filter((r) => r.value !== value));
};
</script>
