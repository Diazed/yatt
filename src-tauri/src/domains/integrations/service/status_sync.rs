use diesel::prelude::*;
use crate::db;
use crate::domains::gitlab::client as gl_client;
use crate::domains::jira::client as jira_client;
use crate::domains::jira::models::JiraApiTransition;
use crate::domains::todo::models::{
    parse_all_mapping_values, parse_auto_apply_values, parse_json_string_vec, TodoDto,
};
use crate::domains::todo::repository as todo_repo;
use crate::error::AppError;
use crate::schema::todos;
use super::{
    current_utc_timestamp, is_bidi_enabled_for_todo, load_gitlab_context, load_jira_context,
    resolve_outbound_external_updated_at, BIDI_SYNC_STATUS,
};

async fn resolve_target_gitlab_label(
    base_url: &str,
    token: &str,
    allow_insecure: bool,
    gitlab_project_id: i32,
    candidates: &[String],
) -> Option<String> {
    if candidates.is_empty() {
        return None;
    }
    if candidates.len() == 1 {
        return Some(candidates[0].clone());
    }
    if let Ok(repo_labels) =
        gl_client::fetch_project_labels(base_url, token, allow_insecure, gitlab_project_id).await
    {
        for cand in candidates {
            if let Some(exact) = repo_labels.iter().find(|rl| rl.eq_ignore_ascii_case(cand)) {
                return Some(exact.clone());
            }
        }
    }
    Some(candidates[0].clone())
}

pub(super) fn compute_gitlab_status_label_diff(
    prev_auto_labels: &[String],
    target_all_labels: &[String],
    target_auto_labels: &[String],
    existing_labels: &[String],
) -> (Vec<String>, bool) {
    let remove_labels: Vec<String> = existing_labels
        .iter()
        .filter(|lbl| {
            prev_auto_labels.iter().any(|p| p.eq_ignore_ascii_case(lbl))
                && !target_all_labels.iter().any(|t| t.eq_ignore_ascii_case(lbl))
        })
        .cloned()
        .collect();

    let already_has_target = existing_labels
        .iter()
        .any(|lbl| target_all_labels.iter().any(|t| t.eq_ignore_ascii_case(lbl)));

    (remove_labels, !already_has_target && !target_auto_labels.is_empty())
}

pub(super) fn select_jira_transition<'a>(
    transitions: &'a [JiraApiTransition],
    target_jira_statuses: &[String],
    is_done_role: bool,
) -> Option<&'a JiraApiTransition> {
    transitions
        .iter()
        .find(|t| {
            target_jira_statuses
                .iter()
                .any(|s| s.eq_ignore_ascii_case(&t.to.name) || s.eq_ignore_ascii_case(&t.name))
        })
        .or_else(|| {
            if is_done_role {
                transitions.iter().find(|t| {
                    t.to.status_category
                        .as_ref()
                        .and_then(|c| c.key.as_deref())
                        .map(|k| k.eq_ignore_ascii_case("done"))
                        .unwrap_or(false)
                })
            } else {
                None
            }
        })
}

pub async fn sync_todo_status_to_external(
    todo_id: &str,
    previous_status_id: &str,
    target_status_id: &str,
) -> Result<TodoDto, AppError> {
    let (todo, prev_status, target_status) = {
        let mut conn = db::establish_connection();
        let t = todo_repo::get_todo_by_id(&mut conn, todo_id)?;
        let prev = todo_repo::get_todo_status_by_id(&mut conn, previous_status_id)?;
        let target = todo_repo::get_todo_status_by_id(&mut conn, target_status_id)?;
        (t, prev, target)
    };
    if !is_bidi_enabled_for_todo(&todo, BIDI_SYNC_STATUS) {
        let mut conn = db::establish_connection();
        return todo_repo::get_todo_dto(&mut conn, todo_id);
    }

    if let (Some(repo_id), Some(iid)) = (todo.gitlab_repo_id.as_deref(), todo.gitlab_iid) {
        let prev_auto_labels = parse_auto_apply_values(prev_status.gitlab_labels_json.as_deref());
        let target_all_labels = parse_all_mapping_values(target_status.gitlab_labels_json.as_deref());
        let target_auto_labels =
            parse_auto_apply_values(target_status.gitlab_labels_json.as_deref());
        let existing_labels = parse_json_string_vec(todo.gitlab_labels_json.as_deref());

        let (remove_labels, should_add_target) = compute_gitlab_status_label_diff(
            &prev_auto_labels,
            &target_all_labels,
            &target_auto_labels,
            &existing_labels,
        );
        let (repo, connection, token) = load_gitlab_context(repo_id)?;

        let add_labels: Vec<String> = if should_add_target {
            resolve_target_gitlab_label(
                &connection.base_url,
                &token,
                connection.allow_insecure,
                repo.gitlab_project_id,
                &target_auto_labels,
            )
            .await
            .into_iter()
            .collect()
        } else {
            Vec::new()
        };

        if !add_labels.is_empty() || !remove_labels.is_empty() {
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
    } else if let (Some(jp_id), Some(issue_key)) = (
        todo.jira_project_id.as_deref(),
        todo.jira_issue_key.as_deref(),
    ) {
        let target_auto_jira_statuses =
            parse_auto_apply_values(target_status.jira_statuses_json.as_deref());
        let is_done_role = target_status.system_role.as_deref() == Some("done");

        if !target_auto_jira_statuses.is_empty() || is_done_role {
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

            if let Some(tr) =
                select_jira_transition(&transitions, &target_auto_jira_statuses, is_done_role)
            {
                jira_client::transition_issue(
                    &connection.base_url,
                    &connection.auth_type,
                    connection.email.as_deref(),
                    &token,
                    connection.allow_insecure,
                    issue_key,
                    &tr.id,
                )
                .await?;

                let new_cat = tr
                    .to
                    .status_category
                    .as_ref()
                    .and_then(|c| c.key.as_deref())
                    .unwrap_or("indeterminate")
                    .to_ascii_lowercase();
                let is_now_done = new_cat == "done";

                let mut conn = db::establish_connection();
                diesel::update(todos::table.filter(todos::id.eq(todo_id)))
                    .set((
                        todos::jira_state.eq(Some(&tr.to.name)),
                        todos::jira_status_category.eq(Some(&new_cat)),
                        todos::local_completed_while_gitlab_open.eq(!is_now_done && is_done_role),
                        todos::external_updated_at
                            .eq(Some(resolve_outbound_external_updated_at(None))),
                        todos::updated_at.eq(current_utc_timestamp()),
                    ))
                    .execute(&mut conn)?;
            }
        }
    }

    let mut conn = db::establish_connection();
    todo_repo::get_todo_dto(&mut conn, todo_id)
}
