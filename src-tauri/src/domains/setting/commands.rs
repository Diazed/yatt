use super::service;
use super::models::Setting;
use crate::error::AppError;

#[tauri::command]
pub fn get_settings() -> Result<Vec<Setting>, AppError> {
    service::get_settings()
}

#[tauri::command]
pub fn set_setting(key: String, value: String) -> Result<Setting, AppError> {
    service::set_setting(key, value)
}
