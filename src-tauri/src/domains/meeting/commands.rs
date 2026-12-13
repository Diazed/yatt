use crate::error::AppError;
use super::models::MeetingDto;
use super::service;

#[tauri::command]
pub fn get_meetings() -> Result<Vec<MeetingDto>, AppError> {
    service::get_meetings()
}

#[tauri::command]
pub fn create_meeting(
    name: String,
    days_of_week: String,
    start_time: String,
    estimated_duration: Option<i32>,
    auto_stop: bool,
    activity_id: Option<String>,
    tags: Vec<String>,
) -> Result<MeetingDto, AppError> {
    service::create_meeting(
        name,
        days_of_week,
        start_time,
        estimated_duration,
        auto_stop,
        activity_id,
        tags,
    )
}

#[tauri::command]
#[allow(clippy::too_many_arguments)]
pub fn update_meeting(
    id: String,
    name: String,
    days_of_week: String,
    start_time: String,
    estimated_duration: Option<i32>,
    auto_stop: bool,
    activity_id: Option<String>,
    tags: Vec<String>,
) -> Result<MeetingDto, AppError> {
    service::update_meeting(
        id,
        name,
        days_of_week,
        start_time,
        estimated_duration,
        auto_stop,
        activity_id,
        tags,
    )
}

#[tauri::command]
pub fn delete_meeting(id: String) -> Result<(), AppError> {
    service::delete_meeting(id)
}
