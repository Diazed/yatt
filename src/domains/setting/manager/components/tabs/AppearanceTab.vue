<template>
  <div class="space-y-5">
    <SettingsTabHeader
      title="Darstellung"
      description="Wähle dein bevorzugtes Farbschema und passe die System-Akzentfarbe für die Oberfläche an."
      :icon="Palette"
    />

    <SettingsSectionCard
      title="Farbschema"
      description="Die Vorschau zeigt Hintergrund, Karten und Akzentfarbe des jeweiligen Themes."
      :icon="SwatchBook"
    >
      <div
        class="grid grid-cols-1 sm:grid-cols-2 gap-3"
        role="radiogroup"
        aria-label="Theme auswählen"
      >
        <button
          v-for="theme in APP_THEMES"
          :key="theme.id"
          type="button"
          role="radio"
          :aria-checked="activeThemeId === theme.id"
          :class="[
            'group flex items-center gap-3 p-3 rounded-xl border text-left transition cursor-pointer',
            activeThemeId === theme.id
              ? 'border-primary bg-primary/8 ring-1 ring-primary/30'
              : 'border-border bg-surface hover:border-primary/40 hover:bg-surface-hover/60',
          ]"
          @click="selectTheme(theme.id)"
        >
          <!-- Mini theme preview swatch -->
          <div
            class="w-12 h-9 rounded-lg p-1.5 flex flex-col justify-between shrink-0 border"
            :style="{
              backgroundColor: theme.preview.bg,
              borderColor: theme.preview.border,
            }"
          >
            <div class="flex items-center gap-1">
              <span
                class="w-2.5 h-2.5 rounded-full shrink-0"
                :style="{ backgroundColor: theme.preview.primary }"
              />
              <span
                class="h-1.5 flex-1 rounded-full opacity-80"
                :style="{ backgroundColor: theme.preview.text }"
              />
            </div>
            <div
              class="h-3 rounded-sm border flex items-center px-1 gap-1"
              :style="{
                backgroundColor: theme.preview.surface,
                borderColor: theme.preview.border,
              }"
            >
              <span
                class="h-1 w-4 rounded-full opacity-50"
                :style="{ backgroundColor: theme.preview.text }"
              />
              <span
                class="h-1 w-2.5 rounded-full ml-auto"
                :style="{ backgroundColor: theme.preview.primary }"
              />
            </div>
          </div>

          <div class="min-w-0 flex-1">
            <div class="flex items-center justify-between gap-2">
              <span class="text-xs font-semibold text-text-main truncate">
                {{ theme.label }}
              </span>
              <span
                v-if="activeThemeId === theme.id"
                class="w-4 h-4 rounded-full bg-primary text-white flex items-center justify-center shrink-0"
              >
                <Check class="w-2.5 h-2.5" />
              </span>
            </div>
            <p class="text-[11px] text-text-muted leading-snug mt-0.5 line-clamp-2">
              {{ theme.description }}
            </p>
          </div>
        </button>
      </div>
    </SettingsSectionCard>

    <SettingsSectionCard
      title="System-Integration"
      description="Übernimmt Akzentfarben direkt aus deinem Betriebssystem."
      :icon="Sparkles"
      no-padding
    >
      <SettingsToggleRow
        v-model="useWindowsAccent"
        label="Windows-Akzentfarbe verwenden"
        description="Überschreibt die Primärfarbe des ausgewählten Themes automatisch mit deiner System-Akzentfarbe."
        info="Gilt für Schaltflächen, aktive Markierungen und Fokus-Elemente."
      />
    </SettingsSectionCard>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { Check, Palette, Sparkles, SwatchBook } from 'lucide-vue-next'
import { useSettings } from '../../../composables/useSettings'
import {
  APP_THEMES,
  resolveThemeMode,
  useAppTheme,
  type ThemeId,
} from '../../../composables/useAppTheme'
import SettingsTabHeader from '../../../components/SettingsTabHeader.vue'
import SettingsSectionCard from '../../../components/SettingsSectionCard.vue'
import SettingsToggleRow from '../../../components/SettingsToggleRow.vue'

const { settings } = useSettings()
const { applyTheme } = useAppTheme()

const activeThemeId = computed<ThemeId>(() => resolveThemeMode(settings.value.theme_mode))

const useWindowsAccent = computed<boolean>({
  get: () => settings.value.use_windows_accent === 'true',
  set: (val: boolean) => {
    settings.value.use_windows_accent = val ? 'true' : 'false'
  },
})

const selectTheme = (themeId: ThemeId) => {
  settings.value.theme_mode = themeId
}

watch(
  [() => settings.value.theme_mode, () => settings.value.use_windows_accent],
  ([mode, accent]) => {
    void applyTheme(mode || 'dark', accent === 'true')
  }
)
</script>
