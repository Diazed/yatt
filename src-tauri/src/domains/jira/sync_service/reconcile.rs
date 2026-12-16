use std::collections::HashSet;
use diesel::prelude::*;
use uuid::Uuid;
use crate::domains::gitlab::models::SyncResultDto;
use crate::domains::setting::repository as setting_repo;
use crate::domains::todo::repository as todo_repo;
use crate::domains::todo::service::{
    detect_external_update_reason, match_status_for_jira_status, same_label_set_json,
};
use crate::error::AppError;
use crate::schema::{jira_projects, todos};
use super::super::models::{JiraProject, NormalizedJiraIssue};
use super::mapping::{compute_jira_assignment, compute_target_status};
use super::reconcile_db::{
    current_utc_timestamp, insert_checklist_from_description, load_connection_account_id,
    next_todo_sort_order, reapply_remaining_local_mappings, resolve_status_id_by_role,
    ExistingJiraTodoRow, NewSyncedJiraTodo,
};

pub fn reconcile_jira_issues(
    conn: &mut SqliteConnection,
    jira_project: &JiraProject,
    open_issues: &[NormalizedJiraIssue],
    disappeared_issues: &[NormalizedJiraIssue],
) -> Result<SyncResultDto, AppError> {
    conn.transaction::<SyncResultDto, AppError, _>(|conn| {
        let statuses = todo_repo::get_todo_statuses(conn)?;
        let todo_status_id = resolve_status_id_by_role(conn, "todo")?;
        let default_jira_status_id =
            setting_repo::get_setting_value(conn, "jira_default_issue_status_id")
                .map(|v| v.trim().to_string())
                .filter(|id| !id.is_empty() && statuses.iter().any(|s| s.id == *id))
                .unwrap_or_else(|| todo_status_id.clone());
        let done_status_id = resolve_status_id_by_role(conn, "done")?;
        let current_account_id = load_connection_account_id(conn, &jira_project.connection_id);
        let now = current_utc_timestamp();

        let mut stats = SyncResultDto { synced_repos: 1, ..Default::default() };
        let mut processed_ids = HashSet::new();
        let combined = open_issues
            .iter()
            .map(|i| (i, true))
            .chain(disappeared_issues.iter().map(|i| (i, false)));

        for (issue, allow_create) in combined {
            if !processed_ids.insert(issue.id.clone()) {
                continue;
            }

            let existing = todos::table
                .filter(todos::jira_project_id.eq(&jira_project.id))
                .filter(todos::jira_issue_id.eq(&issue.id))
                .select(ExistingJiraTodoRow::as_select())
                .first::<ExistingJiraTodoRow>(conn)
                .optional()?;

            let labels_json =
                serde_json::to_string(&issue.labels).unwrap_or_else(|_| "[]".to_string());
            let (assigned_to_me, assignee_name) =
                compute_jira_assignment(issue, current_account_id.as_deref());

            let Some(existing) = existing else {
                if !allow_create || issue.status_category.eq_ignore_ascii_case("done") {
                    continue;
                }
                let initial_status_id = match_status_for_jira_status(&statuses, &issue.status_name)
                    .unwrap_or_else(|| default_jira_status_id.clone());
                let sort_order = next_todo_sort_order(conn, &initial_status_id)?;
                let new_todo_id = Uuid::new_v4().to_string();

                let new_todo = NewSyncedJiraTodo {
                    id: new_todo_id.clone(),
                    project_id: Some(jira_project.project_id.clone()),
                    activity_id: jira_project.default_activity_id.clone(),
                    status_id: initial_status_id,
                    title: issue.summary.clone(),
                    description: issue.description.clone(),
                    priority: issue.priority.clone(),
                    due_date: issue.due_date.clone(),
                    estimated_seconds: issue.estimated_seconds,
                    external_logged_seconds: issue.logged_seconds,
                    sort_order,
                    jira_project_id: Some(jira_project.id.clone()),
                    jira_issue_id: Some(issue.id.clone()),
                    jira_issue_key: Some(issue.key.clone()),
                    jira_url: Some(issue.web_url.clone()),
                    jira_state: Some(issue.status_name.clone()),
                    jira_status_category: Some(issue.status_category.clone()),
                    jira_labels_json: Some(labels_json),
                    external_assigned_to_me: assigned_to_me,
                    external_assignee_name: assignee_name,
                    local_completed_while_gitlab_open: false,
                    external_updated_at: issue.updated_at.clone(),
                    external_comment_count: issue.comment_count.max(0),
                    has_unread_updates: false,
                    unread_reason: None,
                    created_at: now,
                    updated_at: now,
                };
                diesel::insert_into(todos::table).values(&new_todo).execute(conn)?;
                insert_checklist_from_description(conn, &new_todo_id, issue.description.as_deref())?;
                stats.created_todos += 1;
                continue;
            };

            let target_activity_id = existing
                .activity_id
                .clone()
                .or_else(|| jira_project.default_activity_id.clone());
            let (target_status_id, target_local_completed, counted_closed, counted_reopened) =
                compute_target_status(&existing, issue, &statuses, &todo_status_id, &done_status_id);

            let target_project_id = Some(jira_project.project_id.clone());
            let target_key = Some(issue.key.clone());
            let target_url = Some(issue.web_url.clone());
            let target_state = Some(issue.status_name.clone());
            let target_category = Some(issue.status_category.clone());
            let target_labels_json = Some(labels_json);
            let target_priority = issue.priority.clone().or(existing.priority.clone());
            let target_estimated_seconds = issue.estimated_seconds.or(existing.estimated_seconds);
            let target_logged_seconds = issue.logged_seconds.max(existing.external_logged_seconds);
            let target_external_updated_at = issue
                .updated_at
                .clone()
                .or_else(|| existing.external_updated_at.clone());
            let target_comment_count = issue.comment_count.max(0);

            let has_changes = existing.title != issue.summary
                || existing.description != issue.description
                || existing.priority != target_priority
                || existing.due_date != issue.due_date
                || existing.estimated_seconds != target_estimated_seconds
                || existing.external_logged_seconds != target_logged_seconds
                || existing.jira_issue_key != target_key
                || existing.jira_url != target_url
                || existing.jira_state != target_state
                || existing.jira_status_category != target_category
                || !same_label_set_json(
                    existing.jira_labels_json.as_deref(),
                    target_labels_json.as_deref(),
                )
                || existing.project_id != target_project_id
                || existing.activity_id != target_activity_id
                || existing.status_id != target_status_id
                || existing.external_assigned_to_me != assigned_to_me
                || existing.external_assignee_name != assignee_name
                || existing.local_completed_while_gitlab_open != target_local_completed;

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
                        todos::title.eq(&issue.summary),
                        todos::description.eq(&issue.description),
                        todos::priority.eq(&target_priority),
                        todos::due_date.eq(&issue.due_date),
                        todos::estimated_seconds.eq(target_estimated_seconds),
                        todos::external_logged_seconds.eq(target_logged_seconds),
                        todos::jira_issue_key.eq(&target_key),
                        todos::jira_url.eq(&target_url),
                        todos::jira_state.eq(&target_state),
                        todos::jira_status_category.eq(&target_category),
                        todos::jira_labels_json.eq(&target_labels_json),
                        todos::external_assigned_to_me.eq(assigned_to_me),
                        todos::external_assignee_name.eq(&assignee_name),
                        todos::local_completed_while_gitlab_open.eq(target_local_completed),
                        todos::external_updated_at.eq(&target_external_updated_at),
                        todos::external_comment_count.eq(target_comment_count),
                        todos::has_unread_updates.eq(target_has_unread),
                        todos::unread_reason.eq(&target_unread_reason),
                        todos::updated_at.eq(now),
                    ))
                    .execute(conn)?;
            }

            if counted_closed {
                stats.closed_todos += 1;
            } else if counted_reopened {
                stats.reopened_todos += 1;
            } else if has_changes || update_reason.is_some() {
                stats.updated_todos += 1;
            }
        }

        stats.updated_todos +=
            reapply_remaining_local_mappings(conn, &jira_project.id, &processed_ids, &statuses, now)?;

        diesel::update(jira_projects::table.filter(jira_projects::id.eq(&jira_project.id)))
            .set(jira_projects::last_synced_at.eq(Some(now)))
            .execute(conn)?;

        Ok(stats)
    })
}
