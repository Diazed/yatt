use super::super::models::{parse_all_mapping_values, Todo, TodoStatus};

pub(super) fn compute_local_completed_while_gitlab_open(
    existing: &Todo,
    previous_status: &TodoStatus,
    target_status: &TodoStatus,
) -> bool {
    let target_is_done = target_status.system_role.as_deref() == Some("done");
    let previous_is_done = previous_status.system_role.as_deref() == Some("done");

    if target_is_done {
        let gitlab_open = existing.gitlab_state.as_deref() == Some("opened");
        let jira_open = existing.jira_issue_id.is_some()
            && existing.jira_status_category.as_deref() != Some("done");
        if gitlab_open || jira_open {
            return true;
        }
        return existing.local_completed_while_gitlab_open;
    }

    if previous_is_done {
        return false;
    }

    existing.local_completed_while_gitlab_open
}

pub fn match_status_for_gitlab_labels(
    statuses: &[TodoStatus],
    labels: &[String],
) -> Option<String> {
    if labels.is_empty() {
        return None;
    }
    let normalized_labels: Vec<String> = labels
        .iter()
        .map(|l| l.trim().to_lowercase())
        .filter(|l| !l.is_empty())
        .collect();
    let find_in = |prefer_non_todo: bool| -> Option<String> {
        for status in statuses {
            let is_todo_role = status.system_role.as_deref() == Some("todo");
            if prefer_non_todo && is_todo_role {
                continue;
            }
            if !prefer_non_todo && !is_todo_role {
                continue;
            }
            let mapped = parse_all_mapping_values(status.gitlab_labels_json.as_deref());
            if mapped.iter().any(|m| {
                let needle = m.trim().to_lowercase();
                normalized_labels.iter().any(|l| l == &needle)
            }) {
                return Some(status.id.clone());
            }
        }
        None
    };

    find_in(true).or_else(|| find_in(false))
}

pub fn match_status_for_jira_status(
    statuses: &[TodoStatus],
    jira_status_name: &str,
) -> Option<String> {
    let normalized = jira_status_name.trim().to_lowercase();
    if normalized.is_empty() {
        return None;
    }
    let find_in = |prefer_non_todo: bool| -> Option<String> {
        for status in statuses {
            let is_todo_role = status.system_role.as_deref() == Some("todo");
            if prefer_non_todo && is_todo_role {
                continue;
            }
            if !prefer_non_todo && !is_todo_role {
                continue;
            }
            let mapped = parse_all_mapping_values(status.jira_statuses_json.as_deref());
            if mapped.iter().any(|m| m.trim().to_lowercase() == normalized) {
                return Some(status.id.clone());
            }
        }
        None
    };

    find_in(true).or_else(|| find_in(false))
}
