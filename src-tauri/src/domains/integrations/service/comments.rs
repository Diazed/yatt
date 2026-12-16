use diesel::prelude::*;
use serde::{Deserialize, Serialize};
use crate::db;
use crate::domains::gitlab::client as gl_client;
use crate::domains::jira::client as jira_client;
use crate::domains::todo::models::Todo;
use crate::domains::todo::repository as todo_repo;
use crate::error::AppError;
use crate::schema::todos;
use super::{
    is_bidi_enabled_for_todo, load_gitlab_context, load_jira_context,
    resolve_outbound_external_updated_at, BIDI_ALLOW_COMMENTS,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExternalCommentDto {
    pub id: String,
    pub author_name: String,
    pub body: String,
    pub created_at: String,
    pub updated_at: Option<String>,
    pub internal: bool,
}

pub(super) async fn post_comment_for_todo(
    todo: &Todo,
    comment: &str,
    internal: bool,
) -> Result<(), AppError> {
    if let (Some(repo_id), Some(iid)) = (todo.gitlab_repo_id.as_deref(), todo.gitlab_iid) {
        let (repo, connection, token) = load_gitlab_context(repo_id)?;
        if todo.gitlab_item_type.as_deref() == Some("merge_request") {
            gl_client::add_merge_request_note(
                &connection.base_url,
                &token,
                connection.allow_insecure,
                repo.gitlab_project_id,
                iid,
                comment,
                internal,
            )
            .await?;
        } else {
            gl_client::add_issue_note(
                &connection.base_url,
                &token,
                connection.allow_insecure,
                repo.gitlab_project_id,
                iid,
                comment,
                internal,
            )
            .await?;
        }
        return Ok(());
    }

    if let (Some(jp_id), Some(issue_key)) = (
        todo.jira_project_id.as_deref(),
        todo.jira_issue_key.as_deref(),
    ) {
        let (connection, token) = load_jira_context(jp_id)?;
        jira_client::add_comment(
            &connection.base_url,
            &connection.auth_type,
            connection.email.as_deref(),
            &token,
            connection.allow_insecure,
            issue_key,
            comment,
        )
        .await?;
        return Ok(());
    }

    Err(AppError::new(
        "Dieses Todo ist weder mit GitLab noch mit Jira verknüpft.",
    ))
}

fn sync_comment_count_and_mark_read(todo_id: &str, count: usize) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    diesel::update(todos::table.filter(todos::id.eq(todo_id)))
        .set((
            todos::external_comment_count.eq(count as i32),
            todos::has_unread_updates.eq(false),
            todos::unread_reason.eq(None::<String>),
        ))
        .execute(&mut conn)?;
    Ok(())
}

pub async fn get_external_comments(todo_id: &str) -> Result<Vec<ExternalCommentDto>, AppError> {
    let todo = {
        let mut conn = db::establish_connection();
        todo_repo::get_todo_by_id(&mut conn, todo_id)?
    };

    if let (Some(repo_id), Some(iid)) = (todo.gitlab_repo_id.as_deref(), todo.gitlab_iid) {
        let (repo, connection, token) = load_gitlab_context(repo_id)?;
        let notes = if todo.gitlab_item_type.as_deref() == Some("merge_request") {
            gl_client::fetch_merge_request_notes(
                &connection.base_url,
                &token,
                connection.allow_insecure,
                repo.gitlab_project_id,
                iid,
            )
            .await?
        } else {
            gl_client::fetch_issue_notes(
                &connection.base_url,
                &token,
                connection.allow_insecure,
                repo.gitlab_project_id,
                iid,
            )
            .await?
        };
        let result: Vec<ExternalCommentDto> = notes
            .into_iter()
            .map(|n| {
                let author_name = n
                    .author
                    .as_ref()
                    .and_then(|u| u.name.as_deref().filter(|s| !s.trim().is_empty()))
                    .map(str::to_string)
                    .or_else(|| n.author.as_ref().map(|u| format!("@{}", u.username)))
                    .unwrap_or_else(|| "Unbekannt".to_string());
                ExternalCommentDto {
                    id: n.id.to_string(),
                    author_name,
                    body: n.body,
                    created_at: n.created_at,
                    updated_at: n.updated_at,
                    internal: n.internal || n.confidential,
                }
            })
            .collect();
        sync_comment_count_and_mark_read(todo_id, result.len())?;
        return Ok(result);
    }

    if let (Some(jp_id), Some(issue_key)) = (
        todo.jira_project_id.as_deref(),
        todo.jira_issue_key.as_deref(),
    ) {
        let (connection, token) = load_jira_context(jp_id)?;
        let comments = jira_client::fetch_comments(
            &connection.base_url,
            &connection.auth_type,
            connection.email.as_deref(),
            &token,
            connection.allow_insecure,
            issue_key,
        )
        .await?;
        let result: Vec<ExternalCommentDto> = comments
            .into_iter()
            .map(|c| ExternalCommentDto {
                id: c.id,
                author_name: c.author_name,
                body: c.body,
                created_at: c.created_at,
                updated_at: c.updated_at,
                internal: false,
            })
            .collect();
        sync_comment_count_and_mark_read(todo_id, result.len())?;
        return Ok(result);
    }

    Ok(Vec::new())
}

pub async fn add_external_comment(
    todo_id: &str,
    comment: &str,
    internal: bool,
) -> Result<(), AppError> {
    let trimmed = comment.trim();
    if trimmed.is_empty() {
        return Err(AppError::new("Der Kommentar darf nicht leer sein."));
    }

    let todo = {
        let mut conn = db::establish_connection();
        todo_repo::get_todo_by_id(&mut conn, todo_id)?
    };
    if !is_bidi_enabled_for_todo(&todo, BIDI_ALLOW_COMMENTS) {
        return Err(AppError::new(
            "Das Senden von Kommentaren ist in den Einstellungen deaktiviert.",
        ));
    }
    let effective_internal = if todo.gitlab_confidential {
        false
    } else {
        internal
    };
    post_comment_for_todo(&todo, trimmed, effective_internal).await?;

    let mut conn = db::establish_connection();
    diesel::update(todos::table.filter(todos::id.eq(todo_id)))
        .set((
            todos::external_comment_count.eq(todos::external_comment_count + 1),
            todos::external_updated_at.eq(Some(resolve_outbound_external_updated_at(None))),
        ))
        .execute(&mut conn)?;
    Ok(())
}
