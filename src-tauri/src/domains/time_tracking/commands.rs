use crate::error::AppError;
use super::models::{
    AdjacentTimeEntriesDto, DayAdjustment, GapAction, Pause, SplitSegment, TimeEntry,
    TimelineEntryDto,
};
use super::service;

#[tauri::command]
pub fn get_active_time_entry() -> Result<Option<TimeEntry>, AppError> {
    service::get_active_time_entry()
}

#[tauri::command]
pub fn get_active_timeline_entry() -> Result<Option<TimelineEntryDto>, AppError> {
    service::get_active_timeline_entry()
}

#[tauri::command]
pub fn get_time_entries(activity_id: String) -> Result<Vec<TimeEntry>, AppError> {
    service::get_time_entries(activity_id)
}

#[tauri::command]
pub fn start_time_entry(
    activity_id: String,
    todo_id: Option<String>,
    meeting_id: Option<String>,
) -> Result<TimeEntry, AppError> {
    service::start_time_entry(activity_id, todo_id, meeting_id)
}

#[tauri::command]
pub fn create_manual_time_entry(
    activity_id: String,
    start_time: String,
    end_time: Option<String>,
    note: Option<String>,
    todo_id: Option<String>,
    meeting_id: Option<String>,
    tag_ids: Option<Vec<String>>,
) -> Result<TimeEntry, AppError> {
    service::create_manual_time_entry(
        activity_id,
        start_time,
        end_time,
        note,
        todo_id,
        meeting_id,
        tag_ids,
    )
}

#[tauri::command]
pub fn stop_active_time_entry() -> Result<TimeEntry, AppError> {
    service::stop_active_time_entry()
}

#[tauri::command]
pub fn start_pause(time_entry_id: String, counts_as_work: Option<bool>) -> Result<Pause, AppError> {
    service::start_pause(time_entry_id, counts_as_work)
}

#[tauri::command]
pub fn stop_pause(id: String) -> Result<Pause, AppError> {
    service::stop_pause(id)
}

#[tauri::command]
pub fn update_pause(
    id: String,
    start_time: String,
    end_time: Option<String>,
    counts_as_work: Option<bool>,
) -> Result<Pause, AppError> {
    service::update_pause(id, start_time, end_time, counts_as_work)
}

#[tauri::command]
pub fn create_pause(
    time_entry_id: String,
    start_time: String,
    end_time: Option<String>,
    counts_as_work: Option<bool>,
) -> Result<Pause, AppError> {
    service::create_pause(time_entry_id, start_time, end_time, counts_as_work)
}

#[tauri::command]
pub fn delete_pause(id: String) -> Result<(), AppError> {
    service::delete_pause(id)
}

#[tauri::command]
pub fn update_time_entry(
    id: String,
    activity_id: Option<String>,
    start_time: String,
    end_time: Option<String>,
    note: Option<String>,
    todo_id: Option<String>,
    meeting_id: Option<String>,
    update_links: Option<bool>,
) -> Result<TimeEntry, AppError> {
    service::update_time_entry(
        id,
        activity_id,
        start_time,
        end_time,
        note,
        todo_id,
        meeting_id,
        update_links,
    )
}

#[tauri::command]
pub fn update_time_entry_note(id: String, note: Option<String>) -> Result<(), AppError> {
    service::update_time_entry_note(id, note)
}

#[tauri::command]
pub fn delete_time_entry(id: String) -> Result<(), AppError> {
    service::delete_time_entry(id)
}

#[tauri::command]
pub fn add_time_entry_tag(time_entry_id: String, tag_id: String) -> Result<(), AppError> {
    service::add_time_entry_tag(time_entry_id, tag_id)
}

#[tauri::command]
pub fn remove_time_entry_tag(time_entry_id: String, tag_id: String) -> Result<(), AppError> {
    service::remove_time_entry_tag(time_entry_id, tag_id)
}

#[tauri::command]
pub fn get_timeline_entries(limit: i64) -> Result<Vec<TimelineEntryDto>, AppError> {
    service::get_timeline_entries(limit)
}

#[tauri::command]
pub fn get_adjacent_time_entries(entry_id: String) -> Result<AdjacentTimeEntriesDto, AppError> {
    service::get_adjacent_time_entries(entry_id)
}

#[tauri::command]
pub fn get_today_time_entries() -> Result<Vec<TimelineEntryDto>, AppError> {
    service::get_today_time_entries()
}

#[tauri::command]
pub fn get_time_entries_in_range(
    start: String,
    end: String,
) -> Result<Vec<TimelineEntryDto>, AppError> {
    let s = service::parse_datetime_str(&start)?;
    let e = service::parse_datetime_str(&end)?;
    service::get_time_entries_in_range(s, e)
}

#[tauri::command]
pub fn process_contiguous_entries(
    entry_ids: Vec<String>,
    gap_actions: Vec<GapAction>,
) -> Result<(), AppError> {
    service::process_contiguous_entries(entry_ids, gap_actions)
}

#[tauri::command]
pub fn split_time_entry(entry_id: String, segments: Vec<SplitSegment>) -> Result<(), AppError> {
    service::split_time_entry(entry_id, segments)
}

#[tauri::command]
pub fn get_overtime_balance() -> Result<i64, AppError> {
    service::get_overtime_balance()
}

#[tauri::command]
pub fn get_day_adjustments_in_range(
    start_date: String,
    end_date: String,
) -> Result<Vec<DayAdjustment>, AppError> {
    service::get_day_adjustments_in_range(start_date, end_date)
}

#[tauri::command]
pub fn upsert_day_adjustment(
    date: String,
    target_minutes: i32,
    note: Option<String>,
) -> Result<DayAdjustment, AppError> {
    service::upsert_day_adjustment(date, target_minutes, note)
}

#[tauri::command]
pub fn upsert_day_adjustments_range(
    start_date: String,
    end_date: String,
    target_minutes: i32,
    note: Option<String>,
    skip_zero_target_days: bool,
) -> Result<Vec<DayAdjustment>, AppError> {
    service::upsert_day_adjustments_range(
        start_date,
        end_date,
        target_minutes,
        note,
        skip_zero_target_days,
    )
}

#[tauri::command]
pub fn delete_day_adjustment(date: String) -> Result<(), AppError> {
    service::delete_day_adjustment(date)
}
