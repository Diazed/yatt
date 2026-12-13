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
          v-if="!loading && comments.length > 0"
          class="px-1.5 py-0.2 rounded-full text-[10px] font-semibold bg-surface-variant border border-border text-text-muted"
        >
          {{ comments.length }}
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
            @click="loadComments"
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
        :supports-internal="!isJira"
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
        v-else-if="loading && comments.length === 0"
        class="py-4 text-center text-xs text-text-muted"
      >
        Kommentare werden geladen...
      </div>

      <div
        v-else-if="displayedComments.length === 0"
        class="py-2 text-xs text-text-muted/80"
      >
        Noch keine Kommentare vorhanden.
      </div>

      <div
        v-else
        class="space-y-2.5"
      >
        <article
          v-for="item in displayedComments"
          :key="item.id"
          class="p-3 rounded-lg border space-y-1.5"
          :class="item.internal ? 'bg-warning/5 border-warning/30' : 'bg-surface-variant/30 border-border/70'"
        >
          <div class="flex items-center justify-between gap-2 text-[11px]">
            <div class="flex items-center gap-2 min-w-0">
              <span class="font-semibold text-text-main truncate">{{ item.author_name }}</span>
              <span
                v-if="item.internal"
                class="inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[10px] font-medium bg-warning/15 text-warning border border-warning/30 shrink-0"
              >
                <Lock class="w-2.5 h-2.5" />
                Intern
              </span>
            </div>
            <span class="text-text-muted shrink-0">{{ formatCommentDate(item.created_at) }}</span>
          </div>
          <!-- eslint-disable vue/no-v-html -->
          <div
            class="text-xs text-text-main/90 break-words leading-relaxed"
            v-html="renderMarkdown(item.body)"
          />
          <!-- eslint-enable vue/no-v-html -->
        </article>
      </div>

      <TodoCommentComposer
        v-if="!newestFirst"
        v-model:comment-text="commentText"
        v-model:is-internal="isInternal"
        :provider-name="providerName"
        :allow-comments="bidiConfig.allowComments"
        :supports-internal="!isJira"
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
import { renderMarkdown } from '../../../../shared/ui/markdownRenderer'
import { useBidirectionalSyncSettings } from '../../../setting/composables/useBidirectionalSyncSettings'
import { addExternalComment, getExternalComments, type ExternalCommentDto, type TodoDto } from '../../api'
import { isJiraTodo } from '../../board/composables/externalTodoHelpers'
import TodoCommentComposer from './TodoCommentComposer.vue'

const SORT_STORAGE_KEY = 'yatt_comments_newest_first'

const props = defineProps<{ todo: TodoDto }>()

const isJira = computed(() => isJiraTodo(props.todo))
const { config: bidiConfig } = useBidirectionalSyncSettings(() => (isJira.value ? 'jira' : 'gitlab'))
const expanded = ref(true)
const newestFirst = ref(localStorage.getItem(SORT_STORAGE_KEY) === 'true')
const comments = ref<ExternalCommentDto[]>([])
const loading = ref(false)
const loadError = ref<string | null>(null)
const commentText = ref('')
const isInternal = ref(false)
const sending = ref(false)
const sendFeedback = ref<{ ok: boolean; text: string } | null>(null)

const providerName = computed(() => (isJira.value ? 'Jira' : 'GitLab'))
const displayedComments = computed(() => (newestFirst.value ? [...comments.value].reverse() : comments.value))

const toggleSortOrder = () => {
  newestFirst.value = !newestFirst.value
  localStorage.setItem(SORT_STORAGE_KEY, String(newestFirst.value))
}

const loadComments = async () => {
  loading.value = true
  loadError.value = null
  const res = await getExternalComments(props.todo.id)()
  loading.value = false
  if (E.isRight(res)) comments.value = res.right
  else loadError.value = res.left.code
}

watch(
  () => props.todo.id,
  () => {
    comments.value = []
    commentText.value = ''
    isInternal.value = false
    sendFeedback.value = null
    void loadComments()
  },
  { immediate: true }
)

const sendComment = async () => {
  const trimmed = commentText.value.trim()
  if (!trimmed || sending.value) return
  sending.value = true
  sendFeedback.value = null
  const res = await addExternalComment(props.todo.id, trimmed, !isJira.value && isInternal.value)()
  sending.value = false
  if (E.isRight(res)) {
    commentText.value = ''
    isInternal.value = false
    sendFeedback.value = { ok: true, text: 'Kommentar gesendet.' }
    await loadComments()
  } else {
    sendFeedback.value = { ok: false, text: res.left.code }
  }
}

const formatCommentDate = (iso: string): string => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleString('de-DE', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' })
}
</script>
