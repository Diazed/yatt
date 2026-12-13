<template>
  <div
    v-if="showSettingsHint"
    class="p-4 rounded-xl border border-primary/25 bg-primary/8 flex items-start justify-between gap-3 text-xs"
  >
    <div class="flex items-start gap-2.5">
      <Info class="w-4 h-4 text-primary shrink-0 mt-0.5" />
      <div class="space-y-1.5">
        <p class="text-text-main leading-relaxed">
          <strong>Tipp:</strong> Du kannst anpassen, welche Spalten hier angezeigt werden und weitere Reporting-Optionen konfigurieren. Diese Optionen findest du im
          <router-link
            to="/settings?tab=reporting"
            class="text-primary font-semibold hover:underline ml-0.5"
          >
            Einstellungsmenü
          </router-link>
          <span>.</span>
        </p>
        <label class="inline-flex items-center gap-1.5 text-text-muted cursor-pointer select-none">
          <input
            v-model="dontShowHintAgain"
            type="checkbox"
            class="accent-primary rounded"
          >
          <span>Nicht wieder anzeigen</span>
        </label>
      </div>
    </div>

    <AppTooltip text="Schließen">
      <button
        type="button"
        class="btn-icon p-1 text-text-muted hover:text-text-main rounded-md"
        @click="onCloseHint"
      >
        <X class="w-4 h-4" />
      </button>
    </AppTooltip>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { Info, X } from 'lucide-vue-next';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';

const HINT_STORAGE_KEY = 'hide_reporting_settings_hint';

const showSettingsHint = ref(localStorage.getItem(HINT_STORAGE_KEY) !== 'true');
const dontShowHintAgain = ref(false);

const onCloseHint = () => {
  if (dontShowHintAgain.value) {
    localStorage.setItem(HINT_STORAGE_KEY, 'true');
  }
  showSettingsHint.value = false;
};
</script>
