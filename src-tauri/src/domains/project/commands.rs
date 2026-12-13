use crate::error::AppError;
use super::models::Project;
use super::service;

#[tauri::command]
pub fn get_projects() -> Result<Vec<Project>, AppError> {
    service::get_projects()
}

#[tauri::command]
pub fn create_project(name: String, icon: Option<String>) -> Result<Project, AppError> {
    service::create_project(name, icon)
}

#[tauri::command]
pub fn update_project(id: String, name: String, icon: Option<String>) -> Result<Project, AppError> {
    service::update_project(id, name, icon)
}

#[tauri::command]
pub fn delete_project(id: String) -> Result<(), AppError> {
    service::delete_project(id)
}
