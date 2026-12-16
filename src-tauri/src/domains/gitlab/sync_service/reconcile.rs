use std::collections::HashSet;
use diesel::prelude::*;
use uuid::Uuid;
use crate::domains::todo::repository as todo_repo;
use crate::domains::todo::service::{
    detect_external_update_reason, match_status_for_gitlab_labels, same_label_set_json,
};
use crate::error::AppError;
use crate::schema::{gitlab_repos, todos};
use super::super::models::{GitLabApiIssue, GitLabApiMergeRequest, GitLabRepo, SyncResultDto};
use super::checklist::insert_checklist_from_description;
use super::mapping::{
    compute_issue_assignment, compute_mr_assignment, compute_target_status,
    extract_gitlab_priority_from_labels,
};
use super::reconcile_db::{
    current_utc_timestamp, find_existing_gitlab_todo, load_connection_identity,
    next_todo_sort_order, resolve_configured_status_id, resolve_status_id_by_role, NewSyncedTodo,
};

pub(super) struct ReconcileItem<'a> {
    pub id: i32,
    pub iid: i32,
    pub title: &'a str,
    pub description: Option<&'a str>,
    pub state: &'a str,
    pub web_url: &'a str,
    pub due_date: Option<&'a str>,
    pub estimated_seconds: Option<i32>,
    pub logged_seconds: i32,
    pub labels: &'a [String],
    pub item_type: &'a str,
    pub assigned_to_me: bool,
    pub assignee_name: Option<String>,
    pub external_updated_at: Option<&'a str>,
    pub external_comment_count: i32,
    pub gitlab_confidential: bool,
    pub allow_create: bool,
}

