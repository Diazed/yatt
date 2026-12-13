use std::collections::HashMap;
use chrono::{Datelike, Duration, NaiveDate};
use diesel::SqliteConnection;
use uuid::Uuid;
use crate::db;
use crate::error::AppError;
use super::super::models::DayAdjustment;
use super::super::repository;

pub fn get_day_adjustments_in_range(
    start_date: String,
    end_date: String,
) -> Result<Vec<DayAdjustment>, AppError> {
    let mut conn = db::establish_connection();
    repository::get_day_adjustments_in_range(&mut conn, &start_date, &end_date)
}

pub fn upsert_day_adjustment(
    date: String,
    target_minutes: i32,
    note: Option<String>,
) -> Result<DayAdjustment, AppError> {
    if target_minutes < 0 || NaiveDate::parse_from_str(date.trim(), "%Y-%m-%d").is_err() {
        return Err(AppError::new("ERR_VALIDATION_FAILED"));
    }

    let mut conn = db::establish_connection();
    let adjustment = DayAdjustment {
        id: Uuid::new_v4().to_string(),
        date: date.trim().to_string(),
        target_minutes,
        note: note.map(|n| n.trim().to_string()).filter(|n| !n.is_empty()),
    };
    repository::upsert_day_adjustment(&mut conn, adjustment)
}

pub(crate) fn upsert_day_adjustments_range_on_conn(
    conn: &mut SqliteConnection,
    start_date: String,
    end_date: String,
    target_minutes: i32,
    note: Option<String>,
    skip_zero_target_days: bool,
) -> Result<Vec<DayAdjustment>, AppError> {
    if target_minutes < 0 {
        return Err(AppError::new("ERR_VALIDATION_FAILED"));
    }
    let start = NaiveDate::parse_from_str(start_date.trim(), "%Y-%m-%d")
        .map_err(|_| AppError::new("ERR_VALIDATION_FAILED"))?;
    let end = NaiveDate::parse_from_str(end_date.trim(), "%Y-%m-%d")
        .map_err(|_| AppError::new("ERR_VALIDATION_FAILED"))?;
    if end < start || (end - start).num_days() > 366 {
        return Err(AppError::new("ERR_VALIDATION_FAILED"));
    }

    let clean_note = note.map(|n| n.trim().to_string()).filter(|n| !n.is_empty());
    let is_multi_day = start < end;

    let mut zero_target_weekdays: HashMap<u32, bool> = HashMap::new();
    if is_multi_day && skip_zero_target_days {
        let settings = crate::domains::setting::repository::get_settings(conn)?;
        for i in 1..=7 {
            let key = format!("target_hours_{}", i);
            let default_hours = if i <= 5 { 8.0 } else { 0.0 };
            let val = settings
                .iter()
                .find(|s| s.key == key)
                .and_then(|s| s.value.replace(',', ".").parse::<f64>().ok())
                .unwrap_or(default_hours);
            zero_target_weekdays.insert(i, val <= 0.0);
        }
    }

    let mut batch = Vec::new();
    let mut current = start;
    while current <= end {
        let weekday = current.weekday().number_from_monday();
        let skip = is_multi_day
            && skip_zero_target_days
            && zero_target_weekdays.get(&weekday).copied().unwrap_or(false);
        if !skip {
            batch.push(DayAdjustment {
                id: Uuid::new_v4().to_string(),
                date: current.format("%Y-%m-%d").to_string(),
                target_minutes,
                note: clean_note.clone(),
            });
        }
        current += Duration::days(1);
    }

    repository::upsert_day_adjustments_batch(conn, batch)
}

pub fn upsert_day_adjustments_range(
    start_date: String,
    end_date: String,
    target_minutes: i32,
    note: Option<String>,
    skip_zero_target_days: bool,
) -> Result<Vec<DayAdjustment>, AppError> {
    let mut conn = db::establish_connection();
    upsert_day_adjustments_range_on_conn(
        &mut conn,
        start_date,
        end_date,
        target_minutes,
        note,
        skip_zero_target_days,
    )
}

pub fn delete_day_adjustment(date: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    repository::delete_day_adjustment(&mut conn, date.trim())
}
