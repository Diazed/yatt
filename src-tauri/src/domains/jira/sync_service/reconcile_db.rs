use std::collections::HashSet;
use chrono::{NaiveDateTime, Timelike, Utc};
use diesel::prelude::*;
use uuid::Uuid;
use crate::domains::gitlab::sync_service::parse_markdown_checklist;
use crate::domains::todo::models::TodoStatus;
use crate::domains::todo::service::match_status_for_jira_status;
use crate::error::AppError;
use crate::schema::{jira_connections, todo_checklist_items, todo_statuses, todos};
use super::super::models::JiraConnection;

#[derive(Debug, Clone, Queryable, Selectable)]
#[diesel(table_name = todos)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub(super) struct ExistingJiraTodoRow {
    pub id: String,
    pub project_id: Option<String>,
    pub activity_id: Option<String>,
    pub status_id: String,
    pub title: String,
    pub description: Option<String>,
    pub priority: Option<String>,
    pub due_date: Option<String>,
    pub estimated_seconds: Option<i32>,
    pub external_logged_seconds: i32,
    pub jira_issue_key: Option<String>,
    pub jira_url: Option<String>,
    pub jira_state: Option<String>,
    pub jira_status_category: Option<String>,
    pub jira_labels_json: Option<String>,
    pub external_assigned_to_me: bool,
    pub external_assignee_name: Option<String>,
    pub local_completed_while_gitlab_open: bool,
    pub external_updated_at: Option<String>,
    pub external_comment_count: i32,
    pub has_unread_updates: bool,
    pub unread_reason: Option<String>,
}

#[derive(Debug, Insertable)]
#[diesel(table_name = todos)]
pub(super) struct NewSyncedJiraTodo {
    pub id: String,
    pub project_id: Option<String>,
    pub activity_id: Option<String>,
    pub status_id: String,
    pub title: String,
    pub description: Option<String>,
    pub priority: Option<String>,
    pub due_date: Option<String>,
    pub estimated_seconds: Option<i32>,
    pub external_logged_seconds: i32,
    pub sort_order: i32,
    pub jira_project_id: Option<String>,
    pub jira_issue_id: Option<String>,
    pub jira_issue_key: Option<String>,
    pub jira_url: Option<String>,
    pub jira_state: Option<String>,
    pub jira_status_category: Option<String>,
    pub jira_labels_json: Option<String>,
    pub external_assigned_to_me: bool,
    pub external_assignee_name: Option<String>,
    pub local_completed_while_gitlab_open: bool,
    pub external_updated_at: Option<String>,
    pub external_comment_count: i32,
    pub has_unread_updates: bool,
    pub unread_reason: Option<String>,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}

#[derive(Debug, Insertable)]
#[diesel(table_name = todo_checklist_items)]
struct NewChecklistItem {
    id: String,
    todo_id: String,
    title: String,
    is_checked: bool,
    sort_order: i32,
}

pub(super) fn current_utc_timestamp() -> NaiveDateTime {
    Utc::now().naive_utc().with_nanosecond(0).unwrap()
}

pub(super) fn resolve_status_id_by_role(
    conn: &mut SqliteConnection,
    role: &str,
) -> Result<String, AppError> {
    todo_statuses::table
        .filter(todo_statuses::system_role.eq(role))
        .select(todo_statuses::id)
        .first::<String>(conn)
        .map_err(|_| {
            AppError::new(&format!(
                "System-Todo-Status mit Rolle '{}' wurde in der Datenbank nicht gefunden.",
                role
            ))
        })
}

pub(super) fn next_todo_sort_order(
    conn: &mut SqliteConnection,
    status_id: &str,
) -> Result<i32, AppError> {
    let max_order: Option<i32> = todos::table
        .filter(todos::status_id.eq(status_id))
        .select(diesel::dsl::max(todos::sort_order))
        .first(conn)?;
    Ok(max_order.map(|m| m + 1).unwrap_or(0))
}

pub(super) fn load_connection_account_id(
    conn: &mut SqliteConnection,
    connection_id: &str,
) -> Option<String> {
    jira_connections::table
        .filter(jira_connections::id.eq(connection_id))
        .select(JiraConnection::as_select())
        .first::<JiraConnection>(conn)
        .ok()
        .and_then(|c| c.account_id)
}

pub(super) fn insert_checklist_from_description(
    conn: &mut SqliteConnection,
    todo_id: &str,
    description: Option<&str>,
) -> Result<(), AppError> {
    let Some(description) = description else {
        return Ok(());
    };
    let parsed = parse_markdown_checklist(description);
    if parsed.is_empty() {
        return Ok(());
    }
    let rows: Vec<NewChecklistItem> = parsed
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
        .values(&rows)
        .execute(conn)?;
    Ok(())
}

pub(super) fn reapply_remaining_local_mappings(
    conn: &mut SqliteConnection,
    jira_project_id: &str,
    processed_ids: &HashSet<String>,
    statuses: &[TodoStatus],
    now: NaiveDateTime,
) -> Result<usize, AppError> {
    type LocalJiraTodoRow = (String, String, Option<String>, Option<String>, bool);
    let remaining_local: Vec<LocalJiraTodoRow> = todos::table
        .filter(todos::jira_project_id.eq(jira_project_id))
        .select((
            todos::id,
            todos::status_id,
            todos::jira_issue_id,
            todos::jira_state,
            todos::local_completed_while_gitlab_open,
        ))
        .load(conn)?;

    let mut updated = 0usize;
    for (todo_id, current_status_id, issue_id, jira_state, local_completed) in remaining_local {
        if local_completed || issue_id.as_deref().is_some_and(|id| processed_ids.contains(id)) {
            continue;
        }
        if let Some(state_name) = jira_state.as_deref() {
            if let Some(mapped_id) = match_status_for_jira_status(statuses, state_name) {
                if mapped_id != current_status_id {
                    let next_order = next_todo_sort_order(conn, &mapped_id)?;
                    diesel::update(todos::table.filter(todos::id.eq(&todo_id)))
                        .set((
                            todos::status_id.eq(&mapped_id),
                            todos::sort_order.eq(next_order),
                            todos::updated_at.eq(now),
                        ))
                        .execute(conn)?;
                    updated += 1;
                }
            }
        }
    }
    Ok(updated)
}
