<template>
  <CollapsibleRoot
    v-model:open="expanded"
    class="pt-4 border-t border-border/70 space-y-3"
  >
    <div class="flex items-center justify-between gap-2">
      <CollapsibleTrigger
        type="button"
        class="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-text-muted hover:text-text-main transition cursor-pointer"
      >
        <ChevronRight
          class="w-3.5 h-3.5 transition-transform"
          :class="{ 'rotate-90': expanded }"
        />
        <MessageSquare class="w-3.5 h-3.5" />
        <span>{{ providerName }}-Kommentare</span>
        <span
          v-if="!loading && timelineItems.length > 0"
          class="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-surface-variant border border-border text-text-muted"
        >
          {{ timelineItems.length }}
        </span>
      </CollapsibleTrigger>

      <div
        v-if="expanded"
        class="flex items-center gap-1"
      >
        <button
          type="button"
          class="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
          @click="toggleSortOrder"
        >
          <ArrowDownUp class="w-3 h-3" />
          <span>{{ newestFirst ? 'Neueste zuerst' : 'Älteste zuerst' }}</span>
        </button>

        <AppTooltip text="Kommentare neu laden">
          <AppButton
            variant="ghost"
            size="icon"
            :disabled="loading"
            @click="loadTimeline"
          >
            <RefreshCw
              class="w-3.5 h-3.5"
              :class="{ 'animate-spin': loading }"
            />
          </AppButton>
        </AppTooltip>
      </div>
    </div>

    <CollapsibleContent class="space-y-3">
      <TodoCommentComposer
        v-if="newestFirst"
        v-model:comment-text="commentText"
        v-model:is-internal="isInternal"
        :provider-name="providerName"
        :allow-comments="bidiConfig.allowComments"
        :supports-internal="supportsInternal"
        :sending="sending"
        :feedback="sendFeedback"
        @send="sendComment"
      />

      <div
        v-if="loadError"
        class="p-2.5 rounded-lg bg-danger/10 border border-danger/30 text-danger text-xs"
      >
        {{ loadError }}
      </div>

      <div
        v-else-if="loading && timelineItems.length === 0"
        class="py-4 text-center text-xs text-text-muted"
      >
        Kommentare werden geladen...
      </div>

      <div
        v-else-if="timelineItems.length === 0"
        class="py-2 text-xs text-text-muted/80"
      >
        {{ isJira ? 'Noch keine Kommentare vorhanden.' : 'Noch keine Kommentare oder Commits vorhanden.' }}
      </div>

      <div
        v-else
        class="space-y-2.5"
      >
        <template
          v-for="entry in timelineItems"
          :key="entry.key"
        >
          <article
            v-if="entry.kind === 'comment'"
            class="p-3 rounded-lg border space-y-1.5"
            :class="entry.comment.internal ? 'bg-warning/5 border-warning/30' : 'bg-surface-variant/30 border-border/70'"
          >
            <div class="flex items-center justify-between gap-2 text-[11px]">
              <div class="flex items-center gap-2 min-w-0">
                <span class="font-semibold text-text-main truncate">{{ entry.comment.author_name }}</span>
                <span
                  v-if="entry.comment.internal"
                  class="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[10px] font-medium bg-warning/15 text-warning border border-warning/30 shrink-0"
                >
                  <Lock class="w-2.5 h-2.5" />
                  Intern
                </span>
              </div>
              <span class="text-text-muted shrink-0">{{ formatExternalDate(entry.comment.created_at) }}</span>
            </div>
            <MarkdownPreview
              class="text-xs text-text-main/90 leading-relaxed"
              :content="entry.comment.body"
              :resolve-image-url="resolveImageUrl"
            />
          </article>

          <TodoTimelineCommitItem
            v-else
            :commit="entry.commit"
          />
        </template>
      </div>

      <TodoCommentComposer
        v-if="!newestFirst"
        v-model:comment-text="commentText"
        v-model:is-internal="isInternal"
        :provider-name="providerName"
        :allow-comments="bidiConfig.allowComments"
        :supports-internal="supportsInternal"
        :sending="sending"
        :feedback="sendFeedback"
        @send="sendComment"
      />
    </CollapsibleContent>
  </CollapsibleRoot>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import * as E from 'fp-ts/Either'
import { CollapsibleContent, CollapsibleRoot, CollapsibleTrigger } from 'reka-ui'
import { ArrowDownUp, ChevronRight, Lock, MessageSquare, RefreshCw } from 'lucide-vue-next'
import AppButton from '../../../../shared/ui/AppButton.vue'
import AppTooltip from '../../../../shared/ui/AppTooltip.vue'
import MarkdownPreview from '../../../../shared/ui/MarkdownPreview.vue'
import { useBidirectionalSyncSettings } from '../../../setting/composables/useBidirectionalSyncSettings'
import { addExternalComment, type TodoDto } from '../../api'
import { formatExternalDate, isJiraTodo } from '../../board/composables/externalTodoHelpers'
import { useExternalTimeline } from '../composables/useExternalTimeline'
import TodoCommentComposer from './TodoCommentComposer.vue'
import TodoTimelineCommitItem from './TodoTimelineCommitItem.vue'

const props = defineProps<{ todo: TodoDto; resolveImageUrl?: (src: string) => string | null }>()

const isJira = computed(() => isJiraTodo(props.todo))
const supportsInternal = computed(() => !isJira.value && !props.todo.gitlab_confidential)
const { config: bidiConfig } = useBidirectionalSyncSettings(() => (isJira.value ? 'jira' : 'gitlab'))
const { timelineItems, newestFirst, loading, loadError, toggleSortOrder, loadTimeline } =
  useExternalTimeline(() => props.todo)

const expanded = ref(true)
const commentText = ref('')
const isInternal = ref(false)
const sending = ref(false)
const sendFeedback = ref<{ ok: boolean; text: string } | null>(null)

const providerName = computed(() => (isJira.value ? 'Jira' : 'GitLab'))

watch(
  () => props.todo.id,
  () => {
    commentText.value = ''
    isInternal.value = false
    sendFeedback.value = null
  },
  { immediate: true }
)

watch(() => props.todo.gitlab_confidential, () => { isInternal.value = false })

const sendComment = async () => {
  const trimmed = commentText.value.trim()
  if (!trimmed || sending.value) return
  sending.value = true
  sendFeedback.value = null
  const res = await addExternalComment(props.todo.id, trimmed, supportsInternal.value && isInternal.value)()
  sending.value = false
  if (E.isRight(res)) {
    commentText.value = ''
    isInternal.value = false
    sendFeedback.value = { ok: true, text: 'Kommentar gesendet.' }
    await loadTimeline()
  } else {
    sendFeedback.value = { ok: false, text: res.left.code }
  }
}
</script>
