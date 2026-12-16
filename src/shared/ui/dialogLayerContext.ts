import { computed, inject, type ComputedRef, type InjectionKey } from 'vue';

export type DialogPriority = 'normal' | 'urgent';

export const DIALOG_LAYER_KEY: InjectionKey<ComputedRef<DialogPriority>> =
  Symbol('yatt-dialog-layer');

/**
 * Returns the portal z-index class, elevating it inside urgent dialogs so
 * portaled popovers, selects, tooltips, and date pickers stay above the dialog.
 */
export function usePortalLayerZClass(
  normalClass: string,
  urgentClass = 'z-[100]'
): ComputedRef<string> {
  const layer = inject(DIALOG_LAYER_KEY, null);
  return computed(() => (layer?.value === 'urgent' ? urgentClass : normalClass));
}
