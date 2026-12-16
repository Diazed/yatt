use diesel::prelude::*;
use crate::db;
use crate::domains::gitlab::client as gl_client;
use crate::domains::jira::client as jira_client;
use crate::domains::todo::models::{parse_json_string_vec, TodoDto};
use crate::domains::todo::repository as todo_repo;
use crate::error::AppError;
use crate::schema::todos;
use super::{
    current_utc_timestamp, is_bidi_enabled_for_todo, load_gitlab_context, load_jira_context,
    resolve_outbound_external_updated_at, touch_external_updated_at, BIDI_SYNC_DUE_DATE,
    BIDI_SYNC_ESTIMATE, BIDI_SYNC_PRIORITY,
};

pub async fn sync_todo_priority_to_external(
    todo_id: &str,
    priority: Option<String>,
) -> Result<TodoDto, AppError> {
    let todo = {
        let mut conn = db::establish_connection();
        todo_repo::get_todo_by_id(&mut conn, todo_id)?
    };
    if !is_bidi_enabled_for_todo(&todo, BIDI_SYNC_PRIORITY) {
        let mut conn = db::establish_connection();
        return todo_repo::get_todo_dto(&mut conn, todo_id);
    }

    if let (Some(repo_id), Some(iid)) = (todo.gitlab_repo_id.as_deref(), todo.gitlab_iid) {
        let existing_labels = parse_json_string_vec(todo.gitlab_labels_json.as_deref());
        let remove_labels: Vec<String> = existing_labels
            .iter()
            .filter(|lbl| {
                let low = lbl.trim().to_lowercase();
                low.starts_with("priority::") || low.starts_with("prio::")
            })
            .cloned()
            .collect();
        let add_labels: Vec<String> = priority
            .as_deref()
            .filter(|p| !p.trim().is_empty())
            .map(|p| vec![format!("priority::{}", p.trim())])
            .unwrap_or_default();

        if !add_labels.is_empty() || !remove_labels.is_empty() {
            let (repo, connection, token) = load_gitlab_context(repo_id)?;
            let (updated_labels, updated_at) =
                if todo.gitlab_item_type.as_deref() == Some("merge_request") {
                    let mr = gl_client::update_merge_request_labels(
                        &connection.base_url,
                        &token,
                        connection.allow_insecure,
                        repo.gitlab_project_id,
                        iid,
                        &add_labels,
                        &remove_labels,
                    )
                    .await?;
                    (mr.labels, mr.updated_at)
                } else {
                    let issue = gl_client::update_issue_labels(
                        &connection.base_url,
                        &token,
                        connection.allow_insecure,
                        repo.gitlab_project_id,
                        iid,
                        &add_labels,
                        &remove_labels,
                    )
                    .await?;
                    (issue.labels, issue.updated_at)
                };
            let labels_json =
                serde_json::to_string(&updated_labels).unwrap_or_else(|_| "[]".to_string());
            let mut conn = db::establish_connection();
            diesel::update(todos::table.filter(todos::id.eq(todo_id)))
                .set((
                    todos::gitlab_labels_json.eq(Some(labels_json)),
                    todos::external_updated_at.eq(Some(resolve_outbound_external_updated_at(
                        updated_at.as_deref(),
                    ))),
                    todos::updated_at.eq(current_utc_timestamp()),
                ))
                .execute(&mut conn)?;
        }
    } else if let (Some(jp_id), Some(issue_key), Some(prio)) = (
        todo.jira_project_id.as_deref(),
        todo.jira_issue_key.as_deref(),
        priority.as_deref().filter(|s| !s.trim().is_empty()),
    ) {
        let (connection, token) = load_jira_context(jp_id)?;
        jira_client::update_issue_priority(
            &connection.base_url,
            &connection.auth_type,
            connection.email.as_deref(),
            &token,
            connection.allow_insecure,
            issue_key,
            prio,
        )
        .await?;
        let mut conn = db::establish_connection();
        touch_external_updated_at(&mut conn, todo_id, None)?;
    }

    let mut conn = db::establish_connection();
    todo_repo::get_todo_dto(&mut conn, todo_id)
}

