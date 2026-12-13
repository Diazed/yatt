<template>
  <Teleport to="body">
    <div
      v-if="visible"
      ref="menuRef"
      role="menu"
      :class="['fixed', MENU_CONTENT_CLASS]"
      :style="{ left: `${posX}px`, top: `${posY}px` }"
      @contextmenu.prevent
    >
      <template
        v-for="entry in items"
        :key="entry.id"
      >
        <div
          v-if="entry.type === 'separator'"
          :class="MENU_SEPARATOR_CLASS"
        />
        <button
          v-else-if="entry.type === 'item'"
          type="button"
          role="menuitem"
          :disabled="entry.disabled"
          :class="[
            getMenuItemClass(entry.variant),
            'hover:bg-surface-hover disabled:opacity-45 disabled:pointer-events-none',
          ]"
          @click="runItem(entry.onSelect)"
        >
          <component
            :is="entry.icon"
            v-if="entry.icon"
            :class="getMenuIconClass(entry.variant)"
          />
          <span class="flex-1 truncate">{{ entry.label }}</span>
          <span
            v-if="entry.shortcut"
            class="text-[10px] font-mono text-text-muted ml-2 shrink-0"
          >
            {{ entry.shortcut }}
          </span>
        </button>
      </template>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  MENU_CONTENT_CLASS,
  MENU_SEPARATOR_CLASS,
  getMenuIconClass,
  getMenuItemClass,
  type ContextMenuEntry,
} from './contextMenuTypes';
import { buildGlobalMenuItems } from './globalContextMenuHelpers';

const router = useRouter();
const visible = ref(false);
const posX = ref(0);
const posY = ref(0);
const items = ref<ContextMenuEntry[]>([]);
const menuRef = ref<HTMLElement | null>(null);

const close = () => {
  visible.value = false;
};

const runItem = (handler: () => void) => {
  close();
  handler();
};

const clampPosition = async (x: number, y: number) => {
  posX.value = x;
  posY.value = y;
  await nextTick();
  const rect = menuRef.value?.getBoundingClientRect();
  if (!rect) return;
  const padding = 8;
  if (rect.right > window.innerWidth - padding) {
    posX.value = Math.max(padding, window.innerWidth - rect.width - padding);
  }
  if (rect.bottom > window.innerHeight - padding) {
    posY.value = Math.max(padding, window.innerHeight - rect.height - padding);
  }
};

const onContextMenu = (event: MouseEvent) => {
  if (event.defaultPrevented) {
    close();
    return;
  }
  if (import.meta.env.DEV && event.shiftKey) return;

  event.preventDefault();
  items.value = buildGlobalMenuItems(event.target, {
    onBack: () => router.back(),
    onForward: () => router.forward(),
    onRefresh: () => {
      window.dispatchEvent(new Event('todos-updated'));
      window.dispatchEvent(new Event('timeline-updated'));
      window.dispatchEvent(new Event('timer-updated'));
    },
  });
  visible.value = true;
  void clampPosition(event.clientX, event.clientY);
};

const onPointerDown = (event: PointerEvent) => {
  if (!visible.value) return;
  if (menuRef.value && event.target instanceof Node && menuRef.value.contains(event.target)) {
    return;
  }
  close();
};

const onKeyDown = (event: KeyboardEvent) => {
  if (event.key === 'Escape') close();
};

onMounted(() => {
  window.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('pointerdown', onPointerDown, true);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('scroll', close, true);
  window.addEventListener('blur', close);
});

onUnmounted(() => {
  window.removeEventListener('contextmenu', onContextMenu);
  window.removeEventListener('pointerdown', onPointerDown, true);
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('scroll', close, true);
  window.removeEventListener('blur', close);
});
</script>
