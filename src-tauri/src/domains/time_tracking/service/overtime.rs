use std::collections::HashMap;
use chrono::{Datelike, Local, NaiveDate, Utc};
use diesel::SqliteConnection;
use crate::db;
use crate::error::AppError;
use super::super::models::DayAdjustment;
use super::super::repository;
use super::current_time;

pub fn get_overtime_balance_on_conn(conn: &mut SqliteConnection) -> Result<i64, AppError> {
    let all_entries = repository::get_all_time_entries(conn)?;
    let all_adjustments = repository::get_all_day_adjustments(conn)?;

    if all_entries.is_empty() && all_adjustments.is_empty() {
        return Ok(0);
    }

    let all_pauses = repository::get_all_pauses(conn)?;
    let settings = crate::domains::setting::repository::get_settings(conn)?;
    let mut target_minutes_map: HashMap<u32, i64> = HashMap::new();
    for i in 1..=7 {
        let key = format!("target_hours_{}", i);
        let default_hours = if i <= 5 { 8.0 } else { 0.0 };
        let val = settings
            .iter()
            .find(|s| s.key == key)
            .and_then(|s| s.value.replace(',', ".").parse::<f64>().ok())
            .map(|h| h.max(0.0))
            .unwrap_or(default_hours);
        target_minutes_map.insert(i, (val * 60.0).round() as i64);
    }

    let mut daily_work_seconds: HashMap<NaiveDate, i64> = HashMap::new();
    let now = Utc::now().naive_utc();

    for entry in &all_entries {
        let date = entry.start_time.and_utc().with_timezone(&Local).date_naive();
        let end = entry.end_time.unwrap_or(now);
        let duration = (end - entry.start_time).num_seconds().max(0);
        *daily_work_seconds.entry(date).or_insert(0) += duration;
    }

    for pause in &all_pauses {
        if pause.counts_as_work {
            continue;
        }
        if let Some(entry) = all_entries.iter().find(|e| e.id == pause.time_entry_id) {
            let date = entry.start_time.and_utc().with_timezone(&Local).date_naive();
            let entry_end = entry.end_time.unwrap_or(now);
            let p_start = pause.start_time.max(entry.start_time);
            let p_end = pause.end_time.unwrap_or(entry_end).min(entry_end);
            let duration = (p_end - p_start).num_seconds().max(0);
            *daily_work_seconds.entry(date).or_insert(0) -= duration;
        }
    }

    let mut adjustments_by_date: HashMap<NaiveDate, &DayAdjustment> = HashMap::new();
    for adj in &all_adjustments {
        if let Ok(date) = NaiveDate::parse_from_str(&adj.date, "%Y-%m-%d") {
            adjustments_by_date.insert(date, adj);
            daily_work_seconds.entry(date).or_insert(0);
        }
    }

    let mut total_overtime: i64 = 0;
    for (date, worked_seconds) in daily_work_seconds {
        let weekday = date.weekday().number_from_monday();
        let default_minutes = if weekday <= 5 { 480 } else { 0 };
        let base_target_minutes = target_minutes_map
            .get(&weekday)
            .copied()
            .unwrap_or(default_minutes);
        let effective_target_seconds = match adjustments_by_date.get(&date) {
            Some(adj) => i64::from(adj.target_minutes) * 60,
            None => base_target_minutes * 60,
        };
        total_overtime += worked_seconds - effective_target_seconds;
    }

    Ok(total_overtime)
}

pub fn get_overtime_balance() -> Result<i64, AppError> {
    let mut conn = db::establish_connection();
    get_overtime_balance_on_conn(&mut conn)
}

pub fn calculate_tracked_seconds_for_todos(
    conn: &mut SqliteConnection,
    todo_ids: &[String],
) -> Result<HashMap<String, i64>, String> {
    if todo_ids.is_empty() {
        return Ok(HashMap::new());
    }

    let mut totals: HashMap<String, i64> = todo_ids.iter().map(|id| (id.clone(), 0)).collect();
    let entries = repository::get_time_entries_for_todos(conn, todo_ids)
        .map_err(|e| e.code)?;

    if entries.is_empty() {
        return Ok(totals);
    }

    let entry_ids: Vec<String> = entries.iter().map(|e| e.id.clone()).collect();
    let entry_pauses = repository::get_pauses_for_entries(conn, &entry_ids)
        .map_err(|e| e.code)?;
    let now = current_time();

    for entry in entries {
        let Some(ref tid) = entry.todo_id else {
            continue;
        };

        let entry_end = entry.end_time.unwrap_or(now);
        let gross_seconds = (entry_end - entry.start_time).num_seconds().max(0);

        let pause_seconds: i64 = entry_pauses
            .iter()
            .filter(|p| p.time_entry_id == entry.id && !p.counts_as_work)
            .map(|p| {
                let p_end = p.end_time.unwrap_or(entry_end);
                (p_end - p.start_time).num_seconds().max(0)
            })
            .sum();

        let net_seconds = (gross_seconds - pause_seconds).max(0);
        *totals.entry(tid.clone()).or_insert(0) += net_seconds;
    }

    Ok(totals)
}
