import type { Component } from 'vue';

type ContextMenuVariant = 'default' | 'primary' | 'danger';

interface ContextMenuActionItem {
  type: 'item';
  id: string;
  label: string;
  icon?: Component;
  dotColor?: string | null;
  variant?: ContextMenuVariant;
  checked?: boolean;
  disabled?: boolean;
  shortcut?: string;
  onSelect: () => void;
}

interface ContextMenuSeparatorItem {
  type: 'separator';
  id: string;
}

interface ContextMenuLabelItem {
  type: 'label';
  id: string;
  label: string;
}

interface ContextMenuSubItem {
  type: 'sub';
  id: string;
  label: string;
  icon?: Component;
  disabled?: boolean;
  children: ContextMenuEntry[];
}

export type ContextMenuEntry =
  | ContextMenuActionItem
  | ContextMenuSeparatorItem
  | ContextMenuLabelItem
  | ContextMenuSubItem;

export const MENU_CONTENT_CLASS =
  'z-[70] min-w-[11.5rem] max-w-[16rem] rounded-xl bg-surface border border-border shadow-xl p-1 outline-none select-none';

export const MENU_SEPARATOR_CLASS = 'my-1 border-t border-border';

export const MENU_LABEL_CLASS =
  'px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted truncate';

const ITEM_BASE_CLASS =
  'relative w-full rounded-lg px-2.5 py-1.5 text-left text-xs flex items-center gap-2 cursor-pointer outline-none transition-colors data-[disabled]:opacity-45 data-[disabled]:pointer-events-none';

export function getMenuItemClass(variant: ContextMenuVariant = 'default'): string {
  if (variant === 'primary') {
    return `${ITEM_BASE_CLASS} text-primary font-medium data-[highlighted]:bg-primary/10`;
  }
  if (variant === 'danger') {
    return `${ITEM_BASE_CLASS} text-danger data-[highlighted]:bg-danger/10`;
  }
  return `${ITEM_BASE_CLASS} text-text-main data-[highlighted]:bg-surface-hover`;
}

export function getMenuIconClass(variant: ContextMenuVariant = 'default'): string {
  if (variant === 'primary' || variant === 'danger') {
    return 'w-3.5 h-3.5 shrink-0';
  }
  return 'w-3.5 h-3.5 shrink-0 text-text-muted';
}
