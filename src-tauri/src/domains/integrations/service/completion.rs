use diesel::prelude::*;
use crate::db;
use crate::domains::gitlab::client as gl_client;
use crate::domains::jira::client as jira_client;
use crate::domains::todo::models::{parse_auto_apply_values, TodoDto};
use crate::domains::todo::{repository as todo_repo, service as todo_service};
use crate::error::AppError;
use crate::schema::todos;
use super::comments::post_comment_for_todo;
use super::status_sync::{select_jira_transition, sync_todo_status_to_external};
use super::{
    current_utc_timestamp, is_bidi_enabled_for_todo, load_gitlab_context, load_jira_context,
    resolve_outbound_external_updated_at, BIDI_ALLOW_COMMENTS, BIDI_CLOSE_ON_COMPLETE,
    BIDI_SYNC_STATUS,
};

pub async fn complete_external_todo(
    todo_id: &str,
    close_externally: bool,
    comment: Option<String>,
) -> Result<TodoDto, AppError> {
    let (todo, done_status) = {
        let mut conn = db::establish_connection();
        let t = todo_repo::get_todo_by_id(&mut conn, todo_id)?;
        let done = todo_repo::get_todo_status_by_role(&mut conn, "done")?;
        (t, done)
    };

    if let Some(clean_comment) = comment.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
        if is_bidi_enabled_for_todo(&todo, BIDI_ALLOW_COMMENTS) {
            post_comment_for_todo(&todo, clean_comment, false).await?;
        }
    }

    let mut closed_gitlab: Option<Option<String>> = None;
    let mut closed_jira: Option<(String, String)> = None;

    if close_externally && is_bidi_enabled_for_todo(&todo, BIDI_CLOSE_ON_COMPLETE) {
        if let (Some(repo_id), Some(iid)) = (todo.gitlab_repo_id.as_deref(), todo.gitlab_iid) {
            if todo.status_id != done_status.id && is_bidi_enabled_for_todo(&todo, BIDI_SYNC_STATUS)
            {
                sync_todo_status_to_external(todo_id, &todo.status_id, &done_status.id).await?;
            }
            let (repo, connection, token) = load_gitlab_context(repo_id)?;
            let updated_at = if todo.gitlab_item_type.as_deref() == Some("merge_request") {
                gl_client::close_merge_request(
                    &connection.base_url,
                    &token,
                    connection.allow_insecure,
                    repo.gitlab_project_id,
                    iid,
                )
                .await?
                .updated_at
            } else {
                gl_client::close_issue(
                    &connection.base_url,
                    &token,
                    connection.allow_insecure,
                    repo.gitlab_project_id,
                    iid,
                )
                .await?
                .updated_at
            };
            closed_gitlab = Some(updated_at);
        } else if let (Some(jp_id), Some(issue_key)) = (
            todo.jira_project_id.as_deref(),
            todo.jira_issue_key.as_deref(),
        ) {
            let (connection, token) = load_jira_context(jp_id)?;
            let transitions = jira_client::get_transitions(
                &connection.base_url,
                &connection.auth_type,
                connection.email.as_deref(),
                &token,
                connection.allow_insecure,
                issue_key,
            )
            .await?;

            let done_jira_statuses =
                parse_auto_apply_values(done_status.jira_statuses_json.as_deref());
            let done_tr = select_jira_transition(&transitions, &done_jira_statuses, true)
                .ok_or_else(|| {
                    AppError::new(
                        "Kein passender Jira-Übergang zum Abschließen des Tickets gefunden.",
                    )
                })?;

            jira_client::transition_issue(
                &connection.base_url,
                &connection.auth_type,
                connection.email.as_deref(),
                &token,
                connection.allow_insecure,
                issue_key,
                &done_tr.id,
            )
            .await?;
            closed_jira = Some((done_tr.to.name.clone(), "done".to_string()));
        }
    }

    let mut conn = db::establish_connection();
    todo_service::move_todo_on_conn(&mut conn, todo_id.to_string(), done_status.id, 0)?;

    if let Some(gitlab_updated_at) = closed_gitlab {
        diesel::update(todos::table.filter(todos::id.eq(todo_id)))
            .set((
                todos::gitlab_state.eq(Some("closed")),
                todos::local_completed_while_gitlab_open.eq(false),
                todos::external_updated_at.eq(Some(resolve_outbound_external_updated_at(
                    gitlab_updated_at.as_deref(),
                ))),
                todos::updated_at.eq(current_utc_timestamp()),
            ))
            .execute(&mut conn)?;
    } else if let Some((state_name, cat)) = closed_jira {
        diesel::update(todos::table.filter(todos::id.eq(todo_id)))
            .set((
                todos::jira_state.eq(Some(state_name)),
                todos::jira_status_category.eq(Some(cat)),
                todos::local_completed_while_gitlab_open.eq(false),
                todos::external_updated_at.eq(Some(resolve_outbound_external_updated_at(None))),
                todos::updated_at.eq(current_utc_timestamp()),
            ))
            .execute(&mut conn)?;
    }

    todo_repo::get_todo_dto(&mut conn, todo_id)
}
