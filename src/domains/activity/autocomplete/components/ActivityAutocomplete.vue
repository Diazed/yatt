<template>
  <div class="relative w-full">
    <div
      v-if="label || info"
      class="flex items-center gap-1.5 mb-1.5"
    >
      <label
        v-if="label"
        class="block text-xs font-medium text-text-muted select-none"
      >
        {{ label }}
      </label>
      <AppInfoHint
        v-if="info"
        :text="info"
      />
    </div>

    <div class="relative flex items-center">
      <input
        v-model="searchTerm"
        type="text"
        :placeholder="selectedActivityLabel || emptyOptionLabel || placeholder || label || 'Tätigkeit suchen...'"
        class="input-text pr-8"
        @focus="isOpen = true"
        @blur="isOpen = false"
        @input="onSearchInput"
      >

      <button
        v-if="clearable && (internalValue || searchTerm)"
        class="absolute right-2 p-1 text-text-muted hover:text-text-main cursor-pointer"
        type="button"
        @mousedown.prevent="clear"
      >
        <X class="w-3.5 h-3.5" />
      </button>
      <ChevronDown
        v-else
        class="absolute right-2.5 w-4 h-4 text-text-muted pointer-events-none"
      />
    </div>

    <!-- Dropdown results -->
    <div
      v-if="isOpen && (emptyOptionLabel || filteredActivities.length > 0)"
      class="absolute left-0 right-0 top-full mt-1.5 max-h-60 overflow-y-auto rounded-xl bg-surface border border-border shadow-2xl z-50 py-1"
    >
      <button
        v-if="emptyOptionLabel"
        type="button"
        :class="[
          'w-full px-3.5 py-2 text-left hover:bg-surface-hover flex items-center gap-1.5 transition cursor-pointer text-xs',
          filteredActivities.length > 0 && 'border-b border-border/60',
          !internalValue ? 'text-primary font-semibold' : 'text-text-main font-medium',
        ]"
        @mousedown.prevent="clear"
      >
        <span>{{ emptyOptionLabel }}</span>
      </button>
      <button
        v-for="activity in filteredActivities"
        :key="activity.id"
        type="button"
        class="w-full px-3.5 py-2 text-left hover:bg-surface-hover flex items-center gap-1.5 transition cursor-pointer"
        @mousedown.prevent="selectActivity(activity)"
      >
        <span
          v-if="activity.color"
          class="w-2.5 h-2.5 rounded-full shrink-0"
          :style="{ backgroundColor: activity.color }"
        />
        <span class="text-xs truncate">
          <template v-if="activity.projectName">
            <span class="text-text-muted font-normal">{{ activity.projectName }}</span>
            <span class="text-text-muted mx-1">&gt;</span>
          </template>
          <span class="font-semibold text-text-main">{{ activity.name }}</span>
        </span>
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue';
import { getAllActivities, type Activity } from '../../api';
import { getProjects, type Project } from '../../../project/api';
import * as E from 'fp-ts/Either';
import { X, ChevronDown } from 'lucide-vue-next';
import AppInfoHint from '../../../../shared/ui/AppInfoHint.vue';

interface ActivityWithProject extends Activity {
  projectName: string;
}

const props = withDefaults(
  defineProps<{
    modelValue?: string | null;
    label?: string;
    info?: string;
    placeholder?: string;
    emptyOptionLabel?: string;
    clearable?: boolean;
    className?: string;
  }>(),
  {
    modelValue: null,
    label: 'Tätigkeit suchen...',
    info: undefined,
    placeholder: undefined,
    emptyOptionLabel: undefined,
    clearable: true,
    className: '',
  }
);

const emit = defineEmits<{
  'update:modelValue': [value: string | null];
}>();

const internalValue = ref<string | null>(props.modelValue);
const searchTerm = ref('');
const isOpen = ref(false);

const activities = ref<Activity[]>([]);
const projects = ref<Project[]>([]);

watch(
  () => props.modelValue,
  (newVal) => {
    internalValue.value = newVal;
  }
);

const loadData = async () => {
  const [activitiesRes, projectsRes] = await Promise.all([
    getAllActivities()(),
    getProjects()(),
  ]);
  if (E.isRight(activitiesRes)) {
    activities.value = activitiesRes.right;
  }
  if (E.isRight(projectsRes)) {
    projects.value = projectsRes.right;
  }
};

const getProjectName = (projectId: string): string => {
  return projects.value.find((p) => p.id === projectId)?.name || '';
};

const activitiesWithProject = computed<ActivityWithProject[]>(() => {
  return activities.value.map((activity) => ({
    ...activity,
    projectName: getProjectName(activity.project_id),
  }));
});

const selectedActivityLabel = computed(() => {
  const found = activitiesWithProject.value.find(
    (a) => a.id === internalValue.value
  );
  if (!found) return '';
  return found.projectName ? `${found.projectName} > ${found.name}` : found.name;
});

const filteredActivities = computed(() => {
  if (!searchTerm.value.trim()) return activitiesWithProject.value;
  const query = searchTerm.value.toLowerCase();
  return activitiesWithProject.value.filter(
    (a) =>
      a.name.toLowerCase().includes(query) ||
      a.projectName.toLowerCase().includes(query)
  );
});

const onSearchInput = () => {
  isOpen.value = true;
};

const selectActivity = (activity: ActivityWithProject) => {
  internalValue.value = activity.id;
  emit('update:modelValue', activity.id);
  searchTerm.value = '';
  isOpen.value = false;
};

const clear = () => {
  internalValue.value = null;
  searchTerm.value = '';
  emit('update:modelValue', null);
  isOpen.value = false;
};

onMounted(() => {
  loadData();
});
</script>
