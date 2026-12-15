<template>
  <div class="flex flex-col gap-1.5 w-full">
    <label
      v-if="label && !compact"
      class="text-xs font-medium text-text-muted select-none"
    >
      {{ label }}
    </label>

    <PopoverRoot v-model:open="popoverOpen">
      <div class="flex items-center gap-1.5 min-w-0">
        <PopoverTrigger as-child>
          <button
            v-if="selectedMeeting"
            type="button"
            class="flex-1 min-w-0 inline-flex items-center gap-2 h-8 px-2.5 rounded-lg text-xs font-medium bg-surface-variant/70 border border-border/80 text-text-main hover:border-primary/50 transition cursor-pointer"
          >
            <CalendarClock class="w-3.5 h-3.5 text-primary shrink-0" />
            <span class="truncate">{{ selectedMeeting.name }}</span>
          </button>
          <button
            v-else
            type="button"
            class="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-text-muted hover:text-text-main bg-surface border border-dashed border-border hover:border-primary/50 hover:bg-surface-hover/50 transition cursor-pointer"
          >
            <Plus class="w-3.5 h-3.5" />
            <span>Meeting verknüpfen</span>
          </button>
        </PopoverTrigger>

        <button
          v-if="selectedMeeting"
          type="button"
          class="h-8 w-8 shrink-0 inline-flex items-center justify-center rounded-lg text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
          aria-label="Meeting-Verknüpfung entfernen"
          @click="selectMeeting(null)"
        >
          <X class="w-3.5 h-3.5" />
        </button>
      </div>

      <PopoverPortal>
        <PopoverContent
          align="start"
          :side-offset="6"
          class="z-[60] w-64 rounded-xl border border-border bg-surface p-2 text-text-main shadow-2xl outline-none space-y-1.5"
        >
          <div class="relative">
            <Search class="w-3.5 h-3.5 text-text-muted absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              v-model="search"
              type="text"
              placeholder="Meeting suchen..."
              class="h-7 w-full pl-7 pr-2 rounded-lg bg-surface-variant/60 border border-border/80 text-xs text-text-main placeholder:text-text-muted outline-none focus:border-primary transition"
            >
          </div>

          <div class="max-h-52 overflow-y-auto space-y-0.5">
            <button
              v-if="modelValue"
              type="button"
              class="w-full px-2 py-1.5 rounded-lg text-left text-xs text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
              @click="selectMeeting(null)"
            >
              Keine Verknüpfung
            </button>

            <button
              v-for="meeting in filteredMeetings"
              :key="meeting.id"
              type="button"
              class="w-full px-2 py-1.5 rounded-lg text-left text-xs flex items-center justify-between gap-2 hover:bg-surface-hover transition cursor-pointer"
              @click="selectMeeting(meeting.id === modelValue ? null : meeting)"
            >
              <span class="flex items-center gap-2 min-w-0">
                <span class="truncate font-medium">{{ meeting.name }}</span>
                <span class="px-1.5 py-0.5 rounded bg-surface-variant/80 text-[10px] text-text-muted shrink-0">
                  {{ formatMeta(meeting) }}
                </span>
              </span>
              <Check
                v-if="meeting.id === modelValue"
                class="w-3.5 h-3.5 text-primary shrink-0"
              />
            </button>

            <p
              v-if="filteredMeetings.length === 0"
              class="px-2 py-3 text-center text-xs text-text-muted"
            >
              Keine Meetings gefunden
            </p>
          </div>
        </PopoverContent>
      </PopoverPortal>
    </PopoverRoot>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { CalendarClock, Check, Plus, Search, X } from 'lucide-vue-next'
import { useMeetingStore } from '../../store'
import type { Meeting } from '../../api'

const props = defineProps<{
  modelValue: string | null
  label?: string
  compact?: boolean
}>()

const emit = defineEmits<{
  'update:modelValue': [value: string | null]
  select: [meeting: Meeting | null]
}>()

const { meetings, loadMeetings } = useMeetingStore()
const search = ref('')
const popoverOpen = ref(false)

const selectedMeeting = computed(
  () => meetings.value.find((m) => m.id === props.modelValue) ?? null
)

const filteredMeetings = computed(() => {
  const q = search.value.trim().toLowerCase()
  if (!q) return meetings.value
  return meetings.value.filter((m) => m.name.toLowerCase().includes(q))
})

const formatMeta = (meeting: Meeting) =>
  meeting.estimated_duration
    ? `${meeting.start_time} · ${meeting.estimated_duration}m`
    : meeting.start_time

const selectMeeting = (meeting: Meeting | null) => {
  emit('update:modelValue', meeting?.id ?? null)
  emit('select', meeting)
  popoverOpen.value = false
}

watch(popoverOpen, (open) => {
  if (open) search.value = ''
})

onMounted(() => {
  if (meetings.value.length === 0) void loadMeetings()
})
</script>
