<template>
  <ActivityEditDialog
    v-model="activityDialogOpen"
    :activity="null"
    :projects="projects"
    @saved="handleActivitySaved"
  />

  <ProjectDialog
    v-model="projectDialogOpen"
    v-model:edited-item="projectItem"
    @save="saveProject"
  />

  <TagDialog
    v-model="tagDialogOpen"
    v-model:edited-item="tagItem"
    @save="saveTag"
  />

  <MeetingDialog
    v-model="meetingDialogOpen"
    v-model:edited-item="meetingItem"
    v-model:selected-days="meetingDays"
    v-model:selected-tags="meetingTags"
    :day-names="QUICK_CREATE_DAY_NAMES"
    @save="saveMeeting"
  />
</template>

<script setup lang="ts">
import ActivityEditDialog from '../../activity/components/ActivityEditDialog.vue'
import ProjectDialog from '../../project/components/ProjectDialog.vue'
import TagDialog from '../../tag/components/TagDialog.vue'
import MeetingDialog from '../../meeting/components/MeetingDialog.vue'
import {
  QUICK_CREATE_DAY_NAMES,
  useQuickCreate,
  type QuickCreateEntityType,
} from '../composables/useQuickCreate'

const {
  projects,
  activityDialogOpen,
  projectDialogOpen,
  tagDialogOpen,
  meetingDialogOpen,
  projectItem,
  tagItem,
  meetingItem,
  meetingDays,
  meetingTags,
  openEntity,
  handleActivitySaved,
  saveProject,
  saveTag,
  saveMeeting,
} = useQuickCreate()

defineExpose<{ openEntity: (type: QuickCreateEntityType) => Promise<void> }>({
  openEntity,
})
</script>
