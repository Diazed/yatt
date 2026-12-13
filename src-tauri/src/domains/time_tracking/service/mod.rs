mod contiguous;
mod day_adjustment;
mod overtime;
mod pause;
mod split;
mod time_entry;
mod timeline;

#[cfg(test)]
mod tests;

use chrono::{DateTime, NaiveDateTime, Timelike, Utc};
use diesel::SqliteConnection;
use crate::domains::activity::repository as activity_repo;
use crate::error::AppError;
use super::models::TimeEntryTag;
use super::repository;

pub use contiguous::*;
pub use day_adjustment::*;
pub use overtime::*;
pub use pause::*;
pub use split::*;
pub use time_entry::*;
pub use timeline::*;

pub(crate) fn current_time() -> NaiveDateTime {
    Utc::now().naive_utc().with_nanosecond(0).unwrap()
}

pub fn parse_datetime_str(value: &str) -> Result<NaiveDateTime, AppError> {
    let trimmed = value.trim();
    if let Ok(dt) = NaiveDateTime::parse_from_str(trimmed, "%Y-%m-%dT%H:%M:%S%.f") {
        return Ok(dt);
    }
    if let Ok(dt) = NaiveDateTime::parse_from_str(trimmed, "%Y-%m-%d %H:%M:%S%.f") {
        return Ok(dt);
    }
    if let Ok(dt) = NaiveDateTime::parse_from_str(trimmed, "%Y-%m-%dT%H:%M") {
        return Ok(dt);
    }
    if let Ok(dt) = DateTime::parse_from_rfc3339(trimmed) {
        return Ok(dt.naive_utc());
    }
    Err(AppError::new("ERR_VALIDATION_FAILED"))
}

pub(crate) fn attach_default_activity_tags(
    conn: &mut SqliteConnection,
    time_entry_id: &str,
    activity_id: &str,
) {
    let default_tags = activity_repo::get_activity_tag_ids(conn, activity_id).unwrap_or_default();

    for tag_id in default_tags {
        let _ = repository::add_time_entry_tag(
            conn,
            TimeEntryTag {
                time_entry_id: time_entry_id.to_string(),
                tag_id,
            },
        );
    }
}
