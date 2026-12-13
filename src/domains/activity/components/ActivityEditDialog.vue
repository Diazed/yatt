<template>
  <DialogRoot
    :open="modelValue"
    @update:open="emit('update:modelValue', $event)"
  >
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs transition-opacity" />
      <DialogContent
        class="fixed left-1/2 top-1/2 z-50 w-[94vw] max-w-xl max-h-[86vh] -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-surface border border-border shadow-2xl overflow-hidden flex flex-col focus:outline-none"
        @keydown.ctrl.enter.prevent="save"
      >
        <!-- Slim Header -->
        <div class="px-5 py-3 border-b border-border/80 flex items-center justify-between gap-3 shrink-0 bg-surface-variant/20">
          <DialogTitle class="text-xs font-semibold uppercase tracking-wider text-text-muted">
            {{ editedItem.id ? 'Tätigkeit bearbeiten' : 'Neue Tätigkeit' }}
          </DialogTitle>
          <DialogClose as-child>
            <button
              type="button"
              class="p-1 rounded-lg text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
              aria-label="Schließen"
            >
              <X class="w-4 h-4" />
            </button>
          </DialogClose>
        </div>

        <!-- Body -->
        <div class="p-6 overflow-y-auto space-y-5">
          <!-- Prominent Title -->
          <input
            v-model="editedItem.name"
            type="text"
            placeholder="Name der Tätigkeit..."
            class="w-full bg-transparent text-lg font-semibold text-text-main placeholder:text-text-muted/50 outline-none"
          >

          <!-- Project & Icon -->
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <AppSelect
              :model-value="editedItem.project_id || ''"
              label="Projekt"
              placeholder="Projekt auswählen..."
              class="w-full"
              :options="projects.map((p) => ({ value: p.id, label: p.name }))"
              @update:model-value="editedItem.project_id = $event"
            />

            <AppIconPicker
              v-model="editedItem.icon"
              label="Icon"
            />
          </div>

          <!-- Color Picker -->
          <AppColorPicker
            v-model="editedItem.color"
            label="Farbe"
          />

          <!-- Default Tags with AppInfoHint -->
          <div class="space-y-1.5">
            <div class="flex items-center gap-1.5">
              <span class="text-xs font-medium text-text-muted select-none">Default Tags</span>
              <AppInfoHint text="Diese Tags werden automatisch zugewiesen, wenn du einen neuen Zeiteintrag startest." />
            </div>
            <YattTagSelect v-model="editedItemTags" />
          </div>

          <!-- Custom Fields -->
          <div class="pt-4 border-t border-border/60 space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="text-xs font-semibold text-text-muted">Zusatzfelder</span>
              <button
                type="button"
                class="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-text-muted hover:text-text-main hover:bg-surface-hover transition cursor-pointer"
                @click="addCustomField"
              >
                <Plus class="w-3.5 h-3.5" />
                Feld hinzufügen
              </button>
            </div>

            <div class="space-y-2">
              <template
                v-for="(cf, index) in customFields"
                :key="index"
              >
                <div
                  v-show="!cf.deleted"
                  class="flex items-center gap-2"
                >
                  <AppInput
                    v-model="cf.field_name"
                    size="sm"
                    placeholder="Feldname"
                  />
                  <AppInput
                    v-model="cf.field_value"
                    size="sm"
                    placeholder="Wert"
                  />
                  <AppTooltip text="Feld löschen">
                    <button
                      type="button"
                      aria-label="Feld löschen"
                      class="p-1.5 text-text-muted hover:text-danger hover:bg-danger/10 rounded-lg transition cursor-pointer shrink-0"
                      @click="removeField(index)"
                    >
                      <Trash2 class="w-3.5 h-3.5" />
                    </button>
                  </AppTooltip>
                </div>
              </template>
            </div>
          </div>
        </div>

        <!-- Single Clean Footer -->
        <div class="px-5 py-3 border-t border-border/80 bg-surface-variant/20 flex items-center justify-end gap-2 shrink-0">
          <AppButton
            variant="ghost"
            size="sm"
            @click="emit('update:modelValue', false)"
          >
            Abbrechen
          </AppButton>
          <AppButton
            variant="primary"
            size="sm"
            :disabled="!editedItem.name?.trim() || !editedItem.project_id"
            @click="save"
          >
            {{ editedItem.id ? 'Speichern' : 'Erstellen' }}
          </AppButton>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui';
import { Plus, Trash2, X } from 'lucide-vue-next';
import YattTagSelect from '../../tag/select/components/YattTagSelect.vue';
import AppInput from '../../../shared/ui/AppInput.vue';
import AppButton from '../../../shared/ui/AppButton.vue';
import AppSelect from '../../../shared/ui/AppSelect.vue';
import AppIconPicker from '../../../shared/ui/AppIconPicker.vue';
import AppColorPicker from '../../../shared/ui/AppColorPicker.vue';
import AppInfoHint from '../../../shared/ui/AppInfoHint.vue';
import AppTooltip from '../../../shared/ui/AppTooltip.vue';
import type { Activity } from '../api';
import type { Project } from '../../project/api';
import { useActivityCustomFields } from '../manager/composables/useActivityCustomFields';

const props = defineProps<{ modelValue: boolean; activity: Activity | null; projects: Project[] }>();
const emit = defineEmits<{ 'update:modelValue': [value: boolean]; saved: [] }>();

const editedItem = ref<Partial<Activity>>({ name: '', project_id: '', color: '#3b82f6', icon: null });
const editedItemTags = ref<string[]>([]);
const { customFields, setCustomFields, addCustomField, removeField, saveActivityWithFields } = useActivityCustomFields();

watch(() => props.modelValue, (isOpen) => {
  if (!isOpen) return;
  if (props.activity) {
    editedItem.value = { ...props.activity };
    setCustomFields(props.activity.custom_fields || []);
    editedItemTags.value = (props.activity.default_tags || []).map((t) => t.id);
    return;
  }
  editedItem.value = { name: '', project_id: props.projects[0]?.id ?? '', color: '#3b82f6', icon: null };
  setCustomFields([]);
  editedItemTags.value = [];
});

const save = async () => {
  const ok = await saveActivityWithFields(editedItem.value, editedItemTags.value);
  if (!ok) return;
  emit('saved');
  emit('update:modelValue', false);
};
</script>
