use chrono::{NaiveDateTime, Timelike, Utc};
use diesel::prelude::*;
use crate::domains::setting::repository as setting_repo;
use crate::domains::todo::models::TodoStatus;
use crate::error::AppError;
use crate::schema::{gitlab_connections, todo_statuses, todos};
use super::super::models::GitLabConnection;

#[derive(Debug, Clone, Queryable, Selectable)]
#[diesel(table_name = todos)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub(super) struct ExistingTodoRow {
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
    pub gitlab_iid: Option<i32>,
    pub gitlab_url: Option<String>,
    pub gitlab_state: Option<String>,
    pub gitlab_labels_json: Option<String>,
    pub gitlab_item_type: Option<String>,
    pub external_assigned_to_me: bool,
    pub external_assignee_name: Option<String>,
    pub local_completed_while_gitlab_open: bool,
    pub external_updated_at: Option<String>,
    pub external_comment_count: i32,
    pub has_unread_updates: bool,
    pub unread_reason: Option<String>,
    pub gitlab_confidential: bool,
}

#[derive(Debug, Insertable)]
#[diesel(table_name = todos)]
pub(super) struct NewSyncedTodo {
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
    pub gitlab_repo_id: Option<String>,
    pub gitlab_issue_id: Option<i32>,
    pub gitlab_iid: Option<i32>,
    pub gitlab_url: Option<String>,
    pub gitlab_state: Option<String>,
    pub gitlab_labels_json: Option<String>,
    pub gitlab_item_type: Option<String>,
    pub external_assigned_to_me: bool,
    pub external_assignee_name: Option<String>,
    pub local_completed_while_gitlab_open: bool,
    pub external_updated_at: Option<String>,
    pub external_comment_count: i32,
    pub has_unread_updates: bool,
    pub unread_reason: Option<String>,
    pub gitlab_confidential: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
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

pub(super) fn find_existing_gitlab_todo(
    conn: &mut SqliteConnection,
    repo_id: &str,
    item_id: i32,
    item_type: &str,
) -> Result<Option<ExistingTodoRow>, AppError> {
    let mut query = todos::table
        .filter(todos::gitlab_repo_id.eq(repo_id))
        .filter(todos::gitlab_issue_id.eq(item_id))
        .into_boxed();

    if item_type == "issue" {
        query = query.filter(
            todos::gitlab_item_type
                .is_null()
                .or(todos::gitlab_item_type.eq("issue")),
        );
    } else {
        query = query.filter(todos::gitlab_item_type.eq(Some(item_type)));
    }

    query
        .select(ExistingTodoRow::as_select())
        .first::<ExistingTodoRow>(conn)
        .optional()
        .map_err(Into::into)
}

pub(super) fn resolve_configured_status_id(
    conn: &mut SqliteConnection,
    statuses: &[TodoStatus],
    setting_key: &str,
    fallback_status_id: &str,
) -> String {
    setting_repo::get_setting_value(conn, setting_key)
        .map(|v| v.trim().to_string())
        .filter(|id| !id.is_empty() && statuses.iter().any(|s| s.id == *id))
        .unwrap_or_else(|| fallback_status_id.to_string())
}

pub(super) fn load_connection_identity(
    conn: &mut SqliteConnection,
    connection_id: &str,
) -> (Option<i32>, Option<String>) {
    gitlab_connections::table
        .filter(gitlab_connections::id.eq(connection_id))
        .select(GitLabConnection::as_select())
        .first::<GitLabConnection>(conn)
        .map(|c| (c.gitlab_user_id, c.username))
        .unwrap_or((None, None))
}
