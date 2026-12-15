use diesel::{Connection, SqliteConnection};
use uuid::Uuid;
use crate::db;
use crate::error::AppError;
use super::super::models::{GapAction, Pause, TimeEntry, TimeEntryTag};
use super::super::repository;

pub fn process_contiguous_entries_on_conn(
    conn: &mut SqliteConnection,
    entry_ids: Vec<String>,
    gap_actions: Vec<GapAction>,
) -> Result<(), AppError> {
    let entries = repository::get_time_entries_by_ids_ordered(conn, &entry_ids)?;
    if entries.is_empty() {
        return Ok(());
    }

    conn.transaction::<_, AppError, _>(|conn| {
        let mut current_entry = entries[0].clone();

        for i in 0..(entries.len() - 1) {
            let next_entry = entries[i + 1].clone();
            let gap = gap_actions.iter().find(|g| g.gap_index == i);
            let action = gap.map(|g| g.action.as_str()).unwrap_or("keep");
            let activity_id_opt = gap.and_then(|g| g.activity_id.clone());

            if action == "work" || action == "pause" {
                merge_next_entry(conn, &mut current_entry, &next_entry, action == "pause")?;
            } else {
                repository::update_time_entry_merge_fields(
                    conn,
                    &current_entry.id,
                    current_entry.end_time,
                    current_entry.note.as_deref(),
                    current_entry.todo_id.as_deref(),
                    current_entry.meeting_id.as_deref(),
                )?;

                if action == "activity" || action == "task" {
                    if let (Some(aid), Some(c_end)) = (activity_id_opt, current_entry.end_time) {
                        repository::create_time_entry(
                            conn,
                            TimeEntry {
                                id: Uuid::new_v4().to_string(),
                                activity_id: aid,
                                start_time: c_end,
                                end_time: Some(next_entry.start_time),
                                note: None,
                                todo_id: None,
                                meeting_id: None,
                            },
                        )?;
                    }
                }

                current_entry = next_entry;
            }
        }

        repository::update_time_entry_merge_fields(
            conn,
            &current_entry.id,
            current_entry.end_time,
            current_entry.note.as_deref(),
            current_entry.todo_id.as_deref(),
            current_entry.meeting_id.as_deref(),
        )?;

        Ok(())
    })
}

fn merge_next_entry(
    conn: &mut SqliteConnection,
    current_entry: &mut TimeEntry,
    next_entry: &TimeEntry,
    insert_gap_pause: bool,
) -> Result<(), AppError> {
    repository::reassign_pauses(conn, &next_entry.id, &current_entry.id)?;

    let next_tags = repository::get_time_entry_tags(conn, &next_entry.id)?;
    for tag in next_tags {
        let _ = repository::add_time_entry_tag(
            conn,
            TimeEntryTag {
                time_entry_id: current_entry.id.clone(),
                tag_id: tag.tag_id,
            },
        );
    }
    repository::delete_time_entry_tags_for_entry(conn, &next_entry.id)?;

    if let Some(n_note) = &next_entry.note {
        let new_note = match &current_entry.note {
            Some(c_note) => format!("{}\n{}", c_note, n_note),
            None => n_note.to_string(),
        };
        current_entry.note = Some(new_note);
    }

    if current_entry.todo_id.is_none() {
        current_entry.todo_id = next_entry.todo_id.clone();
    }

    if current_entry.meeting_id.is_none() {
        current_entry.meeting_id = next_entry.meeting_id.clone();
    }

    if insert_gap_pause {
        if let Some(c_end) = current_entry.end_time {
            repository::create_pause(
                conn,
                Pause {
                    id: Uuid::new_v4().to_string(),
                    time_entry_id: current_entry.id.clone(),
                    start_time: c_end,
                    end_time: Some(next_entry.start_time),
                    counts_as_work: false,
                },
            )?;
        }
    }

    current_entry.end_time = next_entry.end_time;
    repository::delete_time_entry_row(conn, &next_entry.id)?;
    Ok(())
}

pub fn process_contiguous_entries(
    entry_ids: Vec<String>,
    gap_actions: Vec<GapAction>,
) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    process_contiguous_entries_on_conn(&mut conn, entry_ids, gap_actions)
}
