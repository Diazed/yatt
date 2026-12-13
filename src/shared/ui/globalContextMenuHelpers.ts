import {
  ArrowLeft,
  ArrowRight,
  ClipboardPaste,
  Copy,
  RefreshCw,
  Scissors,
  TextSelect,
} from 'lucide-vue-next';
import type { ContextMenuEntry } from './contextMenuTypes';

type EditableInput = HTMLInputElement | HTMLTextAreaElement;

const TEXT_INPUT_TYPES = new Set(['text', 'search', 'url', 'tel', 'email', 'password', 'number']);

function findEditableTarget(target: EventTarget | null): EditableInput | null {
  if (!(target instanceof HTMLElement)) return null;
  if (target instanceof HTMLTextAreaElement) return target;
  if (target instanceof HTMLInputElement && TEXT_INPUT_TYPES.has(target.type)) return target;
  return null;
}

const getSelectedInputText = (el: EditableInput): string => {
  const start = el.selectionStart ?? 0;
  const end = el.selectionEnd ?? 0;
  return end > start ? el.value.slice(start, end) : '';
};

const replaceInputSelection = (el: EditableInput, text: string) => {
  const start = el.selectionStart ?? el.value.length;
  const end = el.selectionEnd ?? el.value.length;
  el.focus();
  el.setRangeText(text, start, end, 'end');
  el.dispatchEvent(new Event('input', { bubbles: true }));
};

const pasteIntoInput = async (el: EditableInput) => {
  try {
    const text = await navigator.clipboard.readText();
    if (text) replaceInputSelection(el, text);
  } catch {
    // Clipboard read permission denied or unavailable
  }
};

const buildEditableItems = (el: EditableInput): ContextMenuEntry[] => {
  const selected = getSelectedInputText(el);
  const canEdit = !el.readOnly && !el.disabled;
  return [
    {
      type: 'item',
      id: 'global-cut',
      label: 'Ausschneiden',
      icon: Scissors,
      shortcut: 'Strg+X',
      disabled: !selected || !canEdit,
      onSelect: () => {
        void navigator.clipboard?.writeText(selected).catch(() => undefined);
        replaceInputSelection(el, '');
      },
    },
    {
      type: 'item',
      id: 'global-copy-input',
      label: 'Kopieren',
      icon: Copy,
      shortcut: 'Strg+C',
      disabled: !selected,
      onSelect: () => {
        void navigator.clipboard?.writeText(selected).catch(() => undefined);
      },
    },
    {
      type: 'item',
      id: 'global-paste',
      label: 'Einfügen',
      icon: ClipboardPaste,
      shortcut: 'Strg+V',
      disabled: !canEdit,
      onSelect: () => {
        void pasteIntoInput(el);
      },
    },
    { type: 'separator', id: 'global-sep-select' },
    {
      type: 'item',
      id: 'global-select-all',
      label: 'Alles auswählen',
      icon: TextSelect,
      shortcut: 'Strg+A',
      disabled: el.value.length === 0,
      onSelect: () => {
        el.focus();
        el.select();
      },
    },
  ];
};

interface GlobalMenuActions {
  onBack: () => void;
  onForward: () => void;
  onRefresh: () => void;
}

export function buildGlobalMenuItems(
  target: EventTarget | null,
  actions: GlobalMenuActions
): ContextMenuEntry[] {
  const editable = findEditableTarget(target);
  if (editable) return buildEditableItems(editable);

  const items: ContextMenuEntry[] = [];
  const selectedText = window.getSelection()?.toString() ?? '';
  if (selectedText.trim().length > 0) {
    items.push({
      type: 'item',
      id: 'global-copy',
      label: 'Kopieren',
      icon: Copy,
      shortcut: 'Strg+C',
      onSelect: () => {
        void navigator.clipboard?.writeText(selectedText).catch(() => undefined);
      },
    });
    items.push({ type: 'separator', id: 'global-sep-nav' });
  }

  items.push(
    { type: 'item', id: 'global-back', label: 'Zurück', icon: ArrowLeft, onSelect: actions.onBack },
    { type: 'item', id: 'global-forward', label: 'Vorwärts', icon: ArrowRight, onSelect: actions.onForward },
    { type: 'separator', id: 'global-sep-refresh' },
    { type: 'item', id: 'global-refresh', label: 'Ansicht aktualisieren', icon: RefreshCw, onSelect: actions.onRefresh }
  );

  return items;
}
