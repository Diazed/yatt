use diesel::SqliteConnection;
use uuid::Uuid;
use crate::db;
use crate::error::AppError;
use super::super::models::Pause;
use super::super::repository;
use super::{current_time, parse_datetime_str};

pub fn start_pause_on_conn(
    conn: &mut SqliteConnection,
    time_entry_id: String,
    counts_as_work: Option<bool>,
) -> Result<Pause, AppError> {
    if let Some(existing) = repository::get_open_pause_for_entry(conn, &time_entry_id)? {
        return Ok(existing);
    }

    let new_pause = Pause {
        id: Uuid::new_v4().to_string(),
        time_entry_id,
        start_time: current_time(),
        end_time: None,
        counts_as_work: counts_as_work.unwrap_or(false),
    };
    repository::create_pause(conn, new_pause)
}

pub fn start_pause(time_entry_id: String, counts_as_work: Option<bool>) -> Result<Pause, AppError> {
    let mut conn = db::establish_connection();
    start_pause_on_conn(&mut conn, time_entry_id, counts_as_work)
}

pub fn stop_pause(id: String) -> Result<Pause, AppError> {
    let mut conn = db::establish_connection();
    let now = current_time();
    repository::stop_pause(&mut conn, &id, now)
}

pub fn update_pause_on_conn(
    conn: &mut SqliteConnection,
    id: &str,
    start_time: String,
    end_time: Option<String>,
    counts_as_work: Option<bool>,
) -> Result<Pause, AppError> {
    let start_dt = parse_datetime_str(&start_time)?;
    let end_dt = match end_time {
        Some(ref t) => Some(parse_datetime_str(t)?),
        None => None,
    };

    if let Some(end) = end_dt {
        if end <= start_dt {
            return Err(AppError::new("ERR_VALIDATION_FAILED"));
        }
    }

    repository::update_pause(conn, id, start_dt, end_dt, counts_as_work)
}

pub fn update_pause(
    id: String,
    start_time: String,
    end_time: Option<String>,
    counts_as_work: Option<bool>,
) -> Result<Pause, AppError> {
    let mut conn = db::establish_connection();
    update_pause_on_conn(&mut conn, &id, start_time, end_time, counts_as_work)
}

pub fn create_pause_on_conn(
    conn: &mut SqliteConnection,
    time_entry_id: String,
    start_time: String,
    end_time: Option<String>,
    counts_as_work: Option<bool>,
) -> Result<Pause, AppError> {
    let start_dt = parse_datetime_str(&start_time)?;
    let end_dt = match end_time {
        Some(ref t) => Some(parse_datetime_str(t)?),
        None => None,
    };

    if let Some(end) = end_dt {
        if end <= start_dt {
            return Err(AppError::new("ERR_VALIDATION_FAILED"));
        }
    }

    let new_pause = Pause {
        id: Uuid::new_v4().to_string(),
        time_entry_id,
        start_time: start_dt,
        end_time: end_dt,
        counts_as_work: counts_as_work.unwrap_or(false),
    };
    repository::create_pause(conn, new_pause)
}

pub fn create_pause(
    time_entry_id: String,
    start_time: String,
    end_time: Option<String>,
    counts_as_work: Option<bool>,
) -> Result<Pause, AppError> {
    let mut conn = db::establish_connection();
    create_pause_on_conn(&mut conn, time_entry_id, start_time, end_time, counts_as_work)
}

pub fn delete_pause(id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    repository::delete_pause(&mut conn, &id)
}
