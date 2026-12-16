use std::sync::OnceLock;
use diesel::prelude::*;
use crate::db;
use crate::domains::gitlab::{client as gl_client, sync_service as gl_sync};
use crate::domains::jira::{client as jira_client, sync_service as jira_sync};
use crate::domains::todo::models::TodoDto;
use crate::domains::todo::repository as todo_repo;
use crate::error::AppError;
use crate::schema::todos;
use super::{
    current_utc_timestamp, is_bidi_enabled_for_todo, load_gitlab_context, load_jira_context,
    resolve_outbound_external_updated_at, BIDI_SYNC_WORKLOG,
};

static WORKLOG_LOCK: OnceLock<tauri::async_runtime::Mutex<()>> = OnceLock::new();

pub(super) fn compute_effective_worklog_seconds(
    requested_seconds: i32,
    tracked_seconds: i64,
    external_logged_seconds: i32,
) -> i32 {
    if requested_seconds <= 0 {
        return 0;
    }
    let unlogged = (tracked_seconds - external_logged_seconds as i64).max(0) as i32;
    requested_seconds.min(unlogged)
}

pub async fn log_external_worklog(
    todo_id: &str,
    seconds: i32,
    comment: Option<String>,
) -> Result<TodoDto, AppError> {
    if seconds <= 0 {
        return Err(AppError::new("Die zu buchende Zeit muss größer als 0 sein."));
    }

    let _guard = WORKLOG_LOCK
        .get_or_init(|| tauri::async_runtime::Mutex::new(()))
        .lock()
        .await;

    let (todo, current_dto) = {
        let mut conn = db::establish_connection();
        let t = todo_repo::get_todo_by_id(&mut conn, todo_id)?;
        let dto = todo_repo::get_todo_dto(&mut conn, todo_id)?;
        (t, dto)
    };
    if !is_bidi_enabled_for_todo(&todo, BIDI_SYNC_WORKLOG) {
        return Err(AppError::new(
            "Das Buchen von Zeiten ans Ticket ist in den Einstellungen deaktiviert.",
        ));
    }

    let effective_seconds = compute_effective_worklog_seconds(
        seconds,
        current_dto.tracked_seconds,
        current_dto.external_logged_seconds,
    );
    if effective_seconds <= 0 {
        return Ok(current_dto);
    }

    if let (Some(repo_id), Some(iid)) = (todo.gitlab_repo_id.as_deref(), todo.gitlab_iid) {
        let (repo, connection, token) = load_gitlab_context(repo_id)?;
        gl_client::add_spent_time(
            &connection.base_url,
            &token,
            connection.allow_insecure,
            repo.gitlab_project_id,
            iid,
            todo.gitlab_item_type.as_deref() == Some("merge_request"),
            effective_seconds,
            comment.as_deref(),
        )
        .await?;

        {
            let mut conn = db::establish_connection();
            diesel::update(todos::table.filter(todos::id.eq(todo_id)))
                .set((
                    todos::external_logged_seconds
                        .eq(todo.external_logged_seconds + effective_seconds),
                    todos::external_updated_at
                        .eq(Some(resolve_outbound_external_updated_at(None))),
                    todos::updated_at.eq(current_utc_timestamp()),
                ))
                .execute(&mut conn)?;
        }
        let _ = gl_sync::sync_single_repo(repo_id).await;
        let mut conn = db::establish_connection();
        return todo_repo::get_todo_dto(&mut conn, todo_id);
    }

    if let (Some(jp_id), Some(issue_key)) = (
        todo.jira_project_id.as_deref(),
        todo.jira_issue_key.as_deref(),
    ) {
        let (connection, token) = load_jira_context(jp_id)?;
        jira_client::add_worklog(
            &connection.base_url,
            &connection.auth_type,
            connection.email.as_deref(),
            &token,
            connection.allow_insecure,
            issue_key,
            effective_seconds,
            comment.as_deref(),
        )
        .await?;

        {
            let mut conn = db::establish_connection();
            diesel::update(todos::table.filter(todos::id.eq(todo_id)))
                .set((
                    todos::external_logged_seconds
                        .eq(todo.external_logged_seconds + effective_seconds),
                    todos::external_updated_at
                        .eq(Some(resolve_outbound_external_updated_at(None))),
                    todos::updated_at.eq(current_utc_timestamp()),
                ))
                .execute(&mut conn)?;
        }
        let _ = jira_sync::sync_single_project(jp_id).await;
        let mut conn = db::establish_connection();
        return todo_repo::get_todo_dto(&mut conn, todo_id);
    }

    Err(AppError::new(
        "Dieses Todo ist weder mit GitLab noch mit Jira verknüpft.",
    ))
}
