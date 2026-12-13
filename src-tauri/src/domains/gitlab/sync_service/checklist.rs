use diesel::prelude::*;
use uuid::Uuid;
use crate::error::AppError;
use crate::schema::todo_checklist_items;

#[derive(Debug, Insertable)]
#[diesel(table_name = todo_checklist_items)]
struct NewChecklistItem {
    id: String,
    todo_id: String,
    title: String,
    is_checked: bool,
    sort_order: i32,
}

pub fn parse_markdown_checklist(description: &str) -> Vec<(String, bool)> {
    let mut items = Vec::new();
    let mut in_code_fence = false;

    for line in description.lines() {
        let trimmed = line.trim_start();

        if trimmed.starts_with("```") || trimmed.starts_with("~~~") {
            in_code_fence = !in_code_fence;
            continue;
        }
        if in_code_fence {
            continue;
        }

        let after_bullet = if let Some(rest) = trimmed.strip_prefix('-') {
            rest
        } else if let Some(rest) = trimmed.strip_prefix('*') {
            rest
        } else {
            continue;
        };

        if !after_bullet.starts_with(char::is_whitespace) {
            continue;
        }

        let after_bullet_trimmed = after_bullet.trim_start();
        let (is_checked, remainder) = if let Some(rest) = after_bullet_trimmed.strip_prefix("[ ]") {
            (false, rest)
        } else if let Some(rest) = after_bullet_trimmed
            .strip_prefix("[x]")
            .or_else(|| after_bullet_trimmed.strip_prefix("[X]"))
        {
            (true, rest)
        } else {
            continue;
        };

        if !remainder.starts_with(char::is_whitespace) {
            continue;
        }

        let title = remainder.trim();
        if !title.is_empty() {
            items.push((title.to_string(), is_checked));
        }
    }

    items
}

pub(super) fn insert_checklist_from_description(
    conn: &mut SqliteConnection,
    todo_id: &str,
    description: Option<&str>,
) -> Result<(), AppError> {
    let Some(desc) = description else {
        return Ok(());
    };
    let parsed_items = parse_markdown_checklist(desc);
    if parsed_items.is_empty() {
        return Ok(());
    }
    let checklist_rows: Vec<NewChecklistItem> = parsed_items
        .into_iter()
        .enumerate()
        .map(|(index, (title, is_checked))| NewChecklistItem {
            id: Uuid::new_v4().to_string(),
            todo_id: todo_id.to_string(),
            title,
            is_checked,
            sort_order: index as i32,
        })
        .collect();

    diesel::insert_into(todo_checklist_items::table)
        .values(&checklist_rows)
        .execute(conn)?;
    Ok(())
}
