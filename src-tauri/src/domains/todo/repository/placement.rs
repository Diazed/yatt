use chrono::NaiveDateTime;
use diesel::dsl::max;
use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::todos;
use super::super::models::Todo;

pub fn next_todo_sort_order_for_status(
    conn: &mut SqliteConnection,
    status_id: &str,
) -> Result<i32, AppError> {
    let current_max: Option<i32> = todos::table
        .filter(todos::status_id.eq(status_id))
        .select(max(todos::sort_order))
        .first(conn)?;
    Ok(current_max.map(|v| v + 1).unwrap_or(0))
}

pub fn shift_todos_in_status_from(
    conn: &mut SqliteConnection,
    status_id: &str,
    exclude_todo_id: &str,
    min_sort_order: i32,
    delta: i32,
) -> Result<(), AppError> {
    diesel::update(
        todos::table
            .filter(todos::status_id.eq(status_id))
            .filter(todos::id.ne(exclude_todo_id))
            .filter(todos::sort_order.ge(min_sort_order)),
    )
    .set(todos::sort_order.eq(todos::sort_order + delta))
    .execute(conn)
    .map(|_| ())
    .map_err(Into::into)
}

pub fn shift_todos_in_status_range(
    conn: &mut SqliteConnection,
    status_id: &str,
    exclude_todo_id: &str,
    min_inclusive: i32,
    max_inclusive: i32,
    delta: i32,
) -> Result<(), AppError> {
    diesel::update(
        todos::table
            .filter(todos::status_id.eq(status_id))
            .filter(todos::id.ne(exclude_todo_id))
            .filter(todos::sort_order.ge(min_inclusive))
            .filter(todos::sort_order.le(max_inclusive)),
    )
    .set(todos::sort_order.eq(todos::sort_order + delta))
    .execute(conn)
    .map(|_| ())
    .map_err(Into::into)
}

pub fn update_todo_placement(
    conn: &mut SqliteConnection,
    id: &str,
    status_id: &str,
    sort_order: i32,
    local_completed_while_gitlab_open: bool,
    updated_at: NaiveDateTime,
) -> Result<Todo, AppError> {
    diesel::update(todos::table.filter(todos::id.eq(id)))
        .set((
            todos::status_id.eq(status_id),
            todos::sort_order.eq(sort_order),
            todos::local_completed_while_gitlab_open.eq(local_completed_while_gitlab_open),
            todos::updated_at.eq(updated_at),
        ))
        .returning(Todo::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn update_todo_project_and_activity(
    conn: &mut SqliteConnection,
    id: &str,
    project_id: Option<&str>,
    activity_id: Option<&str>,
    updated_at: NaiveDateTime,
) -> Result<Todo, AppError> {
    diesel::update(todos::table.filter(todos::id.eq(id)))
        .set((
            todos::project_id.eq(project_id),
            todos::activity_id.eq(activity_id),
            todos::updated_at.eq(updated_at),
        ))
        .returning(Todo::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}
