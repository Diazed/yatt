use std::collections::HashSet;
use crate::domains::todo::models::TodoStatus;
use crate::domains::todo::service::match_status_for_gitlab_labels;
use super::super::models::{GitLabApiIssue, GitLabApiMergeRequest, GitLabApiUser};
use super::reconcile::ReconcileItem;
use super::reconcile_db::ExistingTodoRow;

fn is_current_gitlab_user(
    user: &GitLabApiUser,
    current_user_id: Option<i32>,
    current_username: Option<&str>,
) -> bool {
    if let Some(uid) = current_user_id {
        if user.id == uid {
            return true;
        }
    }
    if let Some(uname) = current_username {
        if user.username.eq_ignore_ascii_case(uname) {
            return true;
        }
    }
    false
}

fn format_user_display(user: &GitLabApiUser) -> String {
    user.name
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .map(str::to_string)
        .unwrap_or_else(|| format!("@{}", user.username))
}

fn format_unique_user_names<'a, I>(users: I) -> Option<String>
where
    I: IntoIterator<Item = &'a GitLabApiUser>,
{
    let mut seen_ids = HashSet::new();
    let mut names = Vec::new();
    for user in users {
        if seen_ids.insert(user.id) {
            names.push(format_user_display(user));
        }
    }
    if names.is_empty() {
        None
    } else {
        Some(names.join(", "))
    }
}

pub(super) fn compute_issue_assignment(
    issue: &GitLabApiIssue,
    current_user_id: Option<i32>,
    current_username: Option<&str>,
) -> (bool, Option<String>) {
    let mut effective: Vec<&GitLabApiUser> = issue.assignees.iter().collect();
    if effective.is_empty() {
        if let Some(ref single) = issue.assignee {
            effective.push(single);
        }
    }
    if effective.is_empty() {
        return (false, None);
    }

    let assigned_to_me = effective
        .iter()
        .any(|u| is_current_gitlab_user(u, current_user_id, current_username));
    (assigned_to_me, format_unique_user_names(effective))
}

pub(super) fn compute_mr_assignment(
    mr: &GitLabApiMergeRequest,
    current_user_id: Option<i32>,
    current_username: Option<&str>,
) -> (bool, Option<String>) {
    let mut assignees: Vec<&GitLabApiUser> = mr.assignees.iter().collect();
    if assignees.is_empty() {
        if let Some(ref single) = mr.assignee {
            assignees.push(single);
        }
    }

    let mut action_users: Vec<&GitLabApiUser> = Vec::new();
    action_users.extend(assignees);
    action_users.extend(mr.reviewers.iter());

    if action_users.is_empty() {
        if let Some(ref author) = mr.author {
            let is_me = is_current_gitlab_user(author, current_user_id, current_username);
            return (is_me, Some(format_user_display(author)));
        }
        return (false, None);
    }

    let assigned_to_me = action_users
        .iter()
        .any(|u| is_current_gitlab_user(u, current_user_id, current_username));
    (assigned_to_me, format_unique_user_names(action_users))
}

pub(super) fn extract_gitlab_priority_from_labels(labels: &[String]) -> Option<String> {
    for label in labels {
        let lower = label.trim().to_lowercase();
        let norm = lower
            .strip_prefix("priority::")
            .or_else(|| lower.strip_prefix("prio::"))
            .or_else(|| lower.strip_prefix("priority:"))
            .or_else(|| lower.strip_prefix("prio:"))
            .unwrap_or(&lower)
            .trim();
        match norm {
            "urgent" | "critical" | "blocker" | "highest" | "p0" | "p1" => {
                return Some("urgent".to_string())
            }
            "high" | "hoch" | "major" | "p2" => return Some("high".to_string()),
            "medium" | "mittel" | "normal" | "p3" => return Some("medium".to_string()),
            "low" | "niedrig" | "minor" | "lowest" | "p4" => return Some("low".to_string()),
            _ => {}
        }
    }
    None
}

pub(super) fn compute_target_status(
    existing: &ExistingTodoRow,
    item: &ReconcileItem<'_>,
    statuses: &[TodoStatus],
    todo_status_id: &str,
    done_status_id: &str,
) -> (String, bool, Option<String>, bool, bool) {
    let is_closed = item.state == "closed" || item.state == "merged";
    let was_closed = matches!(
        existing.gitlab_state.as_deref(),
        Some("closed") | Some("merged")
    );

    if is_closed {
        let was_not_done = existing.status_id != done_status_id;
        return (
            done_status_id.to_string(),
            false,
            Some(item.state.to_string()),
            was_not_done,
            false,
        );
    }

    if item.state == "opened" {
        if was_closed {
            let reopened_status = match_status_for_gitlab_labels(statuses, item.labels)
                .unwrap_or_else(|| todo_status_id.to_string());
            return (
                reopened_status,
                false,
                Some("opened".to_string()),
                false,
                true,
            );
        }

        let mapped_status = if !existing.local_completed_while_gitlab_open {
            match_status_for_gitlab_labels(statuses, item.labels)
                .unwrap_or_else(|| existing.status_id.clone())
        } else {
            existing.status_id.clone()
        };

        return (
            mapped_status,
            existing.local_completed_while_gitlab_open,
            Some("opened".to_string()),
            false,
            false,
        );
    }

    (
        existing.status_id.clone(),
        existing.local_completed_while_gitlab_open,
        Some(item.state.to_string()),
        false,
        false,
    )
}
