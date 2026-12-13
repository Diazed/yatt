use super::service;
use super::models::Tag;
use crate::error::AppError;

#[tauri::command]
pub fn get_tags() -> Result<Vec<Tag>, AppError> {
    service::get_tags()
}

#[tauri::command]
pub fn create_tag(name: String, color: Option<String>) -> Result<Tag, AppError> {
    service::create_tag(name, color)
}

#[tauri::command]
pub fn update_tag(id: String, name: String, color: Option<String>) -> Result<Tag, AppError> {
    service::update_tag(id, name, color)
}

#[tauri::command]
pub fn delete_tag(id: String) -> Result<(), AppError> {
    service::delete_tag(id)
}
