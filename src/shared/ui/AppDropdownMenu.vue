<template>
  <DropdownMenuRoot>
    <DropdownMenuTrigger as-child>
      <slot />
    </DropdownMenuTrigger>

    <DropdownMenuPortal>
      <DropdownMenuContent
        :align="align"
        :side-offset="4"
        :collision-padding="8"
        :class="MENU_CONTENT_CLASS"
        @click.stop
      >
        <AppDropdownMenuItems :items="items" />
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>

<script setup lang="ts">
import {
  DropdownMenuContent,
  DropdownMenuPortal,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from 'reka-ui';
import AppDropdownMenuItems from './AppDropdownMenuItems.vue';
import { MENU_CONTENT_CLASS, type ContextMenuEntry } from './contextMenuTypes';

withDefaults(
  defineProps<{
    items: ContextMenuEntry[];
    align?: 'start' | 'center' | 'end';
  }>(),
  {
    align: 'end',
  }
);
</script>
