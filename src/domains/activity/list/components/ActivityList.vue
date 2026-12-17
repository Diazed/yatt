<template>
  <div>
    <!-- Subheader -->
    <div class="h-8 mb-2 border-b border-border flex items-center justify-between gap-2">
      <div class="flex items-center gap-2 min-w-0">
        <component
          :is="isRecent ? History : Layers"
          class="w-3.5 h-3.5 text-primary shrink-0"
        />
        <h2 class="text-xs font-semibold text-text-main truncate">
          {{ isRecent ? 'Zuletzt verwendete Tätigkeiten' : 'Tätigkeiten' }}
        </h2>
        <span class="px-1.5 py-0.25 text-[10px] font-semibold rounded-full bg-surface-variant border border-border text-text-muted shrink-0">
          {{ activities.length }}
        </span>
      </div>
    </div>

    <div
      v-if="activities.length > 0"
      class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5"
    >
      <AppContextMenu
        v-for="activity in activities"
        :key="activity.id"
        :items="getActivityMenuItems(activity)"
      >
        <div
          :class="[
            'relative min-w-0 transition-transform duration-200 hover:-translate-y-0.5',
            isActivityRunning(activity.id) && 'z-10',
          ]"
          :style="{ '--activity-accent': activity.color || 'var(--color-primary)' }"
        >
          <!-- Ambient Aurora Glow behind the running card -->
          <div
            v-if="isActivityRunning(activity.id)"
            class="activity-aurora-backdrop"
            aria-hidden="true"
          />

          <div
            :class="[
              'card activity-card group relative h-full px-3 py-2.5 min-w-0 overflow-hidden cursor-pointer flex flex-col justify-between transition-all duration-200 select-none',
              getTodoCount(activity.id) > 0 && 'min-h-[64px]',
              activity.color && !isActivityRunning(activity.id) && 'activity-card-colored',
              isActivityRunning(activity.id)
                ? 'activity-card-running'
                : 'hover:shadow-sm',
            ]"
            :style="{ borderTopWidth: '3px' }"
            @click="handleActivityClick(activity)"
          >
            <template v-if="isActivityRunning(activity.id)">
              <div
                class="activity-aurora-inner"
                aria-hidden="true"
              >
                <span class="activity-aurora-ribbon activity-aurora-ribbon-1" />
                <span class="activity-aurora-ribbon activity-aurora-ribbon-2" />
                <span class="activity-aurora-ribbon activity-aurora-ribbon-3" />
              </div>
              <div
                class="activity-glass-layer"
                aria-hidden="true"
              />
            </template>

            <!-- Activity Header & Project Breadcrumb -->
            <div class="relative z-10 flex items-start justify-between gap-2">
              <div class="flex flex-col min-w-0">
                <span
                  v-if="isRecent && getProjectName(activity.project_id)"
                  class="text-[11px] text-text-muted font-medium truncate leading-tight"
                >
                  {{ getProjectName(activity.project_id) }}
                </span>
                <div class="flex items-center gap-1.5 min-w-0">
                  <span
                    v-if="isActivityRunning(activity.id)"
                    class="relative flex h-2 w-2 shrink-0"
                  >
                    <span
                      v-if="!isActivityPaused(activity.id)"
                      class="animate-ping absolute inline-flex h-full w-full rounded-full bg-danger opacity-75"
                    />
                    <span
                      :class="[
                        'relative inline-flex rounded-full h-2 w-2',
                        isActivityPaused(activity.id) ? 'bg-warning' : 'bg-danger',
                      ]"
                    />
                  </span>
                  <DynamicLucideIcon
                    v-if="activity.icon"
                    :name="activity.icon"
                    icon-class="w-3.5 h-3.5 shrink-0"
                    :style="activity.color ? { color: activity.color } : undefined"
                  />
                  <span class="text-[13px] font-semibold text-text-main leading-snug truncate">
                    {{ activity.name }}
                  </span>
                </div>
              </div>
              <AppTooltip
                v-if="getTodoCount(activity.id) > 0"
                :text="`${getTodoCount(activity.id)} offene Todos anzeigen`"
              >
                <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-primary/10 text-primary shrink-0">
                  <CheckSquare class="w-3 h-3" />
                  {{ getTodoCount(activity.id) }}
                </span>
              </AppTooltip>
            </div>

            <!-- Custom fields & active todo (compact footer) -->
            <div
              v-if="(activity.custom_fields && activity.custom_fields.length > 0) || (isActivityRunning(activity.id) && activeEntry?.todo_title)"
              class="relative z-10 mt-1.5 pr-7 flex items-center gap-1.5 flex-wrap min-w-0"
            >
              <span
                v-for="field in activity.custom_fields"
                :key="field.id"
                class="px-1.5 py-0.25 rounded text-[10px] bg-surface-variant text-text-muted border border-border truncate max-w-full"
              >
                <strong class="text-text-main font-medium">{{ field.field_name }}:</strong>
                {{ field.field_value }}
              </span>
              <TodoBadge
                v-if="isActivityRunning(activity.id) && activeEntry?.todo_title"
                class="max-w-full"
                :title="activeEntry.todo_title"
                :gitlab-iid="activeEntry.todo_gitlab_iid"
              />
            </div>

            <ActivityCardTimerButton
              :is-running="isActivityRunning(activity.id)"
              :has-todos="getTodoCount(activity.id) > 0"
              @start-timer="toggleActivityTimer(activity.id)"
              @stop-timer="stopActivityTimer()"
            />
          </div>
        </div>
      </AppContextMenu>
    </div>

    <!-- Empty state -->
    <div
      v-else
      class="text-center py-10 text-text-muted text-sm font-medium"
    >
      Keine Tätigkeiten gefunden.
    </div>
  </div>
