<template>
  <SettingsSectionCard
    title="Sichtbare Spalten"
    description="Klicke Spalten an, um sie im Reporting ein- oder auszublenden."
    :icon="Columns3"
  >
    <div class="space-y-4">
      <div class="space-y-2">
        <span class="block text-[11px] font-semibold uppercase tracking-wider text-text-muted">
          Standard-Spalten
        </span>
        <div class="flex flex-wrap gap-2">
          <button
            v-for="col in standardColumns"
            :key="col.value"
            type="button"
            :aria-pressed="!hiddenColumns.includes(col.value)"
            :class="[
              'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer',
              !hiddenColumns.includes(col.value)
                ? 'border-primary/40 bg-primary/10 text-primary'
                : 'border-border bg-surface text-text-muted hover:text-text-main hover:bg-surface-hover',
            ]"
            @click="emit('toggleStandard', col.value, hiddenColumns.includes(col.value))"
          >
            <Check
              v-if="!hiddenColumns.includes(col.value)"
              class="w-3.5 h-3.5"
            />
            <span>{{ col.title }}</span>
          </button>
        </div>
      </div>

      <div class="pt-3 border-t border-border/60 space-y-2">
        <span class="block text-[11px] font-semibold uppercase tracking-wider text-text-muted">
          Tätigkeits-Zusatzfelder
        </span>
        <p
          v-if="availableCustomFields.length === 0"
          class="text-xs text-text-muted italic"
        >
          Keine Zusatzfelder in Tätigkeiten definiert.
        </p>
        <div
          v-else
          class="flex flex-wrap gap-2"
        >
          <button
            v-for="cf in availableCustomFields"
            :key="cf"
            type="button"
            :aria-pressed="visibleCustomFields.includes(cf)"
            :class="[
              'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition cursor-pointer',
              visibleCustomFields.includes(cf)
                ? 'border-primary/40 bg-primary/10 text-primary'
                : 'border-border bg-surface text-text-muted hover:text-text-main hover:bg-surface-hover',
            ]"
            @click="emit('toggleCustom', cf, !visibleCustomFields.includes(cf))"
          >
            <Check
              v-if="visibleCustomFields.includes(cf)"
              class="w-3.5 h-3.5"
            />
            <span>{{ cf }}</span>
          </button>
        </div>
      </div>
    </div>
  </SettingsSectionCard>
</template>

<script setup lang="ts">
import { Check, Columns3 } from 'lucide-vue-next'
import SettingsSectionCard from '../../../components/SettingsSectionCard.vue'

defineProps<{
  standardColumns: Array<{ title: string; value: string }>
  hiddenColumns: string[]
  availableCustomFields: string[]
  visibleCustomFields: string[]
}>()

const emit = defineEmits<{
  toggleStandard: [colValue: string, checked: boolean]
  toggleCustom: [field: string, checked: boolean]
}>()
</script>
