mod comments;
mod commits;
mod completion;
mod content_sync;
mod direct_actions;
mod gitlab_media;
mod mapping_options;
mod metadata_sync;
mod status_sync;
mod worklog;

#[cfg(test)]
mod tests;

use chrono::{NaiveDateTime, Timelike, Utc};
use diesel::prelude::*;
use diesel::SqliteConnection;
use crate::db;
use crate::domains::gitlab::models::{GitLabConnection, GitLabRepo};
use crate::domains::gitlab::{keyring_store as gl_keyring, repository as gl_repo};
use crate::domains::jira::models::JiraConnection;
use crate::domains::jira::{keyring_store as jira_keyring, repository as jira_repo};
use crate::domains::setting::repository as setting_repo;
use crate::domains::todo::models::Todo;
use crate::error::AppError;
use crate::schema::todos;

pub use comments::{add_external_comment, get_external_comments, ExternalCommentDto};
pub use commits::{get_external_commits, ExternalCommitDto};
pub use completion::complete_external_todo;
pub use content_sync::{assign_external_todo_to_me, sync_todo_description_to_external};
pub use direct_actions::{
    get_jira_todo_transitions, get_todo_external_label_options, transition_jira_todo,
    update_todo_external_labels, JiraTransitionDto,
};
pub use gitlab_media::fetch_gitlab_image;
pub use mapping_options::{
    get_external_mapping_options, sync_all_integrations, ExternalMappingOptionsDto,
};
pub use metadata_sync::{
    sync_todo_due_date_to_external, sync_todo_estimate_to_external, sync_todo_priority_to_external,
};
pub use status_sync::sync_todo_status_to_external;
pub use worklog::log_external_worklog;

pub(super) const BIDI_SYNC_STATUS: &str = "sync_status";
pub(super) const BIDI_CLOSE_ON_COMPLETE: &str = "close_on_complete";
pub(super) const BIDI_SYNC_DUE_DATE: &str = "sync_due_date";
pub(super) const BIDI_ALLOW_COMMENTS: &str = "allow_comments";
pub(super) const BIDI_SYNC_PRIORITY: &str = "sync_priority";
pub(super) const BIDI_SYNC_ESTIMATE: &str = "sync_estimate";
pub(super) const BIDI_SYNC_WORKLOG: &str = "sync_worklog";
pub(super) const BIDI_SYNC_DESCRIPTION: &str = "sync_description";

pub(super) fn todo_provider(todo: &Todo) -> Option<&'static str> {
    if todo.gitlab_repo_id.is_some() && todo.gitlab_iid.is_some() {
        Some("gitlab")
    } else if todo.jira_project_id.is_some() && todo.jira_issue_key.is_some() {
        Some("jira")
    } else {
        None
    }
}

pub(super) fn is_bidi_enabled_for_todo_on_conn(
    conn: &mut SqliteConnection,
    todo: &Todo,
    suffix: &str,
) -> bool {
    let Some(provider) = todo_provider(todo) else {
        return false;
    };
    let provider_key = format!("{}_bidi_{}", provider, suffix);
    if let Some(val) = setting_repo::get_setting_value(conn, &provider_key) {
        return matches!(val.as_str(), "true" | "1");
    }
    let legacy_key = format!("integrations_bidi_{}", suffix);
    setting_repo::get_bool_setting(conn, &legacy_key, true)
}

pub(super) fn is_bidi_enabled_for_todo(todo: &Todo, suffix: &str) -> bool {
    let mut conn = db::establish_connection();
    is_bidi_enabled_for_todo_on_conn(&mut conn, todo, suffix)
}

pub(super) fn current_utc_timestamp() -> NaiveDateTime {
    Utc::now().naive_utc().with_nanosecond(0).unwrap()
}

pub(super) fn resolve_outbound_external_updated_at(server_updated_at: Option<&str>) -> String {
    server_updated_at
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| Utc::now().to_rfc3339())
}

pub(super) fn touch_external_updated_at(
    conn: &mut SqliteConnection,
    todo_id: &str,
    server_updated_at: Option<&str>,
) -> Result<(), AppError> {
    let ext_updated = resolve_outbound_external_updated_at(server_updated_at);
    diesel::update(todos::table.filter(todos::id.eq(todo_id)))
        .set((
            todos::external_updated_at.eq(Some(ext_updated)),
            todos::updated_at.eq(current_utc_timestamp()),
        ))
        .execute(conn)?;
    Ok(())
}

pub(super) fn load_gitlab_context(repo_id: &str) -> Result<(GitLabRepo, GitLabConnection, String), AppError> {
    let (repo, connection) = {
        let mut conn = db::establish_connection();
        let r = gl_repo::get_repo_by_id(&mut conn, repo_id)?;
        let c = gl_repo::get_connection_by_id(&mut conn, &r.connection_id)?;
        (r, c)
    };
    let token = gl_keyring::get_token(&connection.id)?;
    Ok((repo, connection, token))
}

pub(super) fn load_jira_context(jp_id: &str) -> Result<(JiraConnection, String), AppError> {
    let connection = {
        let mut conn = db::establish_connection();
        let jp = jira_repo::get_project_by_id(&mut conn, jp_id)?;
        jira_repo::get_connection_by_id(&mut conn, &jp.connection_id)?
    };
    let token = jira_keyring::get_token(&connection.id)?;
    Ok((connection, token))
}
