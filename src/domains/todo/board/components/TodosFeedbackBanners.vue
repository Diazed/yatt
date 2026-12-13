<template>
  <div
    v-if="syncSummary"
    class="px-3.5 py-2 rounded-xl bg-surface border border-border shadow-xs flex items-center justify-between gap-3 flex-wrap shrink-0"
  >
    <div class="flex items-center gap-2.5 flex-wrap min-w-0">
      <span class="w-6 h-6 rounded-lg bg-success/15 text-success flex items-center justify-center shrink-0">
        <CheckCircle2 class="w-3.5 h-3.5" />
      </span>

      <template v-if="syncSummary.emptyNotice">
        <span class="text-xs text-text-muted">{{ syncSummary.emptyNotice }}</span>
      </template>

      <template v-else>
        <span class="text-xs font-semibold text-text-main">
          Synchronisiert
        </span>
        <div class="flex items-center gap-1.5 flex-wrap text-[11px]">
          <span class="px-2 py-0.5 rounded-full bg-surface-variant text-text-muted font-medium">
            {{ syncSummary.syncedRepos }} {{ syncSummary.syncedRepos === 1 ? 'Quelle' : 'Quellen' }}
          </span>
          <span
            v-if="syncSummary.created > 0"
            class="px-2 py-0.5 rounded-full bg-success/15 text-success font-medium"
          >
            +{{ syncSummary.created }} neu
          </span>
          <span
            v-if="syncSummary.updated > 0"
            class="px-2 py-0.5 rounded-full bg-primary/15 text-primary font-medium"
          >
            {{ syncSummary.updated }} aktualisiert
          </span>
          <span
            v-if="syncSummary.closed > 0"
            class="px-2 py-0.5 rounded-full bg-surface-variant text-text-main font-medium"
          >
            {{ syncSummary.closed }} geschlossen
          </span>
          <span
            v-if="syncSummary.reopened > 0"
            class="px-2 py-0.5 rounded-full bg-warning/15 text-warning font-medium"
          >
            {{ syncSummary.reopened }} wieder geöffnet
          </span>
          <span
            v-if="isNoChanges"
            class="text-text-muted"
          >
            Alles aktuell
          </span>
        </div>
      </template>
    </div>

    <button
      type="button"
      class="p-1 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer shrink-0"
      aria-label="Schließen"
      @click="$emit('clear-sync')"
    >
      <X class="w-3.5 h-3.5" />
    </button>
  </div>

  <div
    v-if="errorMessage"
    class="px-3.5 py-2 rounded-xl bg-danger/10 border border-danger/25 text-xs text-danger flex items-center justify-between gap-2 shrink-0"
  >
    <div class="flex items-center gap-2 min-w-0">
      <AlertCircle class="w-4 h-4 shrink-0" />
      <span class="truncate">{{ errorMessage }}</span>
    </div>
    <button
      type="button"
      class="p-0.5 text-danger hover:opacity-75 cursor-pointer shrink-0"
      aria-label="Schließen"
      @click="$emit('clear-error')"
    >
      <X class="w-3.5 h-3.5" />
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { AlertCircle, CheckCircle2, X } from 'lucide-vue-next';

export interface SyncBannerSummary {
  syncedRepos: number;
  created: number;
  updated: number;
  closed: number;
  reopened: number;
  emptyNotice?: string;
}

const props = defineProps<{
  syncSummary: SyncBannerSummary | null;
  errorMessage: string;
}>();

defineEmits<{
  (e: 'clear-sync'): void;
  (e: 'clear-error'): void;
}>();

const isNoChanges = computed(() => {
  const s = props.syncSummary;
  if (!s) return false;
  return s.created === 0 && s.updated === 0 && s.closed === 0 && s.reopened === 0;
});
</script>
