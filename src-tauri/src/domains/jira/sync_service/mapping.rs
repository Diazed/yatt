use crate::domains::todo::models::TodoStatus;
use crate::domains::todo::service::match_status_for_jira_status;
use super::super::models::NormalizedJiraIssue;
use super::reconcile_db::ExistingJiraTodoRow;

pub(super) fn compute_jira_assignment(
    issue: &NormalizedJiraIssue,
    current_account_id: Option<&str>,
) -> (bool, Option<String>) {
    let Some(ref assignee_id) = issue.assignee_id else {
        return (false, None);
    };
    let assigned_to_me = current_account_id
        .map(|cur| cur.eq_ignore_ascii_case(assignee_id))
        .unwrap_or(false);
    (assigned_to_me, issue.assignee_name.clone())
}

pub(super) fn compute_target_status(
    existing: &ExistingJiraTodoRow,
    issue: &NormalizedJiraIssue,
    statuses: &[TodoStatus],
    todo_status_id: &str,
    done_status_id: &str,
) -> (String, bool, bool, bool) {
    let is_done = issue.status_category.eq_ignore_ascii_case("done");
    let was_done = existing.jira_status_category.as_deref() == Some("done");

    if is_done {
        let target = match_status_for_jira_status(statuses, &issue.status_name)
            .unwrap_or_else(|| done_status_id.to_string());
        let was_not_done = existing.status_id != target && target == done_status_id;
        return (target, false, was_not_done, false);
    }

    if was_done {
        let reopened_status = match_status_for_jira_status(statuses, &issue.status_name)
            .unwrap_or_else(|| todo_status_id.to_string());
        return (reopened_status, false, false, true);
    }

    let mapped_status = if !existing.local_completed_while_gitlab_open {
        match_status_for_jira_status(statuses, &issue.status_name)
            .unwrap_or_else(|| existing.status_id.clone())
    } else {
        existing.status_id.clone()
    };

    (
        mapped_status,
        existing.local_completed_while_gitlab_open,
        false,
        false,
    )
}
