<template>
  <div class="relative flex items-stretch gap-2.5 group">
    <!-- Left timestamp column -->
    <div :class="[showSeconds ? 'w-20' : 'w-14', 'shrink-0 flex items-center justify-end pb-3 group-last:pb-0']">
      <TimeDisplay :entry="entry" />
    </div>

    <!-- Timeline dot and continuous vertical rail -->
    <div class="relative flex flex-col items-center w-4 shrink-0">
      <div class="w-0.5 flex-1 bg-border/70 group-first:bg-transparent" />
      <div
        :class="['w-3 h-3 rounded-full border-2 border-surface shrink-0 z-10 transition-transform group-hover:scale-125', !entry.end_time ? 'ring-4 ring-primary/25' : 'shadow-xs']"
        :style="{ backgroundColor: entry.activity_color || 'var(--color-primary)' }"
      />
      <div class="w-0.5 flex-1 bg-border/70 group-last:bg-transparent" />
    </div>

    <!-- Entry Card -->
    <div class="flex-1 pb-3 group-last:pb-0 min-w-0">
      <AppContextMenu :items="actionsMenuRef?.menuItems ?? []">
        <div
          :class="['card px-3.5 py-2.5 cursor-pointer transition-all duration-150 flex items-center justify-between gap-3', !entry.end_time ? 'border-primary ring-1 ring-primary/30 shadow-md' : 'hover:border-border hover:bg-surface-hover']"
          @click="editDialog = true"
        >
          <!-- Top breadcrumb + primary title (Todo / Meeting / Activity) & inline Tags, then optional Meeting pill -->
          <div class="flex flex-col gap-1 min-w-0 flex-1">
            <div class="flex flex-col min-w-0">
              <span
                v-if="topBreadcrumb"
                class="text-[11px] text-text-muted font-medium leading-tight truncate"
              >{{ topBreadcrumb }}</span>
              <div class="flex items-center gap-1.5 min-w-0">
                <AppTooltip
                  v-if="entry.todo_title"
                  text="Todo öffnen"
                >
                  <button
                    type="button"
                    class="text-left text-sm font-semibold text-text-main hover:text-primary leading-snug truncate transition cursor-pointer min-w-0"
                    @click.stop="openTodo"
                  >
                    <span
                      v-if="entry.todo_gitlab_iid != null"
                      class="font-mono text-xs font-normal text-text-muted mr-1"
                    >#{{ entry.todo_gitlab_iid }}</span>
                    <span>{{ entry.todo_title }}</span>
                  </button>
                </AppTooltip>
                <template v-else-if="entry.meeting_name">
                  <CalendarClock class="w-3.5 h-3.5 text-primary shrink-0" />
                  <span class="text-sm font-semibold text-text-main leading-snug truncate">{{ entry.meeting_name }}</span>
                </template>
                <template v-else>
                  <DynamicLucideIcon
                    v-if="entry.activity_icon"
                    :name="entry.activity_icon"
                    icon-class="w-3.5 h-3.5 shrink-0"
                    :style="entry.activity_color ? { color: entry.activity_color } : undefined"
                  />
                  <span class="text-sm font-semibold text-text-main leading-snug truncate">{{ entry.activity_name }}</span>
                </template>
                <AppTooltip
                  v-if="entry.note"
                  :text="entry.note"
                >
                  <span class="text-text-muted hover:text-text-main transition shrink-0">
                    <FileText class="w-3.5 h-3.5" />
                  </span>
                </AppTooltip>
                <div
                  v-if="entry.tags && entry.tags.length > 0"
                  class="flex items-center gap-1 shrink-0"
                >
                  <span
                    v-for="tag in entry.tags.slice(0, 3)"
                    :key="tag.id"
                    class="px-1.5 py-0.5 rounded-md text-[11px] font-medium border whitespace-nowrap leading-none"
                    :style="tagStyle(tag.color)"
                  >{{ tag.name }}</span>
                  <AppTooltip
                    v-if="entry.tags.length > 3"
                    :text="entry.tags.slice(3).map((t) => t.name).join(', ')"
                  >
                    <span class="px-1.5 py-0.5 rounded-md text-[11px] font-medium border border-border bg-surface-variant text-text-muted whitespace-nowrap leading-none">
                      +{{ entry.tags.length - 3 }}
                    </span>
                  </AppTooltip>
                </div>
              </div>
            </div>

            <div
              v-if="entry.todo_title && entry.meeting_name"
              class="flex items-center gap-1.5 flex-wrap min-w-0"
            >
              <span
                class="inline-flex items-center gap-1 px-1.5 py-0.25 rounded-md text-[11px] font-medium bg-primary/10 text-primary border border-primary/25 max-w-[220px]"
              >
                <CalendarClock class="w-3 h-3 shrink-0" />
                <span class="truncate">{{ entry.meeting_name }}</span>
              </span>
            </div>
          </div>

          <!-- Right stats & actions -->
          <div
            class="flex items-center gap-2 shrink-0"
            @click.stop
          >
            <AppTooltip
              v-if="pauseBreakdown.unpaidSeconds > 0"
              text="Wird von der Netto-Arbeitszeit abgezogen · Zum Ändern Eintrag anklicken"
            >
              <span
                class="hidden sm:inline-flex items-center gap-1 text-warning bg-warning/10 border border-warning/25 px-2 py-0.5 rounded-md text-[11px] font-mono font-medium tabular-nums cursor-pointer"
                @click="editDialog = true"
              >
                <Pause class="w-3 h-3 shrink-0" />
                −{{ formatDurationDisplay(pauseBreakdown.unpaidSeconds, showSeconds) }}
              </span>
            </AppTooltip>

            <AppTooltip
              v-if="pauseBreakdown.paidSeconds > 0"
              text="Zählt als Arbeitszeit · Zum Ändern Eintrag anklicken"
            >
              <span
                class="hidden sm:inline-flex items-center gap-1 text-success bg-success/10 border border-success/25 px-2 py-0.5 rounded-md text-[11px] font-mono font-medium tabular-nums cursor-pointer"
                @click="editDialog = true"
              >
                <Coffee class="w-3 h-3 shrink-0" />
                {{ formatDurationDisplay(pauseBreakdown.paidSeconds, showSeconds) }}
              </span>
            </AppTooltip>

            <span :class="['px-2.5 py-1 rounded-md text-xs font-mono font-semibold flex items-center gap-1.5', !entry.end_time ? 'bg-primary/10 text-primary border border-primary/20' : 'bg-surface-variant text-text-main border border-border']">
              <span
                v-if="!entry.end_time"
                class="w-1.5 h-1.5 rounded-full bg-primary animate-ping"
              />
              {{ formattedWorkedDuration }}
            </span>

            <TimeEntryActionsMenu
              ref="actionsMenuRef"
              :entry="entry"
              :all-entries="allEntries"
              @edit="editDialog = true"
              @insert-after="emit('insert-after', entry)"
              @updated="emit('updated')"
            />
          </div>
        </div>
      </AppContextMenu>
    </div>

    <time-entry-edit-dialog
      v-model="editDialog"
      :entry="entry"
      :all-entries="allEntries"
      @updated="emit('updated')"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted } from 'vue';
