<template>
  <ContextMenuRoot>
    <ContextMenuTrigger
      as-child
      :disabled="disabled || items.length === 0"
    >
      <slot />
    </ContextMenuTrigger>

    <ContextMenuPortal>
      <ContextMenuContent
        :collision-padding="8"
        :class="MENU_CONTENT_CLASS"
        @click.stop
      >
        <AppContextMenuItems :items="items" />
      </ContextMenuContent>
    </ContextMenuPortal>
  </ContextMenuRoot>
</template>

<script setup lang="ts">
import {
  ContextMenuContent,
  ContextMenuPortal,
  ContextMenuRoot,
  ContextMenuTrigger,
} from 'reka-ui';
import AppContextMenuItems from './AppContextMenuItems.vue';
import { MENU_CONTENT_CLASS, type ContextMenuEntry } from './contextMenuTypes';

withDefaults(
  defineProps<{
    items: ContextMenuEntry[];
    disabled?: boolean;
  }>(),
  {
    disabled: false,
  }
);
</script>
