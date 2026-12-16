use crate::domains::time_tracking::models::TimelineEntryDto;
use crate::error::AppError;
use super::models::{StatusMappingRule, TodoAttachmentDto, TodoChecklistItem, TodoDto, TodoStatusDto};
use super::service;

#[tauri::command]
pub fn get_todo_statuses() -> Result<Vec<TodoStatusDto>, AppError> {
    service::get_todo_statuses()
}

#[tauri::command]
pub fn create_todo_status(
    name: String,
    color: Option<String>,
    gitlab_labels: Option<Vec<String>>,
    jira_statuses: Option<Vec<String>>,
    gitlab_label_rules: Option<Vec<StatusMappingRule>>,
    jira_status_rules: Option<Vec<StatusMappingRule>>,
) -> Result<TodoStatusDto, AppError> {
    service::create_todo_status(
        name,
        color,
        gitlab_labels,
        jira_statuses,
        gitlab_label_rules,
        jira_status_rules,
    )
}

#[allow(clippy::too_many_arguments)]
#[tauri::command]
pub fn update_todo_status(
    id: String,
    name: String,
    color: Option<String>,
    gitlab_labels: Option<Vec<String>>,
    jira_statuses: Option<Vec<String>>,
    gitlab_label_rules: Option<Vec<StatusMappingRule>>,
    jira_status_rules: Option<Vec<StatusMappingRule>>,
) -> Result<TodoStatusDto, AppError> {
    service::update_todo_status(
        id,
        name,
        color,
        gitlab_labels,
        jira_statuses,
        gitlab_label_rules,
        jira_status_rules,
    )
}

#[tauri::command]
pub fn reorder_todo_statuses(status_ids: Vec<String>) -> Result<Vec<TodoStatusDto>, AppError> {
    service::reorder_todo_statuses(status_ids)
}

#[tauri::command]
pub fn delete_todo_status(id: String) -> Result<(), AppError> {
    service::delete_todo_status(id)
}

#[tauri::command]
pub fn get_todos(
    project_id: Option<String>,
    include_done: Option<bool>,
) -> Result<Vec<TodoDto>, AppError> {
    service::get_todos(project_id, include_done)
}

#[tauri::command]
pub fn get_todo(id: String) -> Result<TodoDto, AppError> {
    service::get_todo(id)
}

#[allow(clippy::too_many_arguments)]
#[tauri::command]
pub fn create_todo(
    title: String,
    description: Option<String>,
    project_id: Option<String>,
    activity_id: Option<String>,
    status_id: Option<String>,
    priority: Option<String>,
    due_date: Option<String>,
    estimated_seconds: Option<i32>,
    tag_ids: Option<Vec<String>>,
    checklist_titles: Option<Vec<String>>,
) -> Result<TodoDto, AppError> {
    service::create_todo(
        title,
        description,
        project_id,
        activity_id,
        status_id,
        priority,
        due_date,
        estimated_seconds,
        tag_ids,
        checklist_titles,
    )
}

#[allow(clippy::too_many_arguments)]
#[tauri::command]
pub fn update_todo(
    id: String,
    title: String,
    description: Option<String>,
    project_id: Option<String>,
    activity_id: Option<String>,
    status_id: String,
    priority: Option<String>,
    due_date: Option<String>,
    estimated_seconds: Option<i32>,
    tag_ids: Vec<String>,
) -> Result<TodoDto, AppError> {
    service::update_todo(
        id,
        title,
        description,
        project_id,
        activity_id,
        status_id,
        priority,
        due_date,
        estimated_seconds,
        tag_ids,
    )
}

#[tauri::command]
pub fn move_todo(
    id: String,
    target_status_id: String,
    new_sort_order: i32,
) -> Result<TodoDto, AppError> {
    service::move_todo(id, target_status_id, new_sort_order)
}

#[tauri::command]
pub fn assign_todo_activity(
    id: String,
    project_id: String,
    activity_id: String,
) -> Result<TodoDto, AppError> {
    service::assign_todo_activity(id, project_id, activity_id)
}

#[tauri::command]
pub fn start_todo_timer(
    todo_id: String,
    project_id: Option<String>,
    activity_id: Option<String>,
) -> Result<TimelineEntryDto, AppError> {
    service::start_todo_timer(todo_id, project_id, activity_id)
}

#[tauri::command]
pub fn delete_todo(id: String) -> Result<(), AppError> {
    service::delete_todo(id)
}

#[tauri::command]
pub fn mark_todo_read(id: String) -> Result<TodoDto, AppError> {
    service::mark_todo_read(id)
}

#[tauri::command]
pub fn update_todo_tags(id: String, tag_ids: Vec<String>) -> Result<TodoDto, AppError> {
    service::update_todo_tags(id, tag_ids)
}

#[tauri::command]
pub fn save_todo_attachment(
    todo_id: String,
    file_name: String,
    mime_type: String,
    data_base64: String,
) -> Result<TodoAttachmentDto, AppError> {
    service::save_todo_attachment(todo_id, file_name, mime_type, data_base64)
}

#[tauri::command]
pub fn get_todo_attachments(todo_id: String) -> Result<Vec<TodoAttachmentDto>, AppError> {
    service::get_todo_attachments(todo_id)
}

#[tauri::command]
pub fn get_todo_attachment_data(id: String) -> Result<String, AppError> {
    service::get_todo_attachment_data(id)
}

#[tauri::command]
pub fn delete_todo_attachment(id: String) -> Result<(), AppError> {
    service::delete_todo_attachment(id)
}

#[tauri::command]
pub fn add_todo_checklist_item(
    todo_id: String,
    title: String,
) -> Result<TodoChecklistItem, AppError> {
    service::add_todo_checklist_item(todo_id, title)
}

#[tauri::command]
pub fn update_todo_checklist_item(
    id: String,
    title: Option<String>,
    is_checked: Option<bool>,
    sort_order: Option<i32>,
) -> Result<TodoChecklistItem, AppError> {
    service::update_todo_checklist_item(id, title, is_checked, sort_order)
}

#[tauri::command]
pub fn delete_todo_checklist_item(id: String) -> Result<(), AppError> {
    service::delete_todo_checklist_item(id)
}