pub async fn sync_todo_estimate_to_external(
    todo_id: &str,
    estimated_seconds: Option<i32>,
) -> Result<TodoDto, AppError> {
    let todo = {
        let mut conn = db::establish_connection();
        todo_repo::get_todo_by_id(&mut conn, todo_id)?
    };
    if !is_bidi_enabled_for_todo(&todo, BIDI_SYNC_ESTIMATE) {
        let mut conn = db::establish_connection();
        return todo_repo::get_todo_dto(&mut conn, todo_id);
    }

    if let (Some(repo_id), Some(iid)) = (todo.gitlab_repo_id.as_deref(), todo.gitlab_iid) {
        let (repo, connection, token) = load_gitlab_context(repo_id)?;
        gl_client::update_time_estimate(
            &connection.base_url,
            &token,
            connection.allow_insecure,
            repo.gitlab_project_id,
            iid,
            todo.gitlab_item_type.as_deref() == Some("merge_request"),
            estimated_seconds,
        )
        .await?;
        let mut conn = db::establish_connection();
        touch_external_updated_at(&mut conn, todo_id, None)?;
    } else if let (Some(jp_id), Some(issue_key)) = (
        todo.jira_project_id.as_deref(),
        todo.jira_issue_key.as_deref(),
    ) {
        let (connection, token) = load_jira_context(jp_id)?;
        jira_client::update_issue_estimate(
            &connection.base_url,
            &connection.auth_type,
            connection.email.as_deref(),
            &token,
            connection.allow_insecure,
            issue_key,
            estimated_seconds,
        )
        .await?;
        let mut conn = db::establish_connection();
        touch_external_updated_at(&mut conn, todo_id, None)?;
    }

    let mut conn = db::establish_connection();
    todo_repo::get_todo_dto(&mut conn, todo_id)
}

pub async fn sync_todo_due_date_to_external(
    todo_id: &str,
    due_date: Option<String>,
) -> Result<TodoDto, AppError> {
    let todo = {
        let mut conn = db::establish_connection();
        todo_repo::get_todo_by_id(&mut conn, todo_id)?
    };
    if !is_bidi_enabled_for_todo(&todo, BIDI_SYNC_DUE_DATE) {
        let mut conn = db::establish_connection();
        return todo_repo::get_todo_dto(&mut conn, todo_id);
    }

    let clean_due = due_date
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(|s| s.chars().take(10).collect::<String>());

    if let (Some(repo_id), Some(iid)) = (todo.gitlab_repo_id.as_deref(), todo.gitlab_iid) {
        if todo.gitlab_item_type.as_deref() != Some("merge_request") {
            let (repo, connection, token) = load_gitlab_context(repo_id)?;
            let updated_issue = gl_client::update_issue_due_date(
                &connection.base_url,
                &token,
                connection.allow_insecure,
                repo.gitlab_project_id,
                iid,
                clean_due.as_deref(),
            )
            .await?;
            let mut conn = db::establish_connection();
            touch_external_updated_at(&mut conn, todo_id, updated_issue.updated_at.as_deref())?;
        }
    } else if let (Some(jp_id), Some(issue_key)) = (
        todo.jira_project_id.as_deref(),
        todo.jira_issue_key.as_deref(),
    ) {
        let (connection, token) = load_jira_context(jp_id)?;
        jira_client::update_issue_due_date(
            &connection.base_url,
            &connection.auth_type,
            connection.email.as_deref(),
            &token,
            connection.allow_insecure,
            issue_key,
            clean_due.as_deref(),
        )
        .await?;
        let mut conn = db::establish_connection();
        touch_external_updated_at(&mut conn, todo_id, None)?;
    }

    let mut conn = db::establish_connection();
    todo_repo::get_todo_dto(&mut conn, todo_id)
}
