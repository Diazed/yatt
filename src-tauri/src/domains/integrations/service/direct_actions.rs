use std::collections::{HashMap, HashSet};
use diesel::prelude::*;
use serde::{Deserialize, Serialize};
use crate::db;
use crate::domains::gitlab::client as gl_client;
use crate::domains::gitlab::sync_service::extract_gitlab_priority_from_labels;
use crate::domains::jira::client as jira_client;
use crate::domains::todo::models::{parse_json_string_vec, TodoDto};
use crate::domains::todo::service::{match_status_for_gitlab_labels, match_status_for_jira_status};
use crate::domains::todo::{repository as todo_repo, service as todo_service};
use crate::error::AppError;
use crate::schema::todos;
use super::mapping_options::{push_unique_ci, sorted_ci_values};
use super::{
    current_utc_timestamp, load_gitlab_context, load_jira_context,
    resolve_outbound_external_updated_at,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JiraTransitionDto {
    pub id: String,
    pub name: String,
    pub to_status_name: String,
    pub to_status_category: String,
}

fn clean_label_list(labels: Vec<String>) -> Vec<String> {
    let mut seen = HashSet::new();
    let mut cleaned = Vec::new();
    for raw in labels {
        let trimmed = raw.trim();
        if !trimmed.is_empty() && seen.insert(trimmed.to_lowercase()) {
            cleaned.push(trimmed.to_string());
        }
    }
    cleaned
}

pub async fn get_todo_external_label_options(todo_id: &str) -> Result<Vec<String>, AppError> {
    let todo = {
        let mut conn = db::establish_connection();
        todo_repo::get_todo_by_id(&mut conn, todo_id)?
    };

    if let Some(repo_id) = todo.gitlab_repo_id.as_deref() {
        let (repo, connection, token) = load_gitlab_context(repo_id)?;
        let project_labels = gl_client::fetch_project_labels(
            &connection.base_url,
            &token,
            connection.allow_insecure,
            repo.gitlab_project_id,
        )
        .await?;
        let mut map = HashMap::new();
        push_unique_ci(&mut map, project_labels);
        push_unique_ci(
            &mut map,
            parse_json_string_vec(todo.gitlab_labels_json.as_deref()),
        );
        return Ok(sorted_ci_values(map));
    }

    if let Some(jp_id) = todo.jira_project_id.as_deref() {
        let mut conn = db::establish_connection();
        let raw_lists: Vec<Option<String>> = todos::table
            .filter(todos::jira_project_id.eq(jp_id))
            .select(todos::jira_labels_json)
            .load(&mut conn)?;
        let mut map = HashMap::new();
        for raw in raw_lists {
            push_unique_ci(&mut map, parse_json_string_vec(raw.as_deref()));
        }
        return Ok(sorted_ci_values(map));
    }

    Ok(Vec::new())
}

pub async fn update_todo_external_labels(
    todo_id: &str,
    labels: Vec<String>,
) -> Result<TodoDto, AppError> {
    let todo = {
        let mut conn = db::establish_connection();
        todo_repo::get_todo_by_id(&mut conn, todo_id)?
    };
    let cleaned = clean_label_list(labels);

    if let (Some(repo_id), Some(iid)) = (todo.gitlab_repo_id.as_deref(), todo.gitlab_iid) {
        let existing_labels = parse_json_string_vec(todo.gitlab_labels_json.as_deref());
        let add_labels: Vec<String> = cleaned
            .iter()
            .filter(|lbl| !existing_labels.iter().any(|e| e.eq_ignore_ascii_case(lbl)))
            .cloned()
            .collect();
        let remove_labels: Vec<String> = existing_labels
            .iter()
            .filter(|lbl| !cleaned.iter().any(|c| c.eq_ignore_ascii_case(lbl)))
            .cloned()
            .collect();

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
            let target_priority =
                extract_gitlab_priority_from_labels(&updated_labels).or(todo.priority.clone());
            let mut conn = db::establish_connection();
            diesel::update(todos::table.filter(todos::id.eq(todo_id)))
                .set((
                    todos::gitlab_labels_json.eq(Some(labels_json)),
                    todos::priority.eq(target_priority),
                    todos::external_updated_at.eq(Some(resolve_outbound_external_updated_at(
                        updated_at.as_deref(),
                    ))),
                    todos::updated_at.eq(current_utc_timestamp()),
                ))
                .execute(&mut conn)?;

            if !todo.local_completed_while_gitlab_open {
                let statuses = todo_repo::get_todo_statuses(&mut conn)?;
                if let Some(matched_status_id) =
                    match_status_for_gitlab_labels(&statuses, &updated_labels)
                {
                    if matched_status_id != todo.status_id {
                        let next_order =
                            todo_repo::next_todo_sort_order_for_status(&mut conn, &matched_status_id)?;
                        todo_service::move_todo_on_conn(
                            &mut conn,
                            todo_id.to_string(),
                            matched_status_id,
                            next_order,
                        )?;
                    }
                }
            }
        }

        let mut conn = db::establish_connection();
        return todo_repo::get_todo_dto(&mut conn, todo_id);
    }

    if let (Some(jp_id), Some(issue_key)) = (
        todo.jira_project_id.as_deref(),
        todo.jira_issue_key.as_deref(),
    ) {
        let (connection, token) = load_jira_context(jp_id)?;
        jira_client::update_issue_labels(
            &connection.base_url,
            &connection.auth_type,
            connection.email.as_deref(),
            &token,
            connection.allow_insecure,
            issue_key,
            &cleaned,
        )
        .await?;

        let labels_json = serde_json::to_string(&cleaned).unwrap_or_else(|_| "[]".to_string());
        let mut conn = db::establish_connection();
        diesel::update(todos::table.filter(todos::id.eq(todo_id)))
            .set((
                todos::jira_labels_json.eq(Some(labels_json)),
                todos::external_updated_at.eq(Some(resolve_outbound_external_updated_at(None))),
                todos::updated_at.eq(current_utc_timestamp()),
            ))
            .execute(&mut conn)?;
        return todo_repo::get_todo_dto(&mut conn, todo_id);
    }

    Err(AppError::new(
        "Dieses Todo ist weder mit GitLab noch mit Jira verknüpft.",
    ))
}

