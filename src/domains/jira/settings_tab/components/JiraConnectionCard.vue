<template>
  <div class="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border border-border bg-surface hover:border-primary/30 transition">
    <div class="min-w-0 space-y-0.5">
      <div class="flex items-center gap-2 flex-wrap">
        <span class="text-xs font-semibold text-text-main truncate">
          {{ connection.name }}
        </span>
        <span class="text-[11px] px-2 py-0.5 rounded-full bg-blue-500/15 text-blue-600 dark:text-blue-400 font-medium">
          {{ connection.auth_type === 'cloud' ? 'Cloud' : 'Server / DC' }}
        </span>
        <span
          v-if="connection.display_name || connection.email"
          class="text-[11px] px-2 py-0.5 rounded-full bg-surface-variant text-text-muted"
        >
          {{ connection.display_name || connection.email }}
        </span>
        <span
          v-if="connection.has_token"
          class="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-success/15 text-success"
        >
          <ShieldCheck class="w-3 h-3" />
          Token gespeichert
        </span>
        <span
          v-else
          class="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-danger/15 text-danger"
        >
          <AlertCircle class="w-3 h-3" />
          Kein Token
        </span>
        <span
          v-if="connection.allow_insecure"
          class="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400"
        >
          <ShieldAlert class="w-3 h-3" />
          Unsicher
        </span>
      </div>
      <div class="text-[11px] text-text-muted truncate">
        {{ connection.base_url }}
      </div>
    </div>

    <div class="flex items-center gap-1 shrink-0">
      <AppTooltip text="Bearbeiten">
        <AppButton
          variant="ghost"
          size="icon"
          @click="emit('edit')"
        >
          <Pencil class="w-3.5 h-3.5" />
        </AppButton>
      </AppTooltip>
      <AppTooltip text="Löschen">
        <AppButton
          variant="ghost"
          size="icon"
          class="hover:text-danger"
          @click="emit('delete')"
        >
          <Trash2 class="w-3.5 h-3.5" />
        </AppButton>
      </AppTooltip>
    </div>
  </div>
</template>

<script setup lang="ts">
import { AlertCircle, Pencil, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-vue-next'
import AppButton from '../../../../shared/ui/AppButton.vue'
import AppTooltip from '../../../../shared/ui/AppTooltip.vue'
import type { JiraConnectionDto } from '../../api'

defineProps<{
  connection: JiraConnectionDto
}>()

const emit = defineEmits<{
  (e: 'edit'): void
  (e: 'delete'): void
}>()
</script>
