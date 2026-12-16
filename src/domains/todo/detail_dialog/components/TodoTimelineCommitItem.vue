<template>
  <div
    data-testid="timeline-commit-item"
    class="px-3 py-2 rounded-lg border border-border/70 bg-surface-variant/20 flex items-center justify-between gap-2.5"
  >
    <div class="flex items-center gap-2.5 min-w-0 flex-1">
      <span
        class="inline-flex items-center justify-center w-6 h-6 rounded-md bg-surface-variant border border-border/70 text-text-muted shrink-0"
        aria-hidden="true"
      >
        <GitCommitHorizontal class="w-3.5 h-3.5" />
      </span>

      <div class="min-w-0 flex-1 space-y-0.5">
        <div class="flex items-center gap-1.5 min-w-0">
          <AppTooltip :text="copied ? 'SHA kopiert!' : `SHA ${commit.id} kopieren`">
            <button
              type="button"
              data-testid="copy-commit-sha"
              class="inline-flex items-center gap-1 px-1.5 py-0.25 rounded font-mono text-[11px] font-semibold bg-surface-variant border border-border text-text-main hover:border-primary/50 transition cursor-pointer shrink-0"
              @click="copySha"
            >
              <span>{{ commit.short_id }}</span>
              <Check
                v-if="copied"
                class="w-2.5 h-2.5 text-success"
              />
              <Copy
                v-else
                class="w-2.5 h-2.5 opacity-60"
              />
            </button>
          </AppTooltip>
          <span
            v-if="commit.mr_iid !== null"
            class="inline-flex items-center gap-0.5 px-1.5 py-0.25 rounded font-mono text-[10px] font-semibold bg-purple-500/15 text-purple-600 dark:text-purple-400 shrink-0"
          >
            <GitMerge class="w-2.5 h-2.5" />
            !{{ commit.mr_iid }}
          </span>
          <span
            class="text-xs font-medium text-text-main truncate"
            :title="commit.title"
          >
            {{ commit.title }}
          </span>
        </div>
        <div class="flex items-center gap-2 text-[11px] text-text-muted">
          <span class="truncate">{{ commit.author_name }}</span>
          <span>·</span>
          <span class="shrink-0">{{ formatExternalDate(commit.committed_date) }}</span>
        </div>
      </div>
    </div>

    <AppTooltip
      v-if="commit.web_url"
      text="Commit in GitLab öffnen"
    >
      <AppButton
        variant="ghost"
        size="icon"
        aria-label="Commit in GitLab öffnen"
        @click="openCommitUrl(commit.web_url)"
      >
        <ExternalLink class="w-3.5 h-3.5" />
      </AppButton>
    </AppTooltip>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { openUrl } from '@tauri-apps/plugin-opener'
import { Check, Copy, ExternalLink, GitCommitHorizontal, GitMerge } from 'lucide-vue-next'
import AppButton from '../../../../shared/ui/AppButton.vue'
import AppTooltip from '../../../../shared/ui/AppTooltip.vue'
import type { ExternalCommitDto } from '../../api'
import { formatExternalDate } from '../../board/composables/externalTodoHelpers'

const props = defineProps<{ commit: ExternalCommitDto }>()

const copied = ref(false)
let copyResetTimer: ReturnType<typeof setTimeout> | null = null

const clearResetTimer = () => {
  if (!copyResetTimer) return
  clearTimeout(copyResetTimer)
  copyResetTimer = null
}

watch(
  () => props.commit.id,
  () => {
    copied.value = false
    clearResetTimer()
  }
)

onBeforeUnmount(clearResetTimer)

const copySha = async () => {
  try {
    await navigator.clipboard?.writeText(props.commit.id)
    copied.value = true
    clearResetTimer()
    copyResetTimer = setTimeout(() => {
      copied.value = false
    }, 1500)
  } catch {
    // Ignore clipboard write errors
  }
}

const openCommitUrl = (url: string) => {
  void openUrl(url)
}
</script>
