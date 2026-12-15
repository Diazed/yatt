use chrono::{Duration, Local, NaiveDate, NaiveDateTime, TimeZone};
use diesel::SqliteConnection;
use crate::db;
use crate::error::AppError;
use super::super::models::{AdjacentTimeEntriesDto, TimelineEntryDto};
use super::super::repository;

pub fn get_timeline_entries(limit: i64) -> Result<Vec<TimelineEntryDto>, AppError> {
    let mut conn = db::establish_connection();
    repository::get_timeline_entries(&mut conn, limit)
}

pub(crate) fn local_day_utc_bounds_in_tz<Tz: TimeZone>(
    tz: &Tz,
    date: NaiveDate,
) -> (NaiveDateTime, NaiveDateTime) {
    let start_local = date.and_hms_opt(0, 0, 0).unwrap();
    let next_day_local = (date + Duration::days(1)).and_hms_opt(0, 0, 0).unwrap();

    let to_utc = |naive: NaiveDateTime| {
        tz.from_local_datetime(&naive)
            .earliest()
            .or_else(|| tz.from_local_datetime(&naive).latest())
            .map(|dt| dt.naive_utc())
            .unwrap_or(naive)
    };

    (to_utc(start_local), to_utc(next_day_local))
}

pub fn get_today_time_entries() -> Result<Vec<TimelineEntryDto>, AppError> {
    let mut conn = db::establish_connection();
    let today = Local::now().date_naive();
    let (start_of_day, end_of_day) = local_day_utc_bounds_in_tz(&Local, today);

    repository::get_today_time_entries(&mut conn, start_of_day, end_of_day)
}

pub fn get_time_entries_in_range(
    start: NaiveDateTime,
    end: NaiveDateTime,
) -> Result<Vec<TimelineEntryDto>, AppError> {
    let mut conn = db::establish_connection();
    repository::get_time_entries_in_range(&mut conn, start, end)
}

pub fn get_adjacent_time_entries_on_conn(
    conn: &mut SqliteConnection,
    entry_id: String,
) -> Result<AdjacentTimeEntriesDto, AppError> {
    repository::get_adjacent_time_entries(conn, &entry_id)
}

pub fn get_adjacent_time_entries(entry_id: String) -> Result<AdjacentTimeEntriesDto, AppError> {
    let mut conn = db::establish_connection();
    get_adjacent_time_entries_on_conn(&mut conn, entry_id)
}
