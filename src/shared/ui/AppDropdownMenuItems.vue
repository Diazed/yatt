<template>
  <template
    v-for="entry in items"
    :key="entry.id"
  >
    <DropdownMenuSeparator
      v-if="entry.type === 'separator'"
      :class="MENU_SEPARATOR_CLASS"
    />

    <DropdownMenuLabel
      v-else-if="entry.type === 'label'"
      :class="MENU_LABEL_CLASS"
    >
      {{ entry.label }}
    </DropdownMenuLabel>

    <DropdownMenuSub v-else-if="entry.type === 'sub'">
      <DropdownMenuSubTrigger
        :disabled="entry.disabled"
        :class="getMenuItemClass('default')"
      >
        <component
          :is="entry.icon"
          v-if="entry.icon"
          :class="getMenuIconClass('default')"
        />
        <span class="flex-1 truncate">{{ entry.label }}</span>
        <ChevronRight class="w-3.5 h-3.5 text-text-muted shrink-0" />
      </DropdownMenuSubTrigger>

      <DropdownMenuPortal>
        <DropdownMenuSubContent
          :side-offset="4"
          :collision-padding="8"
          :class="MENU_CONTENT_CLASS"
        >
          <AppDropdownMenuItems :items="entry.children" />
        </DropdownMenuSubContent>
      </DropdownMenuPortal>
    </DropdownMenuSub>

    <DropdownMenuItem
      v-else
      :disabled="entry.disabled"
      :class="getMenuItemClass(entry.variant)"
      @select="entry.onSelect"
    >
      <span
        v-if="entry.dotColor"
        class="w-2.5 h-2.5 rounded-full shrink-0"
        :style="{ backgroundColor: entry.dotColor }"
      />
      <component
        :is="entry.icon"
        v-else-if="entry.icon"
        :class="getMenuIconClass(entry.variant)"
      />
      <span class="flex-1 truncate">{{ entry.label }}</span>
      <Check
        v-if="entry.checked"
        class="w-3.5 h-3.5 text-primary shrink-0"
      />
      <span
        v-else-if="entry.shortcut"
        class="text-[10px] font-mono text-text-muted ml-2 shrink-0"
      >
        {{ entry.shortcut }}
      </span>
    </DropdownMenuItem>
  </template>
</template>

<script setup lang="ts">
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from 'reka-ui';
import { Check, ChevronRight } from 'lucide-vue-next';
import {
  MENU_CONTENT_CLASS,
  MENU_LABEL_CLASS,
  MENU_SEPARATOR_CLASS,
  getMenuIconClass,
  getMenuItemClass,
  type ContextMenuEntry,
} from './contextMenuTypes';

defineProps<{
  items: ContextMenuEntry[];
}>();
</script>
