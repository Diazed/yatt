use chrono::NaiveDateTime;
use diesel::{Connection, SqliteConnection};
use uuid::Uuid;
use crate::db;
use crate::domains::time_tracking::models::{TimeEntry, TimelineEntryDto};
use crate::domains::time_tracking::repository as time_tracking_repo;
use crate::domains::time_tracking::service::{attach_default_activity_tags, current_time};
use crate::error::AppError;
use super::super::repository;

fn start_entry_at(
    conn: &mut SqliteConnection,
    activity_id: String,
    todo_id: Option<String>,
    now: NaiveDateTime,
) -> Result<TimeEntry, AppError> {
    if let Some(active_entry) = time_tracking_repo::get_active_time_entry(conn)? {
        time_tracking_repo::stop_time_entry(conn, &active_entry.id, now)?;
    }

    let new_entry = TimeEntry {
        id: Uuid::new_v4().to_string(),
        activity_id,
        start_time: now,
        end_time: None,
        note: None,
        todo_id,
        meeting_id: None,
    };
    let created = time_tracking_repo::create_time_entry(conn, new_entry)?;
    attach_default_activity_tags(conn, &created.id, &created.activity_id);
    Ok(created)
}

pub(super) fn seamlessly_continue_activity_timer_if_running_on_todo(
    conn: &mut SqliteConnection,
    todo_id: &str,
    now: NaiveDateTime,
) -> Result<bool, AppError> {
    let Some(active_entry) = time_tracking_repo::get_active_time_entry(conn)? else {
        return Ok(false);
    };

    if active_entry.todo_id.as_deref() != Some(todo_id) {
        return Ok(false);
    }

    time_tracking_repo::stop_time_entry(conn, &active_entry.id, now)?;
    let continuation = TimeEntry {
        id: Uuid::new_v4().to_string(),
        activity_id: active_entry.activity_id,
        start_time: now,
        end_time: None,
        note: None,
        todo_id: None,
        meeting_id: None,
    };
    let created = time_tracking_repo::create_time_entry(conn, continuation)?;
    attach_default_activity_tags(conn, &created.id, &created.activity_id);
    Ok(true)
}

pub fn start_todo_timer_on_conn(
    conn: &mut SqliteConnection,
    todo_id: String,
    project_id: Option<String>,
    activity_id: Option<String>,
) -> Result<TimelineEntryDto, AppError> {
    let now = current_time();
    let todo = repository::get_todo_by_id(conn, &todo_id)?;

    let final_activity_id = activity_id.clone().or_else(|| todo.activity_id.clone());
    let mut final_project_id = project_id.clone().or_else(|| todo.project_id.clone());
    if final_project_id.is_none() {
        if let Some(ref aid) = final_activity_id {
            final_project_id = repository::get_activity_project_id(conn, aid)?;
        }
    }

    if project_id.is_some() || activity_id.is_some() || final_project_id != todo.project_id {
        repository::update_todo_project_and_activity(
            conn,
            &todo.id,
            final_project_id.as_deref(),
            final_activity_id.as_deref(),
            now,
        )?;
    }

    let Some(resolved_activity_id) = final_activity_id else {
        return Err(AppError::new("NO_ACTIVITY_ASSIGNED"));
    };

    conn.transaction::<TimelineEntryDto, AppError, _>(|conn| {
        let current_status = repository::get_todo_status_by_id(conn, &todo.status_id)?;
        if current_status.system_role.as_deref() == Some("todo") {
            let in_progress = repository::get_todo_status_by_role(conn, "in_progress")?;
            let next_order = repository::next_todo_sort_order_for_status(conn, &in_progress.id)?;
            repository::update_todo_placement(
                conn,
                &todo.id,
                &in_progress.id,
                next_order,
                todo.local_completed_while_gitlab_open,
                now,
            )?;
        }

        start_entry_at(conn, resolved_activity_id, Some(todo.id.clone()), now)?;

        time_tracking_repo::get_active_timeline_entry(conn)?
            .ok_or_else(|| AppError::new("ERR_INTERNAL_SERVER_ERROR"))
    })
}

pub fn start_todo_timer(
    todo_id: String,
    project_id: Option<String>,
    activity_id: Option<String>,
) -> Result<TimelineEntryDto, AppError> {
    let mut conn = db::establish_connection();
    start_todo_timer_on_conn(&mut conn, todo_id, project_id, activity_id)
}
