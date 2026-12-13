<template>
  <div class="flex h-screen w-screen overflow-hidden bg-bg text-text-main">
    <!-- Sidebar / Navigation Drawer -->
    <aside
      :class="[
        'flex flex-col border-r border-border bg-surface transition-all duration-200 ease-in-out shrink-0 select-none z-30',
        drawer ? 'w-64' : 'w-16',
      ]"
    >
      <!-- Sidebar Header -->
      <div class="h-14 flex items-center px-4 border-b border-border justify-between">
        <div
          v-if="drawer"
          class="flex items-center gap-2 overflow-hidden"
        >
          <AppIcon class="w-6 h-6 shrink-0" />
          <div class="flex flex-col overflow-hidden">
            <AppTooltip text="Yet Another Time Tracker">
              <span class="font-bold text-sm tracking-wide text-text-main leading-tight cursor-default">YATT</span>
            </AppTooltip>
            <span class="text-[10px] text-text-muted truncate leading-tight">Time Tracker</span>
          </div>
        </div>
        <AppIcon
          v-else
          class="w-6 h-6 mx-auto"
        />
      </div>

      <!-- Navigation Links -->
      <nav class="flex-1 overflow-y-auto px-2 py-3 space-y-1">
        <AppTooltip
          v-for="item in mainNavItems"
          :key="item.to"
          :text="!drawer ? item.label : undefined"
          side="right"
        >
          <router-link
            :to="item.to"
            :class="[
              'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
              $route.path === item.to
                ? 'bg-primary/12 text-primary font-semibold ring-1 ring-primary/20'
                : 'text-text-muted hover:text-text-main hover:bg-surface-hover',
              !drawer && 'justify-center px-0',
            ]"
          >
            <component
              :is="item.icon"
              class="w-5 h-5 shrink-0"
            />
            <span
              v-if="drawer"
              class="truncate"
            >{{ item.label }}</span>
          </router-link>
        </AppTooltip>

        <div
          v-if="drawer"
          class="pt-3 pb-1 px-3 text-[11px] font-semibold text-text-muted uppercase tracking-wider"
        >
          Verwaltung
        </div>
        <div
          v-else
          class="my-2 border-t border-border"
        />

        <AppTooltip
          v-for="item in managementNavItems"
          :key="item.to"
          :text="!drawer ? item.label : undefined"
          side="right"
        >
          <router-link
            :to="item.to"
            :class="[
              'flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
              $route.path === item.to
                ? 'bg-primary/12 text-primary font-semibold ring-1 ring-primary/20'
                : 'text-text-muted hover:text-text-main hover:bg-surface-hover',
              !drawer && 'justify-center px-0',
            ]"
          >
            <component
              :is="item.icon"
              class="w-5 h-5 shrink-0"
            />
            <span
              v-if="drawer"
              class="truncate"
            >{{ item.label }}</span>
          </router-link>
        </AppTooltip>
      </nav>

      <!-- Sidebar Footer -->
      <div class="h-14 px-2 border-t border-border flex items-center shrink-0">
        <AppTooltip
          :text="!drawer ? 'Einstellungen' : undefined"
          side="right"
        >
          <router-link
            to="/settings"
            :class="[
              'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
              $route.path === '/settings'
                ? 'bg-primary/12 text-primary font-semibold ring-1 ring-primary/20'
                : 'text-text-muted hover:text-text-main hover:bg-surface-hover',
              !drawer && 'justify-center px-0',
            ]"
          >
            <Settings class="w-5 h-5 shrink-0" />
            <span
              v-if="drawer"
              class="truncate"
            >Einstellungen</span>
          </router-link>
        </AppTooltip>
      </div>
    </aside>

    <!-- Main Content Area -->
    <div class="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
      <!-- Top App Bar -->
      <header class="h-14 border-b border-border bg-surface px-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3 shrink-0 select-none z-20">
        <div class="justify-self-start flex items-center gap-3 min-w-0">
          <button
            class="p-2 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer shrink-0"
            aria-label="Sidebar umschalten"
            @click="drawer = !drawer"
          >
            <Menu class="w-5 h-5" />
          </button>

          <div class="flex items-center gap-2 min-w-0">
            <AppTooltip text="Yet Another Time Tracker">
              <span
                class="font-bold text-sm tracking-wide text-text-main cursor-pointer shrink-0"
                @click="$router.push('/')"
              >
                YATT
              </span>
            </AppTooltip>
            <template v-if="$route.meta?.title">
              <span class="text-text-muted shrink-0">/</span>
              <span class="text-sm font-medium text-text-muted truncate">{{ $route.meta.title }}</span>
            </template>
          </div>
        </div>

        <div class="justify-self-center min-w-0 flex items-center justify-center">
          <slot name="header-center" />
        </div>

        <div class="justify-self-end flex items-center gap-3">
          <slot name="header-actions" />
        </div>
      </header>

      <!-- Page Slot -->
      <div
        :class="[
          'flex-1 overflow-y-auto flex flex-col min-h-0 transition-[padding] duration-200',
          hasBottomBar && 'pb-14',
        ]"
      >
        <slot />
      </div>
    </div>

    <!-- Widgets Slot -->
    <slot
      name="widgets"
      :drawer="drawer"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import AppTooltip from '../ui/AppTooltip.vue';
import {
  LayoutDashboard, CheckSquare, FileText, BarChart3, FolderClosed,
  Briefcase, Tag, CalendarSync, Settings, Menu,
} from 'lucide-vue-next';
import AppIcon from '../ui/AppIcon.vue';

withDefaults(
  defineProps<{
    hasBottomBar?: boolean;
  }>(),
  { hasBottomBar: false }
);

const drawer = ref(true);

const mainNavItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/todos', label: 'Todos', icon: CheckSquare },
  { to: '/reporting', label: 'Reporting', icon: FileText },
  { to: '/graphing', label: 'Graphing', icon: BarChart3 },
];

const managementNavItems = [
  { to: '/projects', label: 'Projekte', icon: FolderClosed },
  { to: '/activities', label: 'Tätigkeiten', icon: Briefcase },
  { to: '/tags', label: 'Tags', icon: Tag },
  { to: '/meetings', label: 'Meetings', icon: CalendarSync },
];
</script>
