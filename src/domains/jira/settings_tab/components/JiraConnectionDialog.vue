<template>
  <BaseDialog
    v-model="isOpen"
    :title="isEdit ? 'Jira-Verbindung bearbeiten' : 'Neue Jira-Verbindung'"
    max-width="520px"
  >
    <div
      class="space-y-4"
      @keydown.ctrl.enter.prevent="handleSave"
    >
      <input
        v-model="name"
        type="text"
        placeholder="Verbindungsname, z. B. Firmen-Jira..."
        class="w-full bg-transparent text-lg font-semibold text-text-main placeholder:text-text-muted/50 outline-none"
      >

      <JiraConnectionFormFields
        v-model:auth-type="authType"
        v-model:base-url="baseUrl"
        v-model:email="email"
        v-model:token="token"
        v-model:allow-insecure="allowInsecure"
        :is-edit="isEdit"
      />

      <div class="flex items-center justify-between gap-3 pt-1">
        <AppButton
          variant="secondary"
          size="sm"
          :loading="testing"
          :disabled="!canTest || saving"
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
import type { JiraAuthType, JiraConnectionDto, JiraUserTestDto } from '../../api'
import type { SaveJiraConnectionPayload } from '../composables/useJiraSettings'
import JiraConnectionFormFields from './JiraConnectionFormFields.vue'

const props = defineProps<{
  modelValue: boolean
  connection: JiraConnectionDto | null
  testConnectionFn: (payload: {
    baseUrl: string; authType: JiraAuthType; email: string | null; token: string; allowInsecure: boolean
  }) => Promise<{ ok: true; data: JiraUserTestDto } | { ok: false; error: string }>
  saveConnectionFn: (payload: SaveJiraConnectionPayload) => Promise<{ ok: true } | { ok: false; error: string }>
}>()
const emit = defineEmits<{ (e: 'update:modelValue', value: boolean): void; (e: 'saved'): void }>()

const isOpen = computed({ get: () => props.modelValue, set: (v: boolean) => emit('update:modelValue', v) })
const isEdit = computed(() => Boolean(props.connection))
const name = ref('')
const authType = ref<JiraAuthType>('cloud')
const baseUrl = ref('')
const email = ref('')
const token = ref('')
const allowInsecure = ref(false)
const testing = ref(false)
const saving = ref(false)
const testSuccess = ref<string | null>(null)
const errorMessage = ref<string | null>(null)

const canTest = computed(() => Boolean(baseUrl.value.trim() && token.value.trim() && (authType.value !== 'cloud' || email.value.trim())))
const canSave = computed(() => Boolean(name.value.trim() && baseUrl.value.trim() && (authType.value !== 'cloud' || email.value.trim()) && (isEdit.value || token.value.trim())))

watch(() => [props.modelValue, props.connection] as const, ([open, conn]) => {
  if (!open) return
  name.value = conn?.name ?? ''
  authType.value = conn?.auth_type ?? 'cloud'
  baseUrl.value = conn?.base_url ?? ''
  email.value = conn?.email ?? ''
  token.value = ''
  allowInsecure.value = conn?.allow_insecure ?? false
  testSuccess.value = null
  errorMessage.value = null
}, { immediate: true })

const handleTest = async () => {
  testing.value = true
  testSuccess.value = null
  errorMessage.value = null
  const res = await props.testConnectionFn({
    baseUrl: baseUrl.value.trim(),
    authType: authType.value,
    email: authType.value === 'cloud' ? email.value.trim() : null,
    token: token.value.trim(),
    allowInsecure: allowInsecure.value,
  })
  testing.value = false
  if (res.ok) testSuccess.value = `Verbunden als ${res.data.display_name || res.data.account_id}`
  else errorMessage.value = res.error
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
    authType: authType.value,
    email: authType.value === 'cloud' ? email.value.trim() : null,
    token: isEdit.value ? trimmedToken || null : trimmedToken,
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
