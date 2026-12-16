import { ref, watch, onUnmounted, type Ref } from 'vue';

export function useLiveDialogNow(active: Ref<boolean>, intervalMs = 1000) {
  const nowMs = ref(Date.now());
  let timer: ReturnType<typeof setInterval> | null = null;

  const clearTimer = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
  };

  const syncNow = () => {
    nowMs.value = Date.now();
  };

  watch(
    active,
    (isActive) => {
      if (isActive) {
        syncNow();
        if (timer === null) {
          timer = setInterval(syncNow, intervalMs);
        }
        return;
      }
      clearTimer();
    },
    { immediate: true }
  );

  onUnmounted(clearTimer);

  return { nowMs, syncNow };
}
