<template>
  <div class="pt-3 border-t border-border/60 space-y-3">
    <AppSelect
      :model-value="authType"
      label="Jira-Typ"
      size="sm"
      class="w-full"
      :options="[
        { value: 'cloud', label: 'Jira Cloud', description: 'E-Mail + API-Token' },
        { value: 'server_pat', label: 'Jira Server / Data Center', description: 'Personal Access Token' },
      ]"
      @update:model-value="authType = $event as JiraAuthType"
    />
    <AppInput
      v-model="baseUrl"
      label="Base-URL"
      :placeholder="authType === 'cloud' ? 'https://dein-team.atlassian.net' : 'https://jira.firma.de'"
      required
    />
    <AppInput
      v-if="authType === 'cloud'"
      v-model="email"
      label="Atlassian E-Mail"
      placeholder="name@firma.de"
      required
    />
    <div class="space-y-1">
      <AppInput
        v-model="token"
        :label="authType === 'cloud' ? 'API-Token' : 'Personal Access Token'"
        type="password"
        :required="!isEdit"
        :placeholder="isEdit ? 'Leer lassen, um gespeicherten Token zu behalten' : 'Token eingeben...'"
      />
      <p class="text-[11px] text-text-muted">
        Wird sicher im Windows-Tresor gespeichert.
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
</template>

<script setup lang="ts">
import AppInput from '../../../../shared/ui/AppInput.vue'
import AppSelect from '../../../../shared/ui/AppSelect.vue'
import SettingsToggleRow from '../../../setting/components/SettingsToggleRow.vue'
import type { JiraAuthType } from '../../api'

const authType = defineModel<JiraAuthType>('authType', { required: true })
const baseUrl = defineModel<string>('baseUrl', { required: true })
const email = defineModel<string>('email', { required: true })
const token = defineModel<string>('token', { required: true })
const allowInsecure = defineModel<boolean>('allowInsecure', { required: true })

defineProps<{
  isEdit: boolean
}>()
</script>
