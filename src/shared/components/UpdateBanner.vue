<template>
  <div
    v-if="availableUpdate && !dismissed"
    class="fixed top-14 right-4 z-50 max-w-sm rounded-xl border border-primary/30 bg-surface/95 backdrop-blur-md shadow-2xl p-3.5 flex flex-col gap-2.5"
    role="status"
  >
    <div class="flex items-start justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <div class="w-7 h-7 rounded-lg bg-primary/15 text-primary flex items-center justify-center shrink-0">
          <Download class="w-4 h-4" />
        </div>
        <div class="min-w-0">
          <p class="text-xs font-semibold text-text-main truncate">
            Update v{{ availableUpdate.version }} verfügbar
          </p>
          <p class="text-[11px] text-text-muted">
            Jetzt herunterladen und YATT neu starten.
          </p>
        </div>
      </div>

      <button
        type="button"
        class="p-1 rounded-md text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer shrink-0"
        aria-label="Hinweis schließen"
        :disabled="installing"
        @click="dismissUpdate"
      >
        <X class="w-3.5 h-3.5" />
      </button>
    </div>

    <p
      v-if="updateError"
      class="text-[11px] text-danger"
    >
      {{ updateError }}
    </p>

    <div class="flex items-center justify-end gap-2">
      <AppButton
        variant="ghost"
        size="sm"
        :disabled="installing"
        @click="dismissUpdate"
      >
        Später
      </AppButton>
      <AppButton
        variant="primary"
        size="sm"
        :loading="installing"
        @click="downloadAndInstall"
      >
        Installieren &amp; neu starten
      </AppButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Download, X } from 'lucide-vue-next'
import AppButton from '../ui/AppButton.vue'
import { useAppUpdater } from '../composables/useAppUpdater'

const {
  availableUpdate,
  installing,
  updateError,
  dismissed,
  downloadAndInstall,
  dismissUpdate,
} = useAppUpdater()
</script>
