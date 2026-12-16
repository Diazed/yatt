<template>
  <AppDialog
    :open="show"
    title="Anwendung schließen"
    max-width="md"
    priority="urgent"
    @update:open="show = $event"
  >
    <template #header-prefix>
      <Power class="w-3.5 h-3.5 text-danger shrink-0" />
    </template>

    <div class="flex items-start gap-3.5">
      <div class="w-10 h-10 rounded-xl bg-danger/10 text-danger border border-danger/20 flex items-center justify-center shrink-0">
        <Timer class="w-5 h-5" />
      </div>
      <div class="min-w-0 space-y-1.5">
        <h3 class="text-base font-semibold text-text-main">
          Timer läuft noch
        </h3>
        <p class="text-xs text-text-muted leading-relaxed">
          Aktive Tätigkeit: <span class="font-medium text-text-main">{{ activeActivityName }}</span>.
          Soll der Timer vor dem Schließen gestoppt werden oder im Hintergrund weiterlaufen?
        </p>
      </div>
    </div>

    <template #footer>
      <div class="flex flex-wrap items-center justify-end gap-2 w-full">
        <AppButton
          variant="ghost"
          size="sm"
          :disabled="loading"
          @click="cancelClose"
        >
          Abbrechen
        </AppButton>
        <AppButton
          variant="secondary"
          size="sm"
          :disabled="loading"
          @click="closeAndKeepRunning"
        >
          Weiterlaufen lassen
        </AppButton>
        <AppButton
          variant="danger"
          size="sm"
          :loading="loading"
          @click="stopAndClose"
        >
          Stoppen & Schließen
        </AppButton>
      </div>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { Power, Timer } from 'lucide-vue-next';
import AppDialog from '../../../shared/ui/AppDialog.vue';
import AppButton from '../../../shared/ui/AppButton.vue';
import { stopActiveTimeEntry } from '../api';
import { forceExit } from '../../../core/api';

const show = ref(false);
const activeActivityName = ref('');
const loading = ref(false);

const open = (activityName: string) => {
  activeActivityName.value = activityName;
  show.value = true;
};

const cancelClose = () => {
  show.value = false;
};

const closeAndKeepRunning = async () => {
  show.value = false;
  await forceExit()();
};

const stopAndClose = async () => {
  loading.value = true;
  await stopActiveTimeEntry()();
  loading.value = false;
  show.value = false;
  await forceExit()();
};

defineExpose({
  open,
});
</script>
