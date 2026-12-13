use diesel::{Connection, SqliteConnection};
use uuid::Uuid;
use crate::db;
use crate::error::AppError;
use super::super::models::{Pause, SplitSegment, TimeEntry, TimeEntryTag};
use super::super::repository;

pub fn split_time_entry_on_conn(
    conn: &mut SqliteConnection,
    entry_id: &str,
    segments: Vec<SplitSegment>,
) -> Result<(), AppError> {
    if segments.is_empty()
        || segments
            .iter()
            .any(|s| s.activity_id.trim().is_empty() || s.end_time <= s.start_time)
    {
        return Err(AppError::new("ERR_VALIDATION_FAILED"));
    }

    let original_entry = repository::get_time_entry_by_id(conn, entry_id)?;

    conn.transaction::<_, AppError, _>(|conn| {
        for segment in segments {
            let new_entry_id = Uuid::new_v4().to_string();
            let new_entry = TimeEntry {
                id: new_entry_id.clone(),
                activity_id: segment.activity_id,
                start_time: segment.start_time,
                end_time: Some(segment.end_time),
                note: original_entry.note.clone(),
                todo_id: segment.todo_id,
                meeting_id: segment.meeting_id.or_else(|| original_entry.meeting_id.clone()),
            };

            repository::create_time_entry(conn, new_entry)?;

            for tag_id in segment.tag_ids {
                let _ = repository::add_time_entry_tag(
                    conn,
                    TimeEntryTag {
                        time_entry_id: new_entry_id.clone(),
                        tag_id,
                    },
                );
            }

            for pause in segment.pauses {
                repository::create_pause(
                    conn,
                    Pause {
                        id: Uuid::new_v4().to_string(),
                        time_entry_id: new_entry_id.clone(),
                        start_time: pause.start_time,
                        end_time: pause.end_time,
                        counts_as_work: pause.counts_as_work,
                    },
                )?;
            }
        }

        repository::delete_time_entry(conn, entry_id)?;
        Ok(())
    })
}

pub fn split_time_entry(entry_id: String, segments: Vec<SplitSegment>) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    split_time_entry_on_conn(&mut conn, &entry_id, segments)
}