fn reconcile_items(
    conn: &mut SqliteConnection,
    repo: &GitLabRepo,
    items: Vec<ReconcileItem<'_>>,
) -> Result<SyncResultDto, AppError> {
    conn.transaction::<SyncResultDto, AppError, _>(|conn| {
        let statuses = todo_repo::get_todo_statuses(conn)?;
        let todo_status_id = resolve_status_id_by_role(conn, "todo")?;
        let done_status_id = resolve_status_id_by_role(conn, "done")?;
        let default_issue_status_id = resolve_configured_status_id(
            conn, &statuses, "gitlab_default_issue_status_id", &todo_status_id,
        );
        let default_mr_status_id = resolve_configured_status_id(
            conn, &statuses, "gitlab_default_mr_status_id", &todo_status_id,
        );
        let now = current_utc_timestamp();

        let mut stats = SyncResultDto { synced_repos: 1, ..Default::default() };
        let mut processed_keys = HashSet::new();

        for item in items {
            if !processed_keys.insert((item.item_type.to_string(), item.id)) {
                continue;
            }

            let existing = find_existing_gitlab_todo(conn, &repo.id, item.id, item.item_type)?;
            let labels_json =
                serde_json::to_string(item.labels).unwrap_or_else(|_| "[]".to_string());
            let default_status_for_item = if item.item_type == "merge_request" {
                default_mr_status_id.as_str()
            } else {
                default_issue_status_id.as_str()
            };

            let Some(existing) = existing else {
                if !item.allow_create || item.state != "opened" {
                    continue;
                }
                let initial_status_id = match_status_for_gitlab_labels(&statuses, item.labels)
                    .unwrap_or_else(|| default_status_for_item.to_string());
                let sort_order = next_todo_sort_order(conn, &initial_status_id)?;
                let new_todo_id = Uuid::new_v4().to_string();

                let new_todo = NewSyncedTodo {
                    id: new_todo_id.clone(),
                    project_id: Some(repo.project_id.clone()),
                    activity_id: repo.default_activity_id.clone(),
                    status_id: initial_status_id,
                    title: item.title.to_string(),
                    description: item.description.map(str::to_string),
                    priority: extract_gitlab_priority_from_labels(item.labels),
                    due_date: item.due_date.map(str::to_string),
                    estimated_seconds: item.estimated_seconds,
                    external_logged_seconds: item.logged_seconds,
                    sort_order,
                    gitlab_repo_id: Some(repo.id.clone()),
                    gitlab_issue_id: Some(item.id),
                    gitlab_iid: Some(item.iid),
                    gitlab_url: Some(item.web_url.to_string()),
                    gitlab_state: Some(item.state.to_string()),
                    gitlab_labels_json: Some(labels_json),
                    gitlab_item_type: Some(item.item_type.to_string()),
                    external_assigned_to_me: item.assigned_to_me,
                    external_assignee_name: item.assignee_name,
                    local_completed_while_gitlab_open: false,
                    external_updated_at: item.external_updated_at.map(str::to_string),
                    external_comment_count: item.external_comment_count,
                    has_unread_updates: false,
                    unread_reason: None,
                    gitlab_confidential: item.gitlab_confidential,
                    created_at: now,
                    updated_at: now,
                };
                diesel::insert_into(todos::table).values(&new_todo).execute(conn)?;
                insert_checklist_from_description(conn, &new_todo_id, item.description)?;
                stats.created_todos += 1;
                continue;
            };

            let target_activity_id = existing
                .activity_id
                .clone()
                .or_else(|| repo.default_activity_id.clone());
            let (target_status_id, target_local_completed, target_gitlab_state, counted_as_closed, counted_as_reopened) =
                compute_target_status(&existing, &item, &statuses, default_status_for_item, &done_status_id);

            let target_project_id = Some(repo.project_id.clone());
            let target_iid = Some(item.iid);
            let target_url = Some(item.web_url.to_string());
            let target_labels_json = Some(labels_json);
            let target_item_type = Some(item.item_type.to_string());
            let target_description = item.description.map(str::to_string);
            let target_due_date = item.due_date.map(str::to_string);
            let target_priority =
                extract_gitlab_priority_from_labels(item.labels).or(existing.priority.clone());
            let target_estimated_seconds = item.estimated_seconds.or(existing.estimated_seconds);
            let target_logged_seconds = item.logged_seconds.max(existing.external_logged_seconds);
            let target_external_updated_at = item
                .external_updated_at
                .map(str::to_string)
                .or_else(|| existing.external_updated_at.clone());
            let target_comment_count = item.external_comment_count;

            let has_changes = existing.title != item.title
                || existing.description != target_description
                || existing.priority != target_priority
                || existing.due_date != target_due_date
                || existing.estimated_seconds != target_estimated_seconds
                || existing.external_logged_seconds != target_logged_seconds
                || existing.gitlab_iid != target_iid
                || existing.gitlab_url != target_url
                || !same_label_set_json(
                    existing.gitlab_labels_json.as_deref(),
                    target_labels_json.as_deref(),
                )
                || existing.gitlab_item_type != target_item_type
                || existing.project_id != target_project_id
                || existing.activity_id != target_activity_id
                || existing.status_id != target_status_id
                || existing.gitlab_state != target_gitlab_state
                || existing.external_assigned_to_me != item.assigned_to_me
                || existing.external_assignee_name != item.assignee_name
                || existing.local_completed_while_gitlab_open != target_local_completed
                || existing.gitlab_confidential != item.gitlab_confidential;

            let update_reason = detect_external_update_reason(
                existing.external_updated_at.as_deref(),
                target_external_updated_at.as_deref(),
                existing.external_comment_count,
                target_comment_count,
                has_changes,
                existing.unread_reason.as_deref(),
            );
            let (target_has_unread, target_unread_reason) = match update_reason {
                Some(ref reason) => (true, Some(reason.clone())),
                None => (existing.has_unread_updates, existing.unread_reason.clone()),
            };
            let needs_db_update = has_changes
                || existing.external_updated_at != target_external_updated_at
                || existing.external_comment_count != target_comment_count
                || existing.has_unread_updates != target_has_unread
                || existing.unread_reason != target_unread_reason;

            if needs_db_update {
                if existing.status_id != target_status_id {
                    let next_order = next_todo_sort_order(conn, &target_status_id)?;
                    diesel::update(todos::table.filter(todos::id.eq(&existing.id)))
                        .set(todos::sort_order.eq(next_order))
                        .execute(conn)?;
                }
                diesel::update(todos::table.filter(todos::id.eq(&existing.id)))
                    .set((
                        todos::project_id.eq(&target_project_id),
                        todos::activity_id.eq(&target_activity_id),
                        todos::status_id.eq(&target_status_id),
                        todos::title.eq(item.title),
                        todos::description.eq(&target_description),
                        todos::priority.eq(&target_priority),
                        todos::due_date.eq(&target_due_date),
                        todos::estimated_seconds.eq(target_estimated_seconds),
                        todos::external_logged_seconds.eq(target_logged_seconds),
                        todos::gitlab_iid.eq(target_iid),
                        todos::gitlab_url.eq(&target_url),
                        todos::gitlab_state.eq(&target_gitlab_state),
                        todos::gitlab_labels_json.eq(&target_labels_json),
                        todos::gitlab_item_type.eq(&target_item_type),
                        todos::external_assigned_to_me.eq(item.assigned_to_me),
                        todos::external_assignee_name.eq(&item.assignee_name),
                        todos::local_completed_while_gitlab_open.eq(target_local_completed),
                        todos::external_updated_at.eq(&target_external_updated_at),
                        todos::external_comment_count.eq(target_comment_count),
                        todos::has_unread_updates.eq(target_has_unread),
                        todos::unread_reason.eq(&target_unread_reason),
                        todos::gitlab_confidential.eq(item.gitlab_confidential),
                        todos::updated_at.eq(now),
                    ))
                    .execute(conn)?;
            }

            if counted_as_closed {
                stats.closed_todos += 1;
            } else if counted_as_reopened {
                stats.reopened_todos += 1;
            } else if has_changes || update_reason.is_some() {
                stats.updated_todos += 1;
            }
        }

        diesel::update(gitlab_repos::table.filter(gitlab_repos::id.eq(&repo.id)))
            .set(gitlab_repos::last_synced_at.eq(Some(now)))
            .execute(conn)?;

        Ok(stats)
    })
}

