<template>
  <AppDialog
    :open="isOpen"
    :title="title"
    max-width="sm"
    @update:open="onOpenUpdate"
  >
    <div class="flex items-start gap-3.5">
      <div class="w-9 h-9 rounded-xl bg-danger/10 text-danger border border-danger/20 flex items-center justify-center shrink-0">
        <AlertTriangle class="w-4.5 h-4.5" />
      </div>
      <p class="text-sm text-text-main leading-relaxed pt-0.5">
        {{ message }}
      </p>
    </div>

    <template #footer>
      <AppButton
        variant="ghost"
        size="sm"
        @click="cancel"
      >
        Abbrechen
      </AppButton>
      <AppButton
        :variant="confirmColor === 'error' || confirmColor === 'danger' ? 'danger' : 'primary'"
        size="sm"
        @click="confirm"
      >
        {{ confirmText }}
      </AppButton>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import AppDialog from '../../shared/ui/AppDialog.vue';
import AppButton from '../../shared/ui/AppButton.vue';
import { AlertTriangle } from 'lucide-vue-next';

defineProps({
  title: {
    type: String,
    default: 'Aktion bestätigen',
  },
  confirmColor: {
    type: String,
    default: 'error',
  },
  confirmText: {
    type: String,
    default: 'Löschen',
  },
});

const isOpen = ref(false);
const message = ref('');
let resolvePromise: ((value: boolean) => void) | null = null;

const open = (msg: string): Promise<boolean> => {
  message.value = msg;
  isOpen.value = true;
  return new Promise((resolve) => {
    resolvePromise = resolve;
  });
};

const onOpenUpdate = (val: boolean) => {
  if (!val) cancel();
};

const confirm = () => {
  isOpen.value = false;
  if (resolvePromise) resolvePromise(true);
};

const cancel = () => {
  isOpen.value = false;
  if (resolvePromise) resolvePromise(false);
};

defineExpose({
  open,
});
</script>
