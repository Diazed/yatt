use std::collections::HashSet;
use chrono::NaiveDateTime;
use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::{activities, time_entries, todo_checklist_items, todo_tags, todos};
use super::super::models::{Todo, TodoTag};

pub fn get_todo_by_id(conn: &mut SqliteConnection, id: &str) -> Result<Todo, AppError> {
    todos::table
        .filter(todos::id.eq(id))
        .select(Todo::as_select())
        .first(conn)
        .map_err(Into::into)
}

pub fn get_activity_project_id(
    conn: &mut SqliteConnection,
    activity_id: &str,
) -> Result<Option<String>, AppError> {
    activities::table
        .filter(activities::id.eq(activity_id))
        .select(activities::project_id)
        .first::<String>(conn)
        .optional()
        .map_err(Into::into)
}

pub fn create_todo(conn: &mut SqliteConnection, new_todo: Todo) -> Result<Todo, AppError> {
    diesel::insert_into(todos::table)
        .values(&new_todo)
        .returning(Todo::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

#[allow(clippy::too_many_arguments)]
pub fn update_todo_row(
    conn: &mut SqliteConnection,
    id: &str,
    title: &str,
    description: Option<&str>,
    project_id: Option<&str>,
    activity_id: Option<&str>,
    status_id: &str,
    priority: Option<&str>,
    due_date: Option<&str>,
    estimated_seconds: Option<i32>,
    local_completed_while_gitlab_open: bool,
    updated_at: NaiveDateTime,
) -> Result<Todo, AppError> {
    diesel::update(todos::table.filter(todos::id.eq(id)))
        .set((
            todos::title.eq(title),
            todos::description.eq(description),
            todos::project_id.eq(project_id),
            todos::activity_id.eq(activity_id),
            todos::status_id.eq(status_id),
            todos::priority.eq(priority),
            todos::due_date.eq(due_date),
            todos::estimated_seconds.eq(estimated_seconds),
            todos::local_completed_while_gitlab_open.eq(local_completed_while_gitlab_open),
            todos::updated_at.eq(updated_at),
        ))
        .returning(Todo::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn touch_todo_updated_at(
    conn: &mut SqliteConnection,
    id: &str,
    updated_at: NaiveDateTime,
) -> Result<(), AppError> {
    diesel::update(todos::table.filter(todos::id.eq(id)))
        .set(todos::updated_at.eq(updated_at))
        .execute(conn)
        .map(|_| ())
        .map_err(Into::into)
}

pub fn clear_todo_unread_updates(conn: &mut SqliteConnection, id: &str) -> Result<(), AppError> {
    diesel::update(todos::table.filter(todos::id.eq(id)))
        .set((
            todos::has_unread_updates.eq(false),
            todos::unread_reason.eq(None::<String>),
        ))
        .execute(conn)
        .map(|_| ())
        .map_err(Into::into)
}

pub fn replace_todo_tags(
    conn: &mut SqliteConnection,
    todo_id: &str,
    tag_ids: &[String],
) -> Result<(), AppError> {
    diesel::delete(todo_tags::table.filter(todo_tags::todo_id.eq(todo_id))).execute(conn)?;

    let mut seen = HashSet::new();
    for tag_id in tag_ids {
        if seen.insert(tag_id.as_str()) {
            diesel::insert_into(todo_tags::table)
                .values(&TodoTag {
                    todo_id: todo_id.to_string(),
                    tag_id: tag_id.clone(),
                })
                .execute(conn)?;
        }
    }
    Ok(())
}

pub fn delete_todo_by_id(conn: &mut SqliteConnection, id: &str) -> Result<(), AppError> {
    conn.transaction(|conn| {
        diesel::update(time_entries::table.filter(time_entries::todo_id.eq(Some(id))))
            .set(time_entries::todo_id.eq(None::<String>))
            .execute(conn)?;
        diesel::delete(todo_checklist_items::table.filter(todo_checklist_items::todo_id.eq(id)))
            .execute(conn)?;
        diesel::delete(todo_tags::table.filter(todo_tags::todo_id.eq(id))).execute(conn)?;
        diesel::delete(todos::table.filter(todos::id.eq(id))).execute(conn)?;
        Ok(())
    })
}

pub fn query_todos(
    conn: &mut SqliteConnection,
    project_id: Option<&str>,
    exclude_status_ids: &[String],
) -> Result<Vec<Todo>, AppError> {
    let mut query = todos::table.into_boxed();

    if let Some(pid) = project_id {
        query = query.filter(todos::project_id.eq(pid));
    }

    if !exclude_status_ids.is_empty() {
        query = query.filter(todos::status_id.ne_all(exclude_status_ids));
    }

    query
        .order((todos::sort_order.asc(), todos::created_at.desc()))
        .select(Todo::as_select())
        .load::<Todo>(conn)
        .map_err(Into::into)
}
