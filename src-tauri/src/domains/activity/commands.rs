use crate::error::AppError;
use super::models::{Activity, ActivityCustomField, ActivityDto};
use super::service;

#[tauri::command]
pub fn get_activities(project_id: String) -> Result<Vec<ActivityDto>, AppError> {
    service::get_activities(project_id)
}

#[tauri::command]
pub fn get_all_activities() -> Result<Vec<ActivityDto>, AppError> {
    service::get_all_activities()
}

#[tauri::command]
pub fn create_activity(
    project_id: String,
    name: String,
    color: Option<String>,
    icon: Option<String>,
    default_tags: Vec<String>,
) -> Result<Activity, AppError> {
    service::create_activity(project_id, name, color, icon, default_tags)
}

#[tauri::command]
pub fn update_activity(
    id: String,
    project_id: Option<String>,
    name: String,
    color: Option<String>,
    icon: Option<String>,
    default_tags: Vec<String>,
) -> Result<Activity, AppError> {
    service::update_activity(id, project_id, name, color, icon, default_tags)
}

#[tauri::command]
pub fn delete_activity(id: String) -> Result<(), AppError> {
    service::delete_activity(id)
}

#[tauri::command]
pub fn add_activity_custom_field(
    activity_id: String,
    field_name: String,
    field_value: String,
) -> Result<ActivityCustomField, AppError> {
    service::add_activity_custom_field(activity_id, field_name, field_value)
}

#[tauri::command]
pub fn update_activity_custom_field(
    id: String,
    field_name: String,
    field_value: String,
) -> Result<ActivityCustomField, AppError> {
    service::update_activity_custom_field(id, field_name, field_value)
}

#[tauri::command]
pub fn remove_activity_custom_field(id: String) -> Result<(), AppError> {
    service::remove_activity_custom_field(id)
}

#[tauri::command]
pub fn get_activity_custom_fields(
    activity_id: String,
) -> Result<Vec<ActivityCustomField>, AppError> {
    service::get_activity_custom_fields(activity_id)
}

#[tauri::command]
pub fn get_recently_used_activities(limit: i64) -> Result<Vec<ActivityDto>, AppError> {
    service::get_recently_used_activities(limit)
}

#[tauri::command]
pub fn get_all_custom_field_names() -> Result<Vec<String>, AppError> {
    service::get_all_custom_field_names()
}
