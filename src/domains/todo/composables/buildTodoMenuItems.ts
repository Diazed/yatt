import { openUrl } from '@tauri-apps/plugin-opener';
import {
  ArrowRightLeft, Check, CheckCheck, Copy, ExternalLink, Pencil, Play, Square, Trash2, UserPlus,
} from 'lucide-vue-next';
import type { ContextMenuEntry } from '../../../shared/ui/contextMenuTypes';
import type { TodoDto, TodoStatus } from '../api';
import {
  getExternalFullKey, getExternalKey, getExternalProviderName, getExternalUrl, isGitLabTodo, isWaitingForOthers,
} from '../board/composables/externalTodoHelpers';

export interface TodoMenuHandlers {
  onOpen: () => void;
  onStartTimer: () => void;
  onStopTimer: () => void;
  onComplete: () => void;
  onMoveToStatus?: (statusId: string) => void;
  onAssignToMe?: () => void;
  onMarkRead?: () => void;
  onDelete?: () => void;
}

const copyToClipboard = (text: string) => {
  void navigator.clipboard?.writeText(text).catch(() => undefined);
};

const buildStatusSubmenu = (
  todo: TodoDto,
  statuses: TodoStatus[],
  onMoveToStatus: (statusId: string) => void
): ContextMenuEntry => {
  const sorted = [...statuses].sort((a, b) => a.sort_order - b.sort_order);
  return {
    type: 'sub',
    id: 'todo-status',
    label: 'Status wechseln',
    icon: ArrowRightLeft,
    children: sorted.map((st) => ({
      type: 'item',
      id: `todo-status-${st.id}`,
      label: st.name,
      dotColor: st.color || '#64748b',
      checked: st.id === todo.status_id,
      disabled: st.id === todo.status_id,
      onSelect: () => onMoveToStatus(st.id),
    })),
  };
};

const buildPrimaryAction = (
  todo: TodoDto,
  isDone: boolean,
  handlers: TodoMenuHandlers
): ContextMenuEntry | null => {
  if (todo.is_timer_running) {
    return {
      type: 'item',
      id: 'todo-stop',
      label: 'Timer stoppen',
      icon: Square,
      variant: 'danger',
      onSelect: handlers.onStopTimer,
    };
  }
  if (!isDone) {
    return {
      type: 'item',
      id: 'todo-start',
      label: 'Timer starten',
      icon: Play,
      variant: 'primary',
      onSelect: handlers.onStartTimer,
    };
  }
  return null;
};

const appendUtilityAndDeleteItems = (
  items: ContextMenuEntry[],
  todo: TodoDto,
  onDelete?: () => void
) => {
  const externalUrl = getExternalUrl(todo);
  const externalKey = getExternalKey(todo);
  items.push({ type: 'separator', id: 'todo-sep-util' });

  if (externalUrl) {
    items.push({
      type: 'item', id: 'todo-external',
      label: `In ${getExternalProviderName(todo)} öffnen`, icon: ExternalLink,
      onSelect: () => { void openUrl(externalUrl); },
    });
  }

  items.push({
    type: 'item', id: 'todo-copy',
    label: externalKey ? 'Key & Titel kopieren' : 'Titel kopieren', icon: Copy,
    onSelect: () => copyToClipboard(externalKey ? `${externalKey} ${todo.title}` : todo.title),
  });

  if (isGitLabTodo(todo)) {
    const fullKey = getExternalFullKey(todo);
    if (fullKey) {
      items.push({
        type: 'item', id: 'todo-copy-full-key',
        label: `Kennung kopieren (${fullKey})`, icon: Copy,
        onSelect: () => copyToClipboard(fullKey),
      });
    }
  }

  if (onDelete) {
    items.push({ type: 'separator', id: 'todo-sep-danger' });
    items.push({
      type: 'item', id: 'todo-delete', label: 'Löschen',
      icon: Trash2, variant: 'danger', onSelect: onDelete,
    });
  }
};

export function buildTodoMenuItems(
  todo: TodoDto,
  statuses: TodoStatus[],
  handlers: TodoMenuHandlers
): ContextMenuEntry[] {
  const isDone = todo.status_system_role === 'done';
  const items: ContextMenuEntry[] = [];
  const primaryAction = buildPrimaryAction(todo, isDone, handlers);
  if (primaryAction) items.push(primaryAction);

  items.push({ type: 'item', id: 'todo-open', label: 'Öffnen / Bearbeiten', icon: Pencil, onSelect: handlers.onOpen });
  if (!isDone) {
    items.push({ type: 'item', id: 'todo-complete', label: 'Als erledigt markieren', icon: Check, onSelect: handlers.onComplete });
  }
  if (statuses.length > 0 && handlers.onMoveToStatus) {
    items.push(buildStatusSubmenu(todo, statuses, handlers.onMoveToStatus));
  }
  if (isWaitingForOthers(todo) && handlers.onAssignToMe) {
    items.push({ type: 'item', id: 'todo-assign-to-me', label: 'Mir zuweisen', icon: UserPlus, onSelect: handlers.onAssignToMe });
  }
  if (todo.has_unread_updates && handlers.onMarkRead) {
    items.push({ type: 'item', id: 'todo-mark-read', label: 'Als gelesen markieren', icon: CheckCheck, onSelect: handlers.onMarkRead });
  }

  appendUtilityAndDeleteItems(items, todo, handlers.onDelete);
  return items;
}
