use crate::error::AppError;
use super::models::{
    GitLabConnectionDto, GitLabRemoteProjectDto, GitLabRepoDto, GitLabUserTestDto, SyncResultDto,
};
use super::{service, sync_service};

#[tauri::command]
pub fn get_gitlab_connections() -> Result<Vec<GitLabConnectionDto>, AppError> {
    service::get_gitlab_connections()
}

#[tauri::command]
pub async fn test_gitlab_connection(
    base_url: String,
    token: String,
    allow_insecure: Option<bool>,
) -> Result<GitLabUserTestDto, AppError> {
    service::test_gitlab_connection(base_url, token, allow_insecure.unwrap_or(false)).await
}

#[tauri::command]
pub async fn create_gitlab_connection(
    name: String,
    base_url: String,
    token: String,
    allow_insecure: Option<bool>,
) -> Result<GitLabConnectionDto, AppError> {
    service::create_gitlab_connection(name, base_url, token, allow_insecure.unwrap_or(false)).await
}

#[tauri::command]
pub async fn update_gitlab_connection(
    id: String,
    name: String,
    base_url: String,
    token: Option<String>,
    allow_insecure: Option<bool>,
) -> Result<GitLabConnectionDto, AppError> {
    service::update_gitlab_connection(id, name, base_url, token, allow_insecure.unwrap_or(false))
        .await
}

#[tauri::command]
pub fn delete_gitlab_connection(id: String) -> Result<(), AppError> {
    service::delete_gitlab_connection(id)
}

#[tauri::command]
pub async fn search_gitlab_remote_projects(
    connection_id: String,
    search: Option<String>,
) -> Result<Vec<GitLabRemoteProjectDto>, AppError> {
    service::search_gitlab_remote_projects(connection_id, search).await
}

#[tauri::command]
pub fn get_gitlab_repos(project_id: Option<String>) -> Result<Vec<GitLabRepoDto>, AppError> {
    service::get_gitlab_repos(project_id)
}

#[allow(clippy::too_many_arguments)]
#[tauri::command]
pub fn link_gitlab_repo(
    connection_id: String,
    project_id: String,
    default_activity_id: Option<String>,
    gitlab_project_id: i32,
    path_with_namespace: String,
    name: String,
    sync_scope: String,
    label_filter: Option<String>,
    exclude_label_filter: Option<String>,
    sync_merge_requests: Option<bool>,
    mr_sync_scope: Option<String>,
) -> Result<GitLabRepoDto, AppError> {
    service::link_gitlab_repo(
        connection_id,
        project_id,
        default_activity_id,
        gitlab_project_id,
        path_with_namespace,
        name,
        sync_scope,
        label_filter,
        exclude_label_filter,
        sync_merge_requests,
        mr_sync_scope,
    )
}

#[allow(clippy::too_many_arguments)]
#[tauri::command]
pub fn update_gitlab_repo(
    id: String,
    default_activity_id: Option<String>,
    sync_scope: String,
    label_filter: Option<String>,
    exclude_label_filter: Option<String>,
    sync_merge_requests: Option<bool>,
    mr_sync_scope: Option<String>,
) -> Result<GitLabRepoDto, AppError> {
    service::update_gitlab_repo(
        id,
        default_activity_id,
        sync_scope,
        label_filter,
        exclude_label_filter,
        sync_merge_requests,
        mr_sync_scope,
    )
}

#[tauri::command]
pub fn unlink_gitlab_repo(id: String) -> Result<(), AppError> {
    service::unlink_gitlab_repo(id)
}

#[tauri::command]
pub async fn sync_gitlab_repo(repo_id: String) -> Result<SyncResultDto, AppError> {
    sync_service::sync_single_repo(&repo_id).await
}

#[tauri::command]
pub async fn sync_all_gitlab_repos() -> Result<SyncResultDto, AppError> {
    sync_service::sync_all_repos().await
}
