<template>
  <div class="flex flex-col gap-1 w-full">
    <div
      v-if="label"
      class="flex items-center justify-between gap-2"
    >
      <label
        :for="id"
        class="text-xs font-medium text-text-muted select-none"
      >
        {{ label }}
        <span
          v-if="required"
          class="text-danger"
        >*</span>
      </label>
      <span
        v-if="optional"
        class="text-[11px] text-text-muted/70 select-none"
      >
        Optional
      </span>
    </div>

    <div
      :class="[
        'relative flex items-center',
        suffix
          ? [
            'w-full bg-surface border border-border rounded-lg overflow-hidden transition',
            'focus-within:border-primary focus-within:ring-1 focus-within:ring-primary',
            error ? 'border-danger focus-within:border-danger focus-within:ring-danger' : '',
            disabled ? 'opacity-50' : '',
          ]
          : '',
      ]"
    >
      <input
        :id="id"
        :type="type"
        :value="modelValue"
        :placeholder="placeholder"
        :disabled="disabled"
        :class="[
          suffix
            ? 'w-full min-w-0 bg-transparent text-text-main placeholder:text-text-muted outline-none'
            : [
              'input-text',
              error ? 'border-danger focus:border-danger focus:ring-danger' : '',
            ],
          size === 'sm' ? 'h-8 px-2.5 py-0 text-xs' : 'h-9 px-3 py-0 text-sm',
        ]"
        @input="onInput"
        @blur="$emit('blur', $event)"
      >
      <span
        v-if="suffix"
        :class="[
          'shrink-0 flex items-center border-l border-border bg-surface-variant/60 text-text-muted select-none',
          size === 'sm' ? 'h-8 px-2 text-[11px]' : 'h-9 px-2.5 text-xs',
        ]"
      >
        {{ suffix }}
      </span>
    </div>

    <span
      v-if="error"
      class="text-xs text-danger mt-0.5"
    >
      {{ error }}
    </span>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    id?: string;
    modelValue?: string | number | null;
    label?: string;
    placeholder?: string;
    type?: string;
    disabled?: boolean;
    required?: boolean;
    optional?: boolean;
    suffix?: string;
    error?: string;
    size?: 'sm' | 'md';
  }>(),
  {
    id: undefined,
    modelValue: '',
    label: '',
    placeholder: '',
    type: 'text',
    disabled: false,
    required: false,
    optional: false,
    suffix: '',
    error: '',
    size: 'md',
  }
);

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'blur', event: FocusEvent): void;
}>();

const onInput = (event: Event) => {
  const target = event.target as HTMLInputElement;
  emit('update:modelValue', target.value);
};
</script>
