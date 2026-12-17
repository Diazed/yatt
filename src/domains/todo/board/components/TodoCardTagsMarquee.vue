<template>
  <div
    ref="viewportRef"
    :class="[
      'todo-tags-marquee min-w-0 overflow-hidden',
      isOverflowing && 'todo-tags-marquee--overflowing',
      showLoopClone && 'todo-tags-marquee--interactive',
    ]"
  >
    <div
      class="todo-tags-marquee-track inline-flex items-center w-max"
      :style="trackStyle"
    >
      <div :class="['inline-flex items-center shrink-0', showLoopClone && 'pr-4']">
        <div
          ref="contentRef"
          class="inline-flex items-center gap-1 whitespace-nowrap"
        >
          <AppTooltip
            v-if="waitingBadgeText"
            :text="waitingTooltipText"
          >
            <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-warning/15 text-warning border border-warning/30 shrink-0">
              <UserCheck
                v-if="hasExternalAssignee"
                class="w-2.5 h-2.5 shrink-0"
              />
              <UserX
                v-else
                class="w-2.5 h-2.5 shrink-0"
              />
              {{ waitingBadgeText }}
            </span>
          </AppTooltip>
          <span
            v-for="tag in tags"
            :key="tag.id"
            class="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-surface-variant/60 text-text-main border border-border shrink-0"
            :style="tag.color ? { borderColor: tag.color, color: tag.color } : undefined"
          >
            {{ tag.name }}
          </span>
          <span
            v-for="label in externalLabels"
            :key="label"
            class="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-primary/10 text-primary shrink-0"
          >
            {{ label }}
          </span>
        </div>
      </div>

      <div
        v-if="showLoopClone"
        aria-hidden="true"
        class="inline-flex items-center gap-1 shrink-0 whitespace-nowrap pr-4 pointer-events-none"
      >
        <span
          v-if="waitingBadgeText"
          class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-warning/15 text-warning border border-warning/30 shrink-0"
        >
          <UserCheck
            v-if="hasExternalAssignee"
            class="w-2.5 h-2.5 shrink-0"
          />
          <UserX
            v-else
            class="w-2.5 h-2.5 shrink-0"
          />
          {{ waitingBadgeText }}
        </span>
        <span
          v-for="tag in tags"
          :key="`clone-tag-${tag.id}`"
          class="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-surface-variant/60 text-text-main border border-border shrink-0"
          :style="tag.color ? { borderColor: tag.color, color: tag.color } : undefined"
        >
          {{ tag.name }}
        </span>
        <span
          v-for="label in externalLabels"
          :key="`clone-label-${label}`"
          class="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-primary/10 text-primary shrink-0"
        >
          {{ label }}
        </span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { UserCheck, UserX } from 'lucide-vue-next';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import type { TodoDto } from '../../api';

const MARQUEE_GAP_PX = 16;
const MARQUEE_SPEED_PX_PER_SEC = 38;
const MIN_MARQUEE_DURATION_SEC = 4;

const props = defineProps<{
  tags: TodoDto['tags'];
  externalLabels: string[];
  waitingBadgeText: string;
  waitingTooltipText: string;
  hasExternalAssignee: boolean;
  readonly?: boolean;
}>();

const viewportRef = ref<HTMLElement | null>(null);
const contentRef = ref<HTMLElement | null>(null);
const isOverflowing = ref(false);
const contentWidth = ref(0);
let resizeObserver: ResizeObserver | null = null;

const showLoopClone = computed(() => isOverflowing.value && !props.readonly);
const trackStyle = computed(() => {
  if (!showLoopClone.value) return undefined;
  const distance = contentWidth.value + MARQUEE_GAP_PX;
  const duration = Math.max(MIN_MARQUEE_DURATION_SEC, distance / MARQUEE_SPEED_PX_PER_SEC);
  return { '--marquee-duration': `${duration.toFixed(2)}s` };
});

const measureOverflow = () => {
  const viewport = viewportRef.value;
  const content = contentRef.value;
  if (!viewport || !content) {
    isOverflowing.value = false;
    return;
  }
  const naturalWidth = content.scrollWidth;
  contentWidth.value = naturalWidth;
  isOverflowing.value = naturalWidth > viewport.clientWidth + 1;
};

onMounted(() => {
  void nextTick(measureOverflow);
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(measureOverflow);
    if (viewportRef.value) resizeObserver.observe(viewportRef.value);
    if (contentRef.value) resizeObserver.observe(contentRef.value);
  }
});

watch(
  () => [props.tags, props.externalLabels, props.waitingBadgeText],
  () => {
    void nextTick(measureOverflow);
  },
  { deep: true }
);

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  resizeObserver = null;
});
</script>

<style>
.todo-tags-marquee--overflowing {
  -webkit-mask-image: linear-gradient(to right, #000 0%, #000 calc(100% - 16px), transparent 100%);
  mask-image: linear-gradient(to right, #000 0%, #000 calc(100% - 16px), transparent 100%);
}

.group:hover .todo-tags-marquee--interactive,
.todo-tags-marquee--interactive:hover {
  -webkit-mask-image: linear-gradient(
    to right,
    transparent 0%,
    #000 10px,
    #000 calc(100% - 14px),
    transparent 100%
  );
  mask-image: linear-gradient(
    to right,
    transparent 0%,
    #000 10px,
    #000 calc(100% - 14px),
    transparent 100%
  );
}

.group:hover .todo-tags-marquee--interactive .todo-tags-marquee-track,
.todo-tags-marquee--interactive:hover .todo-tags-marquee-track {
  animation: todo-tags-marquee var(--marquee-duration, 8s) linear infinite;
  will-change: transform;
}

@keyframes todo-tags-marquee {
  0% {
    transform: translate3d(0, 0, 0);
  }
  100% {
    transform: translate3d(-50%, 0, 0);
  }
}

@media (prefers-reduced-motion: reduce) {
  .group:hover .todo-tags-marquee--interactive .todo-tags-marquee-track,
  .todo-tags-marquee--interactive:hover .todo-tags-marquee-track {
    animation: none;
  }
}
</style>