pub async fn get_jira_todo_transitions(todo_id: &str) -> Result<Vec<JiraTransitionDto>, AppError> {
    let todo = {
        let mut conn = db::establish_connection();
        todo_repo::get_todo_by_id(&mut conn, todo_id)?
    };

    let (Some(jp_id), Some(issue_key)) = (
        todo.jira_project_id.as_deref(),
        todo.jira_issue_key.as_deref(),
    ) else {
        return Err(AppError::new("Dieses Todo ist nicht mit Jira verknüpft."));
    };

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

    Ok(transitions
        .into_iter()
        .map(|t| JiraTransitionDto {
            id: t.id,
            name: t.name,
            to_status_name: t.to.name,
            to_status_category: t
                .to
                .status_category
                .as_ref()
                .and_then(|c| c.key.as_deref())
                .unwrap_or("indeterminate")
                .to_ascii_lowercase(),
        })
        .collect())
}

pub async fn transition_jira_todo(
    todo_id: &str,
    transition_id: &str,
) -> Result<TodoDto, AppError> {
    let todo = {
        let mut conn = db::establish_connection();
        todo_repo::get_todo_by_id(&mut conn, todo_id)?
    };

    let (Some(jp_id), Some(issue_key)) = (
        todo.jira_project_id.as_deref(),
        todo.jira_issue_key.as_deref(),
    ) else {
        return Err(AppError::new("Dieses Todo ist nicht mit Jira verknüpft."));
    };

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

    let target_tr = transitions
        .into_iter()
        .find(|t| t.id == transition_id)
        .ok_or_else(|| AppError::new("Jira-Transition wurde nicht gefunden."))?;

    jira_client::transition_issue(
        &connection.base_url,
        &connection.auth_type,
        connection.email.as_deref(),
        &token,
        connection.allow_insecure,
        issue_key,
        transition_id,
    )
    .await?;

    let new_state = target_tr.to.name;
    let new_cat = target_tr
        .to
        .status_category
        .as_ref()
        .and_then(|c| c.key.as_deref())
        .unwrap_or("indeterminate")
        .to_ascii_lowercase();

    let mut conn = db::establish_connection();
    let statuses = todo_repo::get_todo_statuses(&mut conn)?;
    let current_status_is_done = statuses
        .iter()
        .find(|s| s.id == todo.status_id)
        .and_then(|s| s.system_role.as_deref())
        == Some("done");

    let mapped_status_id = match_status_for_jira_status(&statuses, &new_state);
    let target_status_id = if new_cat == "done" {
        mapped_status_id.or_else(|| {
            statuses
                .iter()
                .find(|s| s.system_role.as_deref() == Some("done"))
                .map(|s| s.id.clone())
        })
    } else {
        mapped_status_id.or_else(|| {
            if current_status_is_done {
                statuses
                    .iter()
                    .find(|s| s.system_role.as_deref() == Some("todo"))
                    .map(|s| s.id.clone())
            } else {
                None
            }
        })
    };

    if let Some(ref target_sid) = target_status_id {
        if target_sid != &todo.status_id {
            let next_order = todo_repo::next_todo_sort_order_for_status(&mut conn, target_sid)?;
            todo_service::move_todo_on_conn(
                &mut conn,
                todo_id.to_string(),
                target_sid.clone(),
                next_order,
            )?;
        }
    }

    diesel::update(todos::table.filter(todos::id.eq(todo_id)))
        .set((
            todos::jira_state.eq(Some(new_state)),
            todos::jira_status_category.eq(Some(new_cat)),
            todos::local_completed_while_gitlab_open.eq(false),
            todos::external_updated_at.eq(Some(resolve_outbound_external_updated_at(None))),
            todos::updated_at.eq(current_utc_timestamp()),
        ))
        .execute(&mut conn)?;

    todo_repo::get_todo_dto(&mut conn, todo_id)
}
