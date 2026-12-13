use diesel::{Connection, SqliteConnection};
use uuid::Uuid;
use crate::db;
use crate::domains::time_tracking::service::current_time;
use crate::error::AppError;
use super::super::models::TodoChecklistItem;
use super::super::repository;

pub fn add_todo_checklist_item_on_conn(
    conn: &mut SqliteConnection,
    todo_id: String,
    title: String,
) -> Result<TodoChecklistItem, AppError> {
    conn.transaction(|conn| {
        let _todo = repository::get_todo_by_id(conn, &todo_id)?;
        let sort_order = repository::next_checklist_sort_order(conn, &todo_id)?;
        let item = repository::create_checklist_item(
            conn,
            TodoChecklistItem {
                id: Uuid::new_v4().to_string(),
                todo_id: todo_id.clone(),
                title,
                is_checked: false,
                sort_order,
            },
        )?;
        repository::touch_todo_updated_at(conn, &todo_id, current_time())?;
        Ok(item)
    })
}

pub fn add_todo_checklist_item(
    todo_id: String,
    title: String,
) -> Result<TodoChecklistItem, AppError> {
    let mut conn = db::establish_connection();
    add_todo_checklist_item_on_conn(&mut conn, todo_id, title)
}

pub fn update_todo_checklist_item_on_conn(
    conn: &mut SqliteConnection,
    id: String,
    title: Option<String>,
    is_checked: Option<bool>,
    sort_order: Option<i32>,
) -> Result<TodoChecklistItem, AppError> {
    conn.transaction(|conn| {
        let existing = repository::get_checklist_item_by_id(conn, &id)?;
        let next_title = title.unwrap_or(existing.title);
        let next_checked = is_checked.unwrap_or(existing.is_checked);
        let next_order = sort_order.unwrap_or(existing.sort_order);

        let updated = repository::update_checklist_item(
            conn,
            &id,
            &next_title,
            next_checked,
            next_order,
        )?;
        repository::touch_todo_updated_at(conn, &existing.todo_id, current_time())?;
        Ok(updated)
    })
}

pub fn update_todo_checklist_item(
    id: String,
    title: Option<String>,
    is_checked: Option<bool>,
    sort_order: Option<i32>,
) -> Result<TodoChecklistItem, AppError> {
    let mut conn = db::establish_connection();
    update_todo_checklist_item_on_conn(&mut conn, id, title, is_checked, sort_order)
}

pub fn delete_todo_checklist_item_on_conn(
    conn: &mut SqliteConnection,
    id: String,
) -> Result<(), AppError> {
    conn.transaction(|conn| {
        if let Ok(existing) = repository::get_checklist_item_by_id(conn, &id) {
            repository::delete_checklist_item_by_id(conn, &id)?;
            repository::touch_todo_updated_at(conn, &existing.todo_id, current_time())?;
        } else {
            repository::delete_checklist_item_by_id(conn, &id)?;
        }
        Ok(())
    })
}

pub fn delete_todo_checklist_item(id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    delete_todo_checklist_item_on_conn(&mut conn, id)
}
