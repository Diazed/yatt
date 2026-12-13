<template>
  <div class="h-full flex flex-col">
    <div class="card overflow-hidden">
      <custom-data-table
        :headers="headers"
        :items="projects"
        :filter-fn="filterProject"
        search-label="Projekt suchen..."
        create-label="Neues Projekt"
        @create="openProjectTab()"
        @edit="(item) => openProjectTab(item, 'general')"
        @delete="deleteItem"
      >
        <template #[`item.icon`]="{ item }">
          <AppTooltip
            v-if="item.icon"
            :text="formatIconDisplayName(item.icon)"
          >
            <div class="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-surface-variant border border-border/60 text-text-main">
              <DynamicLucideIcon
                :name="item.icon"
                icon-class="w-4 h-4"
              />
            </div>
          </AppTooltip>
          <span
            v-else
            class="text-text-muted/40"
          >—</span>
        </template>

        <template #[`item.gitlab_repos`]="{ item }">
          <ProjectIntegrationPills
            :items="repoPills(item.id)"
            variant="gitlab"
            @manage="openProjectTab(item, 'gitlab')"
          />
        </template>

        <template #[`item.jira_projects`]="{ item }">
          <ProjectIntegrationPills
            :items="jiraPills(item.id)"
            variant="jira"
            @manage="openProjectTab(item, 'jira')"
          />
        </template>
      </custom-data-table>
    </div>

    <ProjectDialog
      v-model="dialog"
      v-model:edited-item="editedItem"
      :initial-tab="dialogInitialTab"
      :gitlab-count="editedItem.id ? repoPills(editedItem.id).length : 0"
      :jira-count="editedItem.id ? jiraPills(editedItem.id).length : 0"
      @save="save"
      @repos-updated="loadAllLinks"
    />
    <confirm-dialog ref="confirmDialogRef" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';
import * as E from 'fp-ts/Either';
import CustomDataTable from '../../../../core/components/CustomDataTable.vue';
import ConfirmDialog from '../../../../core/components/ConfirmDialog.vue';
import AppTooltip from '../../../../shared/ui/AppTooltip.vue';
import DynamicLucideIcon from '../../../../shared/ui/DynamicLucideIcon.vue';
import { formatIconDisplayName } from '../../../../shared/ui/iconPickerCatalog';
import ProjectDialog, { type ProjectDialogTab } from '../../components/ProjectDialog.vue';
import ProjectIntegrationPills from './ProjectIntegrationPills.vue';
import type { Project } from '../../api';
import { useProjectManager } from '../composables/useProjectManager';
import { getGitLabRepos, type GitLabRepoDto } from '../../../gitlab/api';
import { getJiraProjects, type JiraProjectDto } from '../../../jira/api';

const { projects, dialog, editedItem, filterProject, openDialog, save, executeDelete } = useProjectManager();
const confirmDialogRef = ref<InstanceType<typeof ConfirmDialog> | null>(null);
const allRepos = ref<GitLabRepoDto[]>([]);
const allJiraProjects = ref<JiraProjectDto[]>([]);
const dialogInitialTab = ref<ProjectDialogTab>('general');

const headers = [
  { title: 'Name', key: 'name' },
  { title: 'Icon', key: 'icon' },
  { title: 'GitLab', key: 'gitlab_repos' },
  { title: 'Jira', key: 'jira_projects' },
];

const repoPills = (projectId: string) =>
  allRepos.value
    .filter((r) => r.project_id === projectId)
    .map((r) => ({ id: r.id, label: r.path_with_namespace, title: r.path_with_namespace }));

const jiraPills = (projectId: string) =>
  allJiraProjects.value
    .filter((j) => j.project_id === projectId)
    .map((j) => ({ id: j.id, label: j.jira_project_key, title: j.name }));

const loadAllLinks = async () => {
  const [glRes, jiraRes] = await Promise.all([getGitLabRepos(null)(), getJiraProjects(null)()]);
  if (E.isRight(glRes)) allRepos.value = glRes.right;
  if (E.isRight(jiraRes)) allJiraProjects.value = jiraRes.right;
};

const openProjectTab = (project?: Project, tab: ProjectDialogTab = 'general') => {
  dialogInitialTab.value = tab;
  openDialog(project);
};

const handleReposUpdated = () => { void loadAllLinks(); };

onMounted(() => {
  void loadAllLinks();
  window.addEventListener('gitlab-repos-updated', handleReposUpdated);
  window.addEventListener('jira-projects-updated', handleReposUpdated);
});
onUnmounted(() => {
  window.removeEventListener('gitlab-repos-updated', handleReposUpdated);
  window.removeEventListener('jira-projects-updated', handleReposUpdated);
});

const deleteItem = async (item: Project) => {
  const isConfirmed = await confirmDialogRef.value?.open(`Möchtest du das Projekt "${item.name}" wirklich löschen?`);
  if (isConfirmed) { await executeDelete(item); await loadAllLinks(); }
};
</script>
