<template>
  <DialogRoot
    :open="open"
    @update:open="$emit('update:open', $event)"
  >
    <DialogPortal>
      <DialogOverlay
        class="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
        :class="layerZClass"
      />
      <DialogContent
        :data-dialog-priority="effectivePriority"
        class="fixed left-1/2 top-1/2 w-[94vw] max-h-[86vh] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-surface border border-border shadow-2xl overflow-hidden flex flex-col focus:outline-none"
        :class="[layerZClass, maxWidthClass]"
        @pointer-down-outside="handleOutsideInteract"
        @escape-key-down="handleOutsideInteract"
      >
        <!-- Slim Header -->
        <div class="px-5 py-3 border-b border-border/80 flex items-center justify-between gap-3 shrink-0 bg-surface-variant/20">
          <div class="flex items-center gap-2 min-w-0">
            <slot name="header-prefix" />
            <DialogTitle class="text-xs font-semibold uppercase tracking-wider text-text-muted truncate">
              {{ title }}
            </DialogTitle>
          </div>
          <DialogClose as-child>
            <button
              type="button"
              class="p-1 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer shrink-0"
              aria-label="Schließen"
            >
              <X class="w-4 h-4" />
            </button>
          </DialogClose>
        </div>

        <!-- Scrollable Body -->
        <div class="p-6 overflow-y-auto flex-1 min-h-0">
          <DialogDescription
            v-if="description"
            class="text-xs text-text-muted mb-4"
          >
            {{ description }}
          </DialogDescription>
          <slot />
        </div>

        <!-- Unified Footer -->
        <div
          v-if="$slots.footer"
          class="px-5 py-3 border-t border-border/80 bg-surface-variant/20 flex items-center justify-end gap-2 shrink-0"
        >
          <slot name="footer" />
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<script setup lang="ts">
import { computed, inject, provide, watch } from 'vue';
import {
  DialogRoot,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose,
} from 'reka-ui';
import { X } from 'lucide-vue-next';
import { isTauriRuntime, showFromTray } from '../../core/api';
import { DIALOG_LAYER_KEY, type DialogPriority } from './dialogLayerContext';

type MaxWidth = 'sm' | 'md' | 'lg' | 'xl' | '2xl';

const props = withDefaults(
  defineProps<{
    open: boolean;
    title: string;
    description?: string;
    maxWidth?: MaxWidth;
    persistent?: boolean;
    priority?: DialogPriority;
  }>(),
  {
    description: '',
    maxWidth: 'md',
    persistent: false,
    priority: 'normal',
  }
);

defineEmits<{
  (e: 'update:open', value: boolean): void;
}>();

const maxWidthClasses: Record<MaxWidth, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
};

const maxWidthClass = computed(() => maxWidthClasses[props.maxWidth]);

const parentLayer = inject(DIALOG_LAYER_KEY, null);
const effectivePriority = computed<DialogPriority>(() =>
  props.priority === 'urgent' || parentLayer?.value === 'urgent' ? 'urgent' : 'normal'
);
provide(DIALOG_LAYER_KEY, effectivePriority);
const layerZClass = computed(() =>
  effectivePriority.value === 'urgent' ? 'z-[90]' : 'z-50'
);

const handleOutsideInteract = (event: Event) => {
  if (props.persistent) {
    event.preventDefault();
  }
};

watch(
  () => props.open,
  (opened) => {
    if (opened && isTauriRuntime()) {
      void showFromTray(effectivePriority.value === 'urgent')();
    }
  },
  { immediate: true }
);
</script>
