use diesel::{Connection, SqliteConnection};
use crate::db;
use crate::domains::time_tracking::service::current_time;
use crate::error::AppError;
use super::super::models::TodoDto;
use super::super::repository;
use super::external_mapping::compute_local_completed_while_gitlab_open;
use super::timer::seamlessly_continue_activity_timer_if_running_on_todo;

pub fn move_todo_on_conn(
    conn: &mut SqliteConnection,
    id: String,
    target_status_id: String,
    new_sort_order: i32,
) -> Result<TodoDto, AppError> {
    conn.transaction::<(), AppError, _>(|conn| {
        let existing = repository::get_todo_by_id(conn, &id)?;
        let previous_status = repository::get_todo_status_by_id(conn, &existing.status_id)?;
        let target_status = repository::get_todo_status_by_id(conn, &target_status_id)?;

        if existing.status_id == target_status_id {
            if new_sort_order < existing.sort_order {
                repository::shift_todos_in_status_range(
                    conn,
                    &target_status_id,
                    &id,
                    new_sort_order,
                    existing.sort_order - 1,
                    1,
                )?;
            } else if new_sort_order > existing.sort_order {
                repository::shift_todos_in_status_range(
                    conn,
                    &target_status_id,
                    &id,
                    existing.sort_order + 1,
                    new_sort_order,
                    -1,
                )?;
            }
        } else {
            repository::shift_todos_in_status_from(
                conn,
                &target_status_id,
                &id,
                new_sort_order,
                1,
            )?;
        }

        let local_completed_flag = compute_local_completed_while_gitlab_open(
            &existing,
            &previous_status,
            &target_status,
        );
        let now = current_time();

        repository::update_todo_placement(
            conn,
            &id,
            &target_status_id,
            new_sort_order,
            local_completed_flag,
            now,
        )?;

        if target_status.system_role.as_deref() == Some("done") {
            seamlessly_continue_activity_timer_if_running_on_todo(conn, &id, now)?;
        }

        Ok(())
    })?;

    repository::get_todo_dto(conn, &id)
}

pub fn move_todo(
    id: String,
    target_status_id: String,
    new_sort_order: i32,
) -> Result<TodoDto, AppError> {
    let mut conn = db::establish_connection();
    move_todo_on_conn(&mut conn, id, target_status_id, new_sort_order)
}

pub fn assign_todo_activity_on_conn(
    conn: &mut SqliteConnection,
    id: String,
    project_id: String,
    activity_id: String,
) -> Result<TodoDto, AppError> {
    let now = current_time();
    repository::update_todo_project_and_activity(
        conn,
        &id,
        Some(&project_id),
        Some(&activity_id),
        now,
    )?;
    repository::get_todo_dto(conn, &id)
}

pub fn assign_todo_activity(
    id: String,
    project_id: String,
    activity_id: String,
) -> Result<TodoDto, AppError> {
    let mut conn = db::establish_connection();
    assign_todo_activity_on_conn(&mut conn, id, project_id, activity_id)
}
