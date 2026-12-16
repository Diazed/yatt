use diesel::prelude::*;
use crate::db;
use crate::domains::gitlab::client as gl_client;
use crate::domains::jira::client as jira_client;
use crate::domains::todo::models::TodoDto;
use crate::domains::todo::repository as todo_repo;
use crate::error::AppError;
use crate::schema::todos;
use super::{
    current_utc_timestamp, is_bidi_enabled_for_todo, load_gitlab_context, load_jira_context,
    touch_external_updated_at, BIDI_SYNC_DESCRIPTION,
};

pub async fn sync_todo_description_to_external(
    todo_id: &str,
    description: Option<String>,
) -> Result<TodoDto, AppError> {
    let todo = {
        let mut conn = db::establish_connection();
        todo_repo::get_todo_by_id(&mut conn, todo_id)?
    };
    if !is_bidi_enabled_for_todo(&todo, BIDI_SYNC_DESCRIPTION) {
        let mut conn = db::establish_connection();
        return todo_repo::get_todo_dto(&mut conn, todo_id);
    }

    if let (Some(repo_id), Some(iid)) = (todo.gitlab_repo_id.as_deref(), todo.gitlab_iid) {
        let (repo, connection, token) = load_gitlab_context(repo_id)?;
        let updated_at = gl_client::update_description(
            &connection.base_url,
            &token,
            connection.allow_insecure,
            repo.gitlab_project_id,
            iid,
            todo.gitlab_item_type.as_deref() == Some("merge_request"),
            description.as_deref(),
        )
        .await?;
        let mut conn = db::establish_connection();
        touch_external_updated_at(&mut conn, todo_id, updated_at.as_deref())?;
    } else if let (Some(jp_id), Some(issue_key)) = (
        todo.jira_project_id.as_deref(),
        todo.jira_issue_key.as_deref(),
    ) {
        let (connection, token) = load_jira_context(jp_id)?;
        jira_client::update_issue_description(
            &connection.base_url,
            &connection.auth_type,
            connection.email.as_deref(),
            &token,
            connection.allow_insecure,
            issue_key,
            description.as_deref(),
        )
        .await?;
        let mut conn = db::establish_connection();
        touch_external_updated_at(&mut conn, todo_id, None)?;
    }

    let mut conn = db::establish_connection();
    todo_repo::get_todo_dto(&mut conn, todo_id)
}

pub async fn assign_external_todo_to_me(todo_id: &str) -> Result<TodoDto, AppError> {
    let todo = {
        let mut conn = db::establish_connection();
        todo_repo::get_todo_by_id(&mut conn, todo_id)?
    };

    if let (Some(repo_id), Some(iid)) = (todo.gitlab_repo_id.as_deref(), todo.gitlab_iid) {
        let (repo, connection, token) = load_gitlab_context(repo_id)?;
        let user_id = connection.gitlab_user_id.ok_or_else(|| {
            AppError::new("GitLab-Benutzer-ID fehlt. Bitte Verbindung in den Einstellungen neu testen.")
        })?;
        let updated_at = gl_client::assign_to_user(
            &connection.base_url,
            &token,
            connection.allow_insecure,
            repo.gitlab_project_id,
            iid,
            todo.gitlab_item_type.as_deref() == Some("merge_request"),
            user_id,
        )
        .await?;

        let display_name = connection.username.map(|u| format!("@{}", u));
        let mut conn = db::establish_connection();
        diesel::update(todos::table.filter(todos::id.eq(todo_id)))
            .set((
                todos::external_assigned_to_me.eq(true),
                todos::external_assignee_name.eq(display_name),
                todos::updated_at.eq(current_utc_timestamp()),
            ))
            .execute(&mut conn)?;
        touch_external_updated_at(&mut conn, todo_id, updated_at.as_deref())?;
        return todo_repo::get_todo_dto(&mut conn, todo_id);
    }

    if let (Some(jp_id), Some(issue_key)) = (
        todo.jira_project_id.as_deref(),
        todo.jira_issue_key.as_deref(),
    ) {
        let (connection, token) = load_jira_context(jp_id)?;
        let account_id = connection.account_id.as_deref().ok_or_else(|| {
            AppError::new("Jira-Account-ID fehlt. Bitte Verbindung in den Einstellungen neu testen.")
        })?;
        jira_client::assign_issue(
            &connection.base_url,
            &connection.auth_type,
            connection.email.as_deref(),
            &token,
            connection.allow_insecure,
            issue_key,
            account_id,
        )
        .await?;

        let mut conn = db::establish_connection();
        diesel::update(todos::table.filter(todos::id.eq(todo_id)))
            .set((
                todos::external_assigned_to_me.eq(true),
                todos::external_assignee_name.eq(connection.display_name),
                todos::updated_at.eq(current_utc_timestamp()),
            ))
            .execute(&mut conn)?;
        touch_external_updated_at(&mut conn, todo_id, None)?;
        return todo_repo::get_todo_dto(&mut conn, todo_id);
    }

    Err(AppError::new(
        "Dieses Todo ist weder mit GitLab noch mit Jira verknüpft.",
    ))
}
