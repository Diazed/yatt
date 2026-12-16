<template>
  <TooltipProvider :delay-duration="delay">
    <TooltipRoot :disabled="disabled || !text">
      <TooltipTrigger as-child>
        <slot />
      </TooltipTrigger>
      <TooltipPortal>
        <TooltipContent
          v-if="text"
          :side="side"
          :side-offset="6"
          class="max-w-xs whitespace-pre-line rounded-md bg-surface border border-border px-2.5 py-1.5 text-xs font-medium leading-relaxed text-text-main shadow-lg select-none"
          :class="portalZClass"
        >
          {{ text }}
        </TooltipContent>
      </TooltipPortal>
    </TooltipRoot>
  </TooltipProvider>
</template>

<script setup lang="ts">
import {
  TooltipContent,
  TooltipPortal,
  TooltipProvider,
  TooltipRoot,
  TooltipTrigger,
} from 'reka-ui';
import { usePortalLayerZClass } from './dialogLayerContext';

const portalZClass = usePortalLayerZClass('z-50');

withDefaults(
  defineProps<{
    text?: string | null;
    delay?: number;
    side?: 'top' | 'right' | 'bottom' | 'left';
    disabled?: boolean;
  }>(),
  {
    text: undefined,
    delay: 500,
    side: 'bottom',
    disabled: false,
  }
);
</script>
