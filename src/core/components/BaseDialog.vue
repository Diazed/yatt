<template>
  <AppDialog
    :open="isOpen"
    :title="title"
    :max-width="dialogMaxWidth"
    :persistent="persistent"
    @update:open="onOpenUpdate"
  >
    <template
      v-if="$slots['header-prefix']"
      #header-prefix
    >
      <slot name="header-prefix" />
    </template>

    <slot />

    <template #footer>
      <slot
        name="actions"
        :close="close"
        :confirm="confirm"
      >
        <AppButton
          v-if="showCancel"
          variant="ghost"
          size="sm"
          @click="close"
        >
          {{ cancelText }}
        </AppButton>
        <AppButton
          v-if="showConfirm"
          :variant="buttonVariant"
          size="sm"
          @click="confirm"
        >
          {{ confirmText }}
        </AppButton>
      </slot>
    </template>
  </AppDialog>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import AppDialog from '../../shared/ui/AppDialog.vue';
import AppButton from '../../shared/ui/AppButton.vue';

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  title: {
    type: String,
    required: true,
  },
  maxWidth: {
    type: [String, Number],
    default: '600px',
  },
  showCancel: {
    type: Boolean,
    default: true,
  },
  showConfirm: {
    type: Boolean,
    default: true,
  },
  cancelText: {
    type: String,
    default: 'Abbrechen',
  },
  confirmText: {
    type: String,
    default: 'Bestätigen',
  },
  confirmColor: {
    type: String,
    default: 'primary',
  },
  persistent: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['update:modelValue', 'confirm', 'cancel', 'close']);

const isOpen = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
});

const dialogMaxWidth = computed(() => {
  const mw = String(props.maxWidth);
  if (mw.includes('400') || mw.includes('sm')) return 'sm';
  if (mw.includes('500') || mw.includes('md')) return 'md';
  if (mw.includes('800') || mw.includes('2xl')) return '2xl';
  if (mw.includes('700') || mw.includes('xl')) return 'xl';
  return 'lg';
});

const buttonVariant = computed(() => {
  if (props.confirmColor === 'error' || props.confirmColor === 'danger') return 'danger';
  return 'primary';
});

const onOpenUpdate = (val: boolean) => {
  if (!val) {
    close();
  } else {
    isOpen.value = true;
  }
};

const close = () => {
  isOpen.value = false;
  emit('cancel');
  emit('close');
};

const confirm = () => {
  emit('confirm');
};
</script>
