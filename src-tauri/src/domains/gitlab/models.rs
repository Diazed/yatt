use chrono::NaiveDateTime;
use diesel::prelude::*;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::gitlab_connections)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct GitLabConnection {
    pub id: String,
    pub name: String,
    pub base_url: String,
    pub username: Option<String>,
    pub gitlab_user_id: Option<i32>,
    pub created_at: NaiveDateTime,
    pub allow_insecure: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::gitlab_repos)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct GitLabRepo {
    pub id: String,
    pub connection_id: String,
    pub project_id: String,
    pub default_activity_id: Option<String>,
    pub gitlab_project_id: i32,
    pub path_with_namespace: String,
    pub name: String,
    pub sync_scope: String,
    pub label_filter: Option<String>,
    pub last_synced_at: Option<NaiveDateTime>,
    pub exclude_label_filter: Option<String>,
    pub sync_merge_requests: bool,
    pub mr_sync_scope: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GitLabConnectionDto {
    pub id: String,
    pub name: String,
    pub base_url: String,
    pub username: Option<String>,
    pub gitlab_user_id: Option<i32>,
    pub has_token: bool,
    pub created_at: NaiveDateTime,
    pub allow_insecure: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GitLabUserTestDto {
    pub gitlab_user_id: i32,
    pub username: String,
    pub name: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GitLabRepoDto {
    pub id: String,
    pub connection_id: String,
    pub connection_name: String,
    pub project_id: String,
    pub project_name: Option<String>,
    pub default_activity_id: Option<String>,
    pub default_activity_name: Option<String>,
    pub gitlab_project_id: i32,
    pub path_with_namespace: String,
    pub name: String,
    pub sync_scope: String,
    pub label_filter: Option<String>,
    pub exclude_label_filter: Option<String>,
    pub sync_merge_requests: bool,
    pub mr_sync_scope: String,
    pub last_synced_at: Option<NaiveDateTime>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct SyncResultDto {
    pub synced_repos: usize,
    pub created_todos: usize,
    pub updated_todos: usize,
    pub closed_todos: usize,
    pub reopened_todos: usize,
    pub errors: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GitLabApiUser {
    pub id: i32,
    pub username: String,
    pub name: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GitLabRemoteProjectDto {
    pub id: i32,
    pub name: String,
    pub path_with_namespace: String,
    pub web_url: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct GitLabTimeStats {
    #[serde(default)]
    pub time_estimate: i32,
    #[serde(default)]
    pub total_time_spent: i32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GitLabApiIssue {
    pub id: i32,
    pub iid: i32,
    pub title: String,
    pub description: Option<String>,
    pub state: String,
    pub web_url: String,
    pub due_date: Option<String>,
    #[serde(default)]
    pub labels: Vec<String>,
    #[serde(default)]
    pub assignees: Vec<GitLabApiUser>,
    #[serde(default)]
    pub assignee: Option<GitLabApiUser>,
    #[serde(default)]
    pub time_stats: Option<GitLabTimeStats>,
    #[serde(default)]
    pub updated_at: Option<String>,
    #[serde(default)]
    pub user_notes_count: i32,
    #[serde(default)]
    pub confidential: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GitLabApiMergeRequest {
    pub id: i32,
    pub iid: i32,
    pub title: String,
    pub description: Option<String>,
    pub state: String,
    pub web_url: String,
    #[serde(default)]
    pub labels: Vec<String>,
    #[serde(default)]
    pub assignees: Vec<GitLabApiUser>,
    #[serde(default)]
    pub assignee: Option<GitLabApiUser>,
    #[serde(default)]
    pub reviewers: Vec<GitLabApiUser>,
    #[serde(default)]
    pub author: Option<GitLabApiUser>,
    #[serde(default)]
    pub time_stats: Option<GitLabTimeStats>,
    #[serde(default)]
    pub updated_at: Option<String>,
    #[serde(default)]
    pub user_notes_count: i32,
}

#[derive(Debug, Clone, Deserialize)]
pub struct GitLabApiLabel {
    pub name: String,
}
