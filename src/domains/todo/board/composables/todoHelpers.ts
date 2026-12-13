import type { Component } from 'vue';
import { AlertCircle, ArrowDown, ArrowUp, Minus } from 'lucide-vue-next';
import type { AppError } from '../../../../core/api';
import type { TodoPriority } from '../../api';
import { useSettings } from '../../../setting/composables/useSettings';
import { formatDurationDisplay } from '../../../time_tracking/composables/timeDurationHelpers';

interface PriorityMeta {
  value: TodoPriority;
  label: string;
  badgeClass: string;
  icon: Component;
  iconClass: string;
}

export const PRIORITY_OPTIONS: PriorityMeta[] = [
  {
    value: 'low',
    label: 'Niedrig',
    badgeClass: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/25',
    icon: ArrowDown,
    iconClass: 'text-slate-400',
  },
  {
    value: 'medium',
    label: 'Mittel',
    badgeClass: 'bg-blue-500/15 text-blue-600 dark:text-blue-400 border-blue-500/25',
    icon: Minus,
    iconClass: 'text-blue-400',
  },
  {
    value: 'high',
    label: 'Hoch',
    badgeClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/25',
    icon: ArrowUp,
    iconClass: 'text-amber-400',
  },
  {
    value: 'urgent',
    label: 'Dringend',
    badgeClass: 'bg-red-500/15 text-red-600 dark:text-red-400 border-red-500/25',
    icon: AlertCircle,
    iconClass: 'text-red-500',
  },
];

export const STATUS_COLOR_SWATCHES = [
  '#64748b',
  '#3b82f6',
  '#8b5cf6',
  '#f59e0b',
  '#10b981',
  '#ef4444',
  '#ec4899',
  '#06b6d4',
];

export const getPriorityMeta = (priority: TodoPriority | null): PriorityMeta | null => {
  if (!priority) return null;
  return PRIORITY_OPTIONS.find((opt) => opt.value === priority) ?? null;
};

export const formatTrackedDuration = (seconds: number, showSeconds?: boolean): string => {
  if (!seconds || seconds <= 0) return '';
  const withSeconds = showSeconds ?? useSettings().settings.value.show_seconds === 'true';
  return formatDurationDisplay(seconds, withSeconds);
};

export const formatDueDate = (dateStr: string | null): string => {
  if (!dateStr) return '';
  const parts = dateStr.slice(0, 10).split('-');
  if (parts.length !== 3) return dateStr;
  const currentYear = String(new Date().getFullYear());
  if (parts[0] === currentYear) {
    return `${parts[2]}.${parts[1]}.`;
  }
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
};

export const formatFullDueDate = (dateStr: string | null): string => {
  if (!dateStr) return '';
  const parts = dateStr.slice(0, 10).split('-');
  if (parts.length !== 3) return dateStr;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
};

export const isDueOverdue = (dateStr: string | null, isDone: boolean): boolean => {
  if (!dateStr || isDone) return false;
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const todayStr = `${yyyy}-${mm}-${dd}`;
  return dateStr.slice(0, 10) < todayStr;
};

export const EVENT_TODOS_UPDATED = 'todos-updated' as const;
export const EVENT_TIMER_STARTED = 'timer-started' as const;
export const EVENT_TIMER_STOPPED = 'timer-stopped' as const;
export const EVENT_TIMER_UPDATED = 'timer-updated' as const;

export const TODO_SYNC_EVENTS = [
  EVENT_TODOS_UPDATED,
  EVENT_TIMER_STARTED,
  EVENT_TIMER_STOPPED,
  EVENT_TIMER_UPDATED,
] as const;

type AppSyncEvent = (typeof TODO_SYNC_EVENTS)[number];

export const dispatchAppEvents = (events: AppSyncEvent[]): void => {
  for (const name of events) {
    window.dispatchEvent(new Event(name));
  }
};

export const formatAppError = (err: AppError, fallback = 'Aktion fehlgeschlagen'): string => {
  return err.code ? `${fallback}: ${err.code}` : fallback;
};
