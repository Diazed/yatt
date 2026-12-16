use crate::domains::gitlab::models::SyncResultDto;
use crate::domains::todo::models::TodoDto;
use crate::error::AppError;

use super::service::{
    self, ExternalCommentDto, ExternalCommitDto, ExternalMappingOptionsDto, JiraTransitionDto,
};

#[tauri::command]
pub async fn get_external_mapping_options() -> Result<ExternalMappingOptionsDto, AppError> {
    service::get_external_mapping_options().await
}

#[tauri::command]
pub async fn sync_all_integrations() -> Result<SyncResultDto, AppError> {
    service::sync_all_integrations().await
}

#[tauri::command]
pub async fn sync_todo_status_to_external(
    todo_id: String,
    previous_status_id: String,
    target_status_id: String,
) -> Result<TodoDto, AppError> {
    service::sync_todo_status_to_external(&todo_id, &previous_status_id, &target_status_id).await
}

#[tauri::command]
pub async fn sync_todo_due_date_to_external(
    todo_id: String,
    due_date: Option<String>,
) -> Result<TodoDto, AppError> {
    service::sync_todo_due_date_to_external(&todo_id, due_date).await
}

#[tauri::command]
pub async fn sync_todo_priority_to_external(
    todo_id: String,
    priority: Option<String>,
) -> Result<TodoDto, AppError> {
    service::sync_todo_priority_to_external(&todo_id, priority).await
}

#[tauri::command]
pub async fn sync_todo_estimate_to_external(
    todo_id: String,
    estimated_seconds: Option<i32>,
) -> Result<TodoDto, AppError> {
    service::sync_todo_estimate_to_external(&todo_id, estimated_seconds).await
}

#[tauri::command]
pub async fn sync_todo_description_to_external(
    todo_id: String,
    description: Option<String>,
) -> Result<TodoDto, AppError> {
    service::sync_todo_description_to_external(&todo_id, description).await
}

#[tauri::command]
pub async fn assign_external_todo_to_me(todo_id: String) -> Result<TodoDto, AppError> {
    service::assign_external_todo_to_me(&todo_id).await
}

#[tauri::command]
pub async fn log_external_worklog(
    todo_id: String,
    seconds: i32,
    comment: Option<String>,
) -> Result<TodoDto, AppError> {
    service::log_external_worklog(&todo_id, seconds, comment).await
}

#[tauri::command]
pub async fn complete_external_todo(
    todo_id: String,
    close_externally: bool,
    comment: Option<String>,
) -> Result<TodoDto, AppError> {
    service::complete_external_todo(&todo_id, close_externally, comment).await
}

#[tauri::command]
pub async fn get_external_comments(todo_id: String) -> Result<Vec<ExternalCommentDto>, AppError> {
    service::get_external_comments(&todo_id).await
}

#[tauri::command]
pub async fn add_external_comment(
    todo_id: String,
    comment: String,
    internal: Option<bool>,
) -> Result<(), AppError> {
    service::add_external_comment(&todo_id, &comment, internal.unwrap_or(false)).await
}

#[tauri::command]
pub async fn get_external_commits(todo_id: String) -> Result<Vec<ExternalCommitDto>, AppError> {
    service::get_external_commits(&todo_id).await
}

#[tauri::command]
pub async fn fetch_gitlab_image(todo_id: String, image_url: String) -> Result<String, AppError> {
    service::fetch_gitlab_image(&todo_id, &image_url).await
}

#[tauri::command]
pub async fn get_todo_external_label_options(todo_id: String) -> Result<Vec<String>, AppError> {
    service::get_todo_external_label_options(&todo_id).await
}

#[tauri::command]
pub async fn update_todo_external_labels(
    todo_id: String,
    labels: Vec<String>,
) -> Result<TodoDto, AppError> {
    service::update_todo_external_labels(&todo_id, labels).await
}

#[tauri::command]
pub async fn get_jira_todo_transitions(
    todo_id: String,
) -> Result<Vec<JiraTransitionDto>, AppError> {
    service::get_jira_todo_transitions(&todo_id).await
}

#[tauri::command]
pub async fn transition_jira_todo(
    todo_id: String,
    transition_id: String,
) -> Result<TodoDto, AppError> {
    service::transition_jira_todo(&todo_id, &transition_id).await
}
