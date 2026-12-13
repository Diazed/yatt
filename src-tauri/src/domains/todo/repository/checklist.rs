use diesel::dsl::max;
use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::todo_checklist_items;
use super::super::models::TodoChecklistItem;

pub fn get_checklist_item_by_id(
    conn: &mut SqliteConnection,
    id: &str,
) -> Result<TodoChecklistItem, AppError> {
    todo_checklist_items::table
        .filter(todo_checklist_items::id.eq(id))
        .select(TodoChecklistItem::as_select())
        .first(conn)
        .map_err(Into::into)
}

pub fn next_checklist_sort_order(
    conn: &mut SqliteConnection,
    todo_id: &str,
) -> Result<i32, AppError> {
    let current_max: Option<i32> = todo_checklist_items::table
        .filter(todo_checklist_items::todo_id.eq(todo_id))
        .select(max(todo_checklist_items::sort_order))
        .first(conn)?;
    Ok(current_max.map(|v| v + 1).unwrap_or(0))
}

pub fn create_checklist_item(
    conn: &mut SqliteConnection,
    new_item: TodoChecklistItem,
) -> Result<TodoChecklistItem, AppError> {
    diesel::insert_into(todo_checklist_items::table)
        .values(&new_item)
        .returning(TodoChecklistItem::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn update_checklist_item(
    conn: &mut SqliteConnection,
    id: &str,
    title: &str,
    is_checked: bool,
    sort_order: i32,
) -> Result<TodoChecklistItem, AppError> {
    diesel::update(todo_checklist_items::table.filter(todo_checklist_items::id.eq(id)))
        .set((
            todo_checklist_items::title.eq(title),
            todo_checklist_items::is_checked.eq(is_checked),
            todo_checklist_items::sort_order.eq(sort_order),
        ))
        .returning(TodoChecklistItem::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn delete_checklist_item_by_id(conn: &mut SqliteConnection, id: &str) -> Result<(), AppError> {
    diesel::delete(todo_checklist_items::table.filter(todo_checklist_items::id.eq(id)))
        .execute(conn)
        .map(|_| ())
        .map_err(Into::into)
}
