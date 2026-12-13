import { ref, computed, type Ref } from 'vue';
import * as E from 'fp-ts/Either';
import { getTodoStatuses, type TodoStatus } from '../../api';
import { getProjects, type Project } from '../../../project/api';
import { getAllActivities, type Activity } from '../../../activity/api';

interface LookupOptions {
  getProjectsProp: () => Project[] | undefined;
  getActivitiesProp: () => Activity[] | undefined;
  getStatusesProp: () => TodoStatus[] | undefined;
}

export function useTodoLookups(options: LookupOptions, projectId: Ref<string>) {
  const localProjects = ref<Project[]>([]);
  const localActivities = ref<Activity[]>([]);
  const localStatuses = ref<TodoStatus[]>([]);

  const availableProjects = computed(() =>
    options.getProjectsProp()?.length ? options.getProjectsProp()! : localProjects.value
  );

  const availableStatuses = computed(() => {
    const list = options.getStatusesProp()?.length
      ? options.getStatusesProp()!
      : localStatuses.value;
    return [...list].sort((a, b) => a.sort_order - b.sort_order);
  });

  const filteredActivities = computed(() => {
    if (!projectId.value) return [];
    const list = options.getActivitiesProp()?.length
      ? options.getActivitiesProp()!
      : localActivities.value;
    return list.filter((a) => a.project_id === projectId.value);
  });

  const ensureLookupsLoaded = async () => {
    if (!options.getProjectsProp()?.length) {
      const res = await getProjects()();
      if (E.isRight(res)) localProjects.value = res.right;
    }
    if (!options.getActivitiesProp()?.length) {
      const res = await getAllActivities()();
      if (E.isRight(res)) localActivities.value = res.right;
    }
    if (!options.getStatusesProp()?.length) {
      const res = await getTodoStatuses()();
      if (E.isRight(res)) localStatuses.value = res.right;
    }
  };

  return {
    availableProjects,
    availableStatuses,
    filteredActivities,
    ensureLookupsLoaded,
  };
}