import type { TimelineEntryDto } from '../../api';
import { useSettings } from '../../../setting/composables/useSettings';
import { computeNetWorkedSeconds, computePauseSeconds, formatDurationDisplay, parseUtcMs } from '../../composables/timeDurationHelpers';
import TimeDisplay from './TimeDisplay.vue';
import TimeEntryEditDialog from './TimeEntryEditDialog.vue';
import TimeEntryActionsMenu from './TimeEntryActionsMenu.vue';
import AppContextMenu from '../../../../shared/ui/AppContextMenu.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import DynamicLucideIcon from '../../../../shared/ui/DynamicLucideIcon.vue';
import { CalendarClock, Coffee, FileText, Pause } from 'lucide-vue-next';

const props = defineProps<{ entry: TimelineEntryDto; allEntries?: TimelineEntryDto[] }>();
const emit = defineEmits(['updated', 'insert-after']);

const { settings } = useSettings();
const showSeconds = computed(() => settings.value.show_seconds === 'true');
const editDialog = ref(false);
const actionsMenuRef = ref<InstanceType<typeof TimeEntryActionsMenu> | null>(null);
const nowMs = ref(Date.now());
let timer: ReturnType<typeof setInterval> | null = null;

const hasPrimaryItem = computed(() => Boolean(props.entry.todo_title || props.entry.meeting_name));
const topBreadcrumb = computed(() =>
  hasPrimaryItem.value
    ? [props.entry.project_name, props.entry.activity_name].filter(Boolean).join(' / ')
    : props.entry.project_name || ''
);

const openTodo = () => {
  if (!props.entry.todo_id) return;
  window.dispatchEvent(new CustomEvent('open-todo-by-id', { detail: props.entry.todo_id }));
};

const tagStyle = (color: string | null) => ({
  backgroundColor: color ? `${color}15` : 'var(--color-surface-variant)',
  borderColor: color ? `${color}40` : 'var(--color-border)',
  color: color || 'var(--color-text-main)',
});

const pauseBreakdown = computed(() =>
  computePauseSeconds(props.entry.pauses, nowMs.value, props.entry.end_time ? parseUtcMs(props.entry.end_time) : undefined)
);
const formattedWorkedDuration = computed(() =>
  formatDurationDisplay(computeNetWorkedSeconds(props.entry, nowMs.value), showSeconds.value)
);

onMounted(() => { timer = setInterval(() => { nowMs.value = Date.now(); }, 1000); });
onUnmounted(() => { if (timer) clearInterval(timer); });
</script>