</template>

<script setup lang="ts">
import './activityCardAurora.css';
import { useRouter } from 'vue-router';
import { useActivityList } from '../composables/useActivityList';
import type { Activity } from '../../api';
import ActivityCardTimerButton from './ActivityCardTimerButton.vue';
import TodoBadge from '../../../time_tracking/components/TodoBadge.vue';
import AppContextMenu from '../../../../shared/ui/AppContextMenu.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import type { ContextMenuEntry } from '../../../../shared/ui/contextMenuTypes';
import DynamicLucideIcon from '../../../../shared/ui/DynamicLucideIcon.vue';
import { CheckSquare, History, Layers, Play, Settings2, Square } from 'lucide-vue-next';

const props = defineProps<{ projectId?: string; isRecent?: boolean; todoCounts?: Record<string, number> }>();
const emit = defineEmits<{ (e: 'open-activity', activity: Activity): void }>();

const {
  activities, activeEntry, getProjectName, isActivityRunning, isActivityPaused,
  toggleActivityTimer, stopActivityTimer,
} = useActivityList(props);

const router = useRouter();
const getTodoCount = (activityId: string): number => props.todoCounts?.[activityId] ?? 0;

const getActivityMenuItems = (activity: Activity): ContextMenuEntry[] => {
  const running = isActivityRunning(activity.id);
  const todoCount = getTodoCount(activity.id);
  const items: ContextMenuEntry[] = [
    running
      ? { type: 'item', id: 'act-stop', label: 'Timer stoppen', icon: Square, variant: 'danger', onSelect: () => void toggleActivityTimer(activity.id) }
      : { type: 'item', id: 'act-start', label: todoCount > 0 ? 'Ohne Todo starten' : 'Timer starten', icon: Play, variant: 'primary', onSelect: () => void toggleActivityTimer(activity.id) },
  ];
  if (todoCount > 0) {
    const label = todoCount === 1 ? '1 offenes Todo anzeigen' : `${todoCount} offene Todos anzeigen`;
    items.push({ type: 'item', id: 'act-todos', label, icon: CheckSquare, onSelect: () => emit('open-activity', activity) });
  }
  items.push({ type: 'separator', id: 'act-sep' });
  items.push({ type: 'item', id: 'act-manage', label: 'Tätigkeiten verwalten', icon: Settings2, onSelect: () => void router.push('/activities') });
  return items;
};

const handleActivityClick = (activity: Activity) => {
  if (getTodoCount(activity.id) > 0) {
    emit('open-activity', activity);
    return;
  }
  void toggleActivityTimer(activity.id);
};
</script>
