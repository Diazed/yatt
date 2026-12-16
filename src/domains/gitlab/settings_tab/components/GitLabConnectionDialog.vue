<template>
  <BaseDialog
    v-model="isOpen"
    :title="isEdit ? 'GitLab-Verbindung bearbeiten' : 'Neue GitLab-Verbindung'"
    max-width="500px"
  >
    <div
      class="space-y-5"
      @keydown.ctrl.enter.prevent="handleSave"
    >
      <input
        v-model="name"
        type="text"
        placeholder="Verbindungsname, z. B. Firmen-GitLab..."
        class="w-full bg-transparent text-lg font-semibold text-text-main placeholder:text-text-muted/50 outline-none"
      >

      <div class="pt-4 border-t border-border/60 space-y-4">
        <AppInput
          v-model="baseUrl"
          label="Base-URL"
          placeholder="https://gitlab.com"
          required
        />

        <div class="space-y-1">
          <AppInput
            v-model="token"
            label="Personal Access Token"
            type="password"
            :required="!isEdit"
            :placeholder="
              isEdit
                ? 'Leer lassen, um gespeicherten Token zu behalten'
                : 'glpat-xxxxxxxxxxxxxxxxxxxx'
            "
          />
          <p class="text-[11px] text-text-muted">
            Benötigter Scope: <code class="font-mono">read_api</code> zum Lesen oder <code class="font-mono">api</code> für Schließen, Kommentieren &amp; Label-Sync. Der Token wird im Windows-Tresor gespeichert.
          </p>
        </div>

        <div class="rounded-xl border border-border/60 bg-surface-variant/25">
          <SettingsToggleRow
            v-model="allowInsecure"
            compact
            label="Unsichere Verbindungen erlauben"
            description="Für interne/lokale Instanzen mit HTTP oder selbstsignierten Zertifikaten."
          />
        </div>
      </div>

      <!-- Connection Test -->
      <div class="flex items-center justify-between gap-3 pt-1">
        <AppButton
          variant="secondary"
          size="sm"
          :loading="testing"
          :disabled="!baseUrl.trim() || !token.trim() || saving"
          @click="handleTest"
        >
          Verbindung testen
        </AppButton>
        <span
          v-if="isEdit && !token.trim()"
          class="text-[11px] text-text-muted"
        >
          Für den Test Token oben eingeben.
        </span>
      </div>

      <div
        v-if="testSuccess"
        class="flex items-center gap-2 p-2.5 rounded-xl bg-success/10 border border-success/30 text-success text-xs"
      >
        <CheckCircle2 class="w-4 h-4 shrink-0" />
        <span>{{ testSuccess }}</span>
      </div>

      <div
        v-if="errorMessage"
        class="flex items-start gap-2 p-2.5 rounded-xl bg-danger/10 border border-danger/30 text-danger text-xs"
      >
        <AlertCircle class="w-4 h-4 shrink-0 mt-0.5" />
        <span class="break-words">{{ errorMessage }}</span>
      </div>
    </div>

    <template #actions="{ close }">
      <AppButton
        variant="ghost"
        size="sm"
        :disabled="saving"
        @click="close"
      >
        Abbrechen
      </AppButton>
      <AppButton
        variant="primary"
        size="sm"
        :loading="saving"
        :disabled="!canSave"
        @click="handleSave"
      >
        Speichern
      </AppButton>
    </template>
  </BaseDialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { AlertCircle, CheckCircle2 } from 'lucide-vue-next'
import BaseDialog from '../../../../core/components/BaseDialog.vue'
import AppButton from '../../../../shared/ui/AppButton.vue'
import AppInput from '../../../../shared/ui/AppInput.vue'
import SettingsToggleRow from '../../../setting/components/SettingsToggleRow.vue'
import type { GitLabConnectionDto, GitLabUserTestDto } from '../../api'
import type { SaveGitLabConnectionPayload } from '../composables/useGitLabSettings'

const props = defineProps<{
  modelValue: boolean
  connection: GitLabConnectionDto | null
  testConnectionFn: (baseUrl: string, token: string, allowInsecure: boolean) => Promise<
    { ok: true; data: GitLabUserTestDto } | { ok: false; error: string }
  >
  saveConnectionFn: (payload: SaveGitLabConnectionPayload) => Promise<{ ok: true } | { ok: false; error: string }>
}>()

const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void; (e: 'saved'): void }>()

const isOpen = computed({ get: () => props.modelValue, set: (v: boolean) => emit('update:modelValue', v) })
const isEdit = computed(() => Boolean(props.connection))

const name = ref('')
const baseUrl = ref('https://gitlab.com')
const token = ref('')
const allowInsecure = ref(false)
const testing = ref(false)
const saving = ref(false)
const testSuccess = ref<string | null>(null)
const errorMessage = ref<string | null>(null)

const canSave = computed(() =>
  Boolean(name.value.trim() && baseUrl.value.trim() && (isEdit.value || token.value.trim()))
)

watch(
  () => [props.modelValue, props.connection] as const,
  ([open, conn]) => {
    if (!open) return
    name.value = conn?.name ?? ''
    baseUrl.value = conn?.base_url ?? 'https://gitlab.com'
    token.value = ''
    allowInsecure.value = conn?.allow_insecure ?? false
    testSuccess.value = null
    errorMessage.value = null
    testing.value = false
    saving.value = false
  },
  { immediate: true }
)

const handleTest = async () => {
  testing.value = true
  testSuccess.value = null
  errorMessage.value = null

  const res = await props.testConnectionFn(baseUrl.value.trim(), token.value.trim(), allowInsecure.value)
  testing.value = false

  if (res.ok) {
    const displayName = res.data.name ? ` · ${res.data.name}` : ''
    testSuccess.value = `Verbunden als @${res.data.username}${displayName}`
  } else {
    errorMessage.value = res.error
  }
}

const handleSave = async () => {
  if (!canSave.value) return
  saving.value = true
  errorMessage.value = null

  const trimmedToken = token.value.trim()
  const res = await props.saveConnectionFn({
    id: props.connection?.id,
    name: name.value.trim(),
    baseUrl: baseUrl.value.trim(),
    token: isEdit.value ? (trimmedToken || null) : trimmedToken,
    allowInsecure: allowInsecure.value,
  })
  saving.value = false

  if (res.ok) {
    emit('saved')
    isOpen.value = false
  } else {
    errorMessage.value = res.error
  }
}
</script>
