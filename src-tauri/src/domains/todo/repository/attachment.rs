use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::todo_attachments;
use super::super::models::TodoAttachment;

pub fn get_todo_attachments(
    conn: &mut SqliteConnection,
    todo_id: &str,
) -> Result<Vec<TodoAttachment>, AppError> {
    todo_attachments::table
        .filter(todo_attachments::todo_id.eq(todo_id))
        .order(todo_attachments::created_at.asc())
        .load::<TodoAttachment>(conn)
        .map_err(AppError::from)
}

pub fn get_todo_attachment_by_id(
    conn: &mut SqliteConnection,
    id: &str,
) -> Result<TodoAttachment, AppError> {
    todo_attachments::table
        .filter(todo_attachments::id.eq(id))
        .first::<TodoAttachment>(conn)
        .map_err(AppError::from)
}

pub fn create_todo_attachment(
    conn: &mut SqliteConnection,
    item: TodoAttachment,
) -> Result<TodoAttachment, AppError> {
    diesel::insert_into(todo_attachments::table)
        .values(&item)
        .execute(conn)?;
    Ok(item)
}

pub fn delete_todo_attachment_by_id(
    conn: &mut SqliteConnection,
    id: &str,
) -> Result<(), AppError> {
    diesel::delete(todo_attachments::table.filter(todo_attachments::id.eq(id))).execute(conn)?;
    Ok(())
}
