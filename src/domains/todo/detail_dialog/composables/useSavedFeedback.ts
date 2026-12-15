import { ref, watch, onUnmounted } from 'vue';
import type { DetailFormRefs } from './todoFormHelpers';

export const useSavedFeedback = (form: DetailFormRefs) => {
  const savedFeedback = ref(false);
  let timer: ReturnType<typeof setTimeout> | null = null;

  const clear = () => {
    savedFeedback.value = false;
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const trigger = () => {
    clear();
    savedFeedback.value = true;
    timer = setTimeout(clear, 2500);
  };

  watch(
    [form.title, form.description, form.projectId, form.activityId, form.statusId, form.priority, form.dueDate, form.estimateInput, form.tagIds],
    () => { if (savedFeedback.value) clear(); },
    { deep: true }
  );
  onUnmounted(clear);

  return { savedFeedback, clearSavedFeedback: clear, triggerSavedFeedback: trigger };
};