pub fn reconcile_repo_issues(
    conn: &mut SqliteConnection,
    repo: &GitLabRepo,
    open_issues: &[GitLabApiIssue],
    disappeared_issues: &[GitLabApiIssue],
) -> Result<SyncResultDto, AppError> {
    let (user_id, username) = load_connection_identity(conn, &repo.connection_id);
    let items: Vec<ReconcileItem<'_>> = open_issues
        .iter()
        .map(|i| (i, true))
        .chain(disappeared_issues.iter().map(|i| (i, false)))
        .map(|(issue, allow_create)| {
            let (assigned_to_me, assignee_name) =
                compute_issue_assignment(issue, user_id, username.as_deref());
            ReconcileItem {
                id: issue.id,
                iid: issue.iid,
                title: &issue.title,
                description: issue.description.as_deref(),
                state: &issue.state,
                web_url: &issue.web_url,
                due_date: issue.due_date.as_deref(),
                estimated_seconds: issue.time_stats.as_ref().map(|t| t.time_estimate).filter(|s| *s > 0),
                logged_seconds: issue.time_stats.as_ref().map(|t| t.total_time_spent).unwrap_or(0).max(0),
                labels: &issue.labels,
                item_type: "issue",
                assigned_to_me,
                assignee_name,
                external_updated_at: issue.updated_at.as_deref(),
                external_comment_count: issue.user_notes_count.max(0),
                gitlab_confidential: issue.confidential,
                allow_create,
            }
        })
        .collect();
    reconcile_items(conn, repo, items)
}

pub fn reconcile_repo_merge_requests(
    conn: &mut SqliteConnection,
    repo: &GitLabRepo,
    open_mrs: &[GitLabApiMergeRequest],
    disappeared_mrs: &[GitLabApiMergeRequest],
) -> Result<SyncResultDto, AppError> {
    let (user_id, username) = load_connection_identity(conn, &repo.connection_id);
    let items: Vec<ReconcileItem<'_>> = open_mrs
        .iter()
        .map(|m| (m, true))
        .chain(disappeared_mrs.iter().map(|m| (m, false)))
        .map(|(mr, allow_create)| {
            let (assigned_to_me, assignee_name) =
                compute_mr_assignment(mr, user_id, username.as_deref());
            ReconcileItem {
                id: mr.id,
                iid: mr.iid,
                title: &mr.title,
                description: mr.description.as_deref(),
                state: &mr.state,
                web_url: &mr.web_url,
                due_date: None,
                estimated_seconds: mr.time_stats.as_ref().map(|t| t.time_estimate).filter(|s| *s > 0),
                logged_seconds: mr.time_stats.as_ref().map(|t| t.total_time_spent).unwrap_or(0).max(0),
                labels: &mr.labels,
                item_type: "merge_request",
                assigned_to_me,
                assignee_name,
                external_updated_at: mr.updated_at.as_deref(),
                external_comment_count: mr.user_notes_count.max(0),
                gitlab_confidential: false,
                allow_create,
            }
        })
        .collect();
    reconcile_items(conn, repo, items)
}
