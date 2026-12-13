use chrono::NaiveDateTime;
use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::{todo_statuses, todos};
use super::super::models::TodoStatus;

pub fn get_todo_statuses(conn: &mut SqliteConnection) -> Result<Vec<TodoStatus>, AppError> {
    todo_statuses::table
        .order((todo_statuses::sort_order.asc(), todo_statuses::id.asc()))
        .select(TodoStatus::as_select())
        .load(conn)
        .map_err(Into::into)
}

pub fn get_todo_status_by_id(
    conn: &mut SqliteConnection,
    id: &str,
) -> Result<TodoStatus, AppError> {
    todo_statuses::table
        .filter(todo_statuses::id.eq(id))
        .select(TodoStatus::as_select())
        .first(conn)
        .map_err(Into::into)
}

pub fn get_todo_status_by_role(
    conn: &mut SqliteConnection,
    role: &str,
) -> Result<TodoStatus, AppError> {
    todo_statuses::table
        .filter(todo_statuses::system_role.eq(Some(role)))
        .order(todo_statuses::sort_order.asc())
        .select(TodoStatus::as_select())
        .first(conn)
        .map_err(Into::into)
}

pub fn shift_statuses_from_sort_order(
    conn: &mut SqliteConnection,
    min_sort_order: i32,
    delta: i32,
) -> Result<(), AppError> {
    diesel::update(todo_statuses::table.filter(todo_statuses::sort_order.ge(min_sort_order)))
        .set(todo_statuses::sort_order.eq(todo_statuses::sort_order + delta))
        .execute(conn)
        .map(|_| ())
        .map_err(Into::into)
}

pub fn create_todo_status(
    conn: &mut SqliteConnection,
    new_status: TodoStatus,
) -> Result<TodoStatus, AppError> {
    diesel::insert_into(todo_statuses::table)
        .values(&new_status)
        .returning(TodoStatus::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn update_todo_status(
    conn: &mut SqliteConnection,
    id: &str,
    name: &str,
    color: Option<&str>,
    gitlab_labels_json: Option<&str>,
    jira_statuses_json: Option<&str>,
) -> Result<TodoStatus, AppError> {
    diesel::update(todo_statuses::table.filter(todo_statuses::id.eq(id)))
        .set((
            todo_statuses::name.eq(name),
            todo_statuses::color.eq(color),
            todo_statuses::gitlab_labels_json.eq(gitlab_labels_json),
            todo_statuses::jira_statuses_json.eq(jira_statuses_json),
        ))
        .returning(TodoStatus::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn set_todo_status_sort_order(
    conn: &mut SqliteConnection,
    id: &str,
    sort_order: i32,
) -> Result<(), AppError> {
    diesel::update(todo_statuses::table.filter(todo_statuses::id.eq(id)))
        .set(todo_statuses::sort_order.eq(sort_order))
        .execute(conn)
        .map(|_| ())
        .map_err(Into::into)
}

pub fn delete_todo_status_by_id(conn: &mut SqliteConnection, id: &str) -> Result<(), AppError> {
    diesel::delete(todo_statuses::table.filter(todo_statuses::id.eq(id)))
        .execute(conn)
        .map(|_| ())
        .map_err(Into::into)
}

pub fn move_all_todos_from_status_to_status(
    conn: &mut SqliteConnection,
    from_status_id: &str,
    to_status_id: &str,
    reset_gitlab_done_flag: bool,
    updated_at: NaiveDateTime,
) -> Result<(), AppError> {
    let target = todos::table.filter(todos::status_id.eq(from_status_id));
    if reset_gitlab_done_flag {
        diesel::update(target)
            .set((
                todos::status_id.eq(to_status_id),
                todos::local_completed_while_gitlab_open.eq(false),
                todos::updated_at.eq(updated_at),
            ))
            .execute(conn)?;
    } else {
        diesel::update(target)
            .set((
                todos::status_id.eq(to_status_id),
                todos::updated_at.eq(updated_at),
            ))
            .execute(conn)?;
    }
    Ok(())
}
