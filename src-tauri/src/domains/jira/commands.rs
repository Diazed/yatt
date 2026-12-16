use crate::domains::gitlab::models::SyncResultDto;
use crate::error::AppError;
use super::models::{JiraConnectionDto, JiraProjectDto, JiraRemoteProjectDto, JiraUserTestDto};
use super::{service, sync_service};

#[tauri::command]
pub fn get_jira_connections() -> Result<Vec<JiraConnectionDto>, AppError> {
    service::get_jira_connections()
}

#[tauri::command]
pub async fn test_jira_connection(
    base_url: String,
    auth_type: String,
    email: Option<String>,
    token: String,
    allow_insecure: Option<bool>,
) -> Result<JiraUserTestDto, AppError> {
    service::test_jira_connection(
        base_url,
        auth_type,
        email,
        token,
        allow_insecure.unwrap_or(false),
    )
    .await
}

#[tauri::command]
pub async fn create_jira_connection(
    name: String,
    base_url: String,
    auth_type: String,
    email: Option<String>,
    token: String,
    allow_insecure: Option<bool>,
) -> Result<JiraConnectionDto, AppError> {
    service::create_jira_connection(
        name,
        base_url,
        auth_type,
        email,
        token,
        allow_insecure.unwrap_or(false),
    )
    .await
}

#[tauri::command]
pub async fn update_jira_connection(
    id: String,
    name: String,
    base_url: String,
    auth_type: String,
    email: Option<String>,
    token: Option<String>,
    allow_insecure: Option<bool>,
) -> Result<JiraConnectionDto, AppError> {
    service::update_jira_connection(
        id,
        name,
        base_url,
        auth_type,
        email,
        token,
        allow_insecure.unwrap_or(false),
    )
    .await
}

#[tauri::command]
pub fn delete_jira_connection(id: String) -> Result<(), AppError> {
    service::delete_jira_connection(id)
}

#[tauri::command]
pub async fn search_jira_remote_projects(
    connection_id: String,
    search: Option<String>,
) -> Result<Vec<JiraRemoteProjectDto>, AppError> {
    service::search_jira_remote_projects(connection_id, search).await
}

#[tauri::command]
pub fn get_jira_projects(project_id: Option<String>) -> Result<Vec<JiraProjectDto>, AppError> {
    service::get_jira_projects(project_id)
}

#[allow(clippy::too_many_arguments)]
#[tauri::command]
pub fn link_jira_project(
    connection_id: String,
    project_id: String,
    default_activity_id: Option<String>,
    jira_project_key: String,
    name: String,
    sync_scope: String,
    jql_filter: Option<String>,
) -> Result<JiraProjectDto, AppError> {
    service::link_jira_project(
        connection_id,
        project_id,
        default_activity_id,
        jira_project_key,
        name,
        sync_scope,
        jql_filter,
    )
}

#[tauri::command]
pub fn update_jira_project(
    id: String,
    default_activity_id: Option<String>,
    sync_scope: String,
    jql_filter: Option<String>,
) -> Result<JiraProjectDto, AppError> {
    service::update_jira_project(id, default_activity_id, sync_scope, jql_filter)
}

#[tauri::command]
pub fn unlink_jira_project(id: String) -> Result<(), AppError> {
    service::unlink_jira_project(id)
}

#[tauri::command]
pub async fn sync_jira_project(jira_project_id: String) -> Result<SyncResultDto, AppError> {
    sync_service::sync_single_project(&jira_project_id).await
}

#[tauri::command]
pub async fn sync_all_jira_projects() -> Result<SyncResultDto, AppError> {
    sync_service::sync_all_projects().await
}
