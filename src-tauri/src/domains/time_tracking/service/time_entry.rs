use diesel::SqliteConnection;
use uuid::Uuid;
use crate::db;
use crate::error::AppError;
use super::super::models::{TimeEntry, TimeEntryTag, TimelineEntryDto};
use super::super::repository;
use super::{attach_default_activity_tags, current_time, parse_datetime_str};

pub fn get_active_time_entry() -> Result<Option<TimeEntry>, AppError> {
    let mut conn = db::establish_connection();
    repository::get_active_time_entry(&mut conn)
}

pub fn get_active_timeline_entry() -> Result<Option<TimelineEntryDto>, AppError> {
    let mut conn = db::establish_connection();
    repository::get_active_timeline_entry(&mut conn)
}

pub fn get_time_entries(activity_id: String) -> Result<Vec<TimeEntry>, AppError> {
    let mut conn = db::establish_connection();
    repository::get_time_entries(&mut conn, &activity_id)
}

pub(crate) fn start_time_entry_on_conn(
    conn: &mut SqliteConnection,
    activity_id: String,
    todo_id: Option<String>,
    meeting_id: Option<String>,
) -> Result<TimeEntry, AppError> {
    let now = current_time();

    if let Ok(Some(active_entry)) = repository::get_active_time_entry(conn) {
        let _ = repository::stop_time_entry(conn, &active_entry.id, now);
    }

    let new_entry = TimeEntry {
        id: Uuid::new_v4().to_string(),
        activity_id,
        start_time: now,
        end_time: None,
        note: None,
        todo_id,
        meeting_id,
    };
    let entry = repository::create_time_entry(conn, new_entry)?;
    attach_default_activity_tags(conn, &entry.id, &entry.activity_id);

    Ok(entry)
}

pub fn start_time_entry(
    activity_id: String,
    todo_id: Option<String>,
    meeting_id: Option<String>,
) -> Result<TimeEntry, AppError> {
    let mut conn = db::establish_connection();
    start_time_entry_on_conn(&mut conn, activity_id, todo_id, meeting_id)
}

pub fn create_manual_time_entry_on_conn(
    conn: &mut SqliteConnection,
    activity_id: String,
    start_time: String,
    end_time: Option<String>,
    note: Option<String>,
    todo_id: Option<String>,
    meeting_id: Option<String>,
    tag_ids: Option<Vec<String>>,
) -> Result<TimeEntry, AppError> {
    let start_dt = parse_datetime_str(&start_time)?;
    let end_dt = match end_time {
        Some(ref s) => Some(parse_datetime_str(s)?),
        None => None,
    };

    if let Some(end) = end_dt {
        if end <= start_dt {
            return Err(AppError::new("ERR_VALIDATION_FAILED"));
        }
    }

    let new_entry = TimeEntry {
        id: Uuid::new_v4().to_string(),
        activity_id,
        start_time: start_dt,
        end_time: end_dt,
        note,
        todo_id,
        meeting_id,
    };
    let entry = repository::create_time_entry(conn, new_entry)?;

    match tag_ids {
        Some(ids) => {
            let mut seen = std::collections::HashSet::new();
            for tag_id in ids {
                if seen.insert(tag_id.clone()) {
                    let _ = repository::add_time_entry_tag(
                        conn,
                        TimeEntryTag {
                            time_entry_id: entry.id.clone(),
                            tag_id,
                        },
                    );
                }
            }
        }
        None => {
            attach_default_activity_tags(conn, &entry.id, &entry.activity_id);
        }
    }

    Ok(entry)
}

pub fn create_manual_time_entry(
    activity_id: String,
    start_time: String,
    end_time: Option<String>,
    note: Option<String>,
    todo_id: Option<String>,
    meeting_id: Option<String>,
    tag_ids: Option<Vec<String>>,
) -> Result<TimeEntry, AppError> {
    let mut conn = db::establish_connection();
    create_manual_time_entry_on_conn(
        &mut conn,
        activity_id,
        start_time,
        end_time,
        note,
        todo_id,
        meeting_id,
        tag_ids,
    )
}

pub fn stop_active_time_entry() -> Result<TimeEntry, AppError> {
    let mut conn = db::establish_connection();
    let now = current_time();

    let Some(active_entry) = repository::get_active_time_entry(&mut conn)? else {
        return Err(AppError::new("ERR_NO_ACTIVE_TIMER"));
    };

    repository::stop_time_entry(&mut conn, &active_entry.id, now)
}

pub fn update_time_entry_on_conn(
    conn: &mut SqliteConnection,
    id: String,
    activity_id: Option<String>,
    start_time: String,
    end_time: Option<String>,
    note: Option<String>,
    todo_id: Option<String>,
    meeting_id: Option<String>,
    update_links: bool,
) -> Result<TimeEntry, AppError> {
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

    repository::update_time_entry(
        conn,
        &id,
        repository::UpdateTimeEntryPatch {
            activity_id: activity_id.as_deref(),
            start_time: start_dt,
            end_time: end_dt,
            note: note.as_deref(),
            todo_id: todo_id.as_deref(),
            meeting_id: meeting_id.as_deref(),
            update_links,
        },
    )
}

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
    let mut conn = db::establish_connection();
    update_time_entry_on_conn(
        &mut conn,
        id,
        activity_id,
        start_time,
        end_time,
        note,
        todo_id,
        meeting_id,
        update_links.unwrap_or(false),
    )
}

pub fn update_time_entry_note(id: String, note: Option<String>) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    repository::update_time_entry_note(&mut conn, &id, note.as_deref())
}

pub fn delete_time_entry(id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    repository::delete_time_entry(&mut conn, &id)
}

pub fn add_time_entry_tag(time_entry_id: String, tag_id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    repository::add_time_entry_tag(
        &mut conn,
        TimeEntryTag {
            time_entry_id,
            tag_id,
        },
    )
}

pub fn remove_time_entry_tag(time_entry_id: String, tag_id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    repository::remove_time_entry_tag(&mut conn, &time_entry_id, &tag_id)
}
