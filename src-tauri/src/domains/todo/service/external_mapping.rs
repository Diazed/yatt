use chrono::{DateTime, Utc};
use super::super::models::{parse_all_mapping_values, Todo, TodoStatus};

pub fn parse_external_timestamp_utc(raw: &str) -> Option<DateTime<Utc>> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return None;
    }
    DateTime::parse_from_rfc3339(trimmed)
        .or_else(|_| DateTime::parse_from_str(trimmed, "%Y-%m-%dT%H:%M:%S%.f%z"))
        .or_else(|_| DateTime::parse_from_str(trimmed, "%Y-%m-%dT%H:%M:%S%z"))
        .map(|dt| dt.with_timezone(&Utc))
        .ok()
}

pub fn same_label_set_json(a: Option<&str>, b: Option<&str>) -> bool {
    if a == b {
        return true;
    }
    let parse_sorted = |raw: Option<&str>| -> Option<Vec<String>> {
        let mut labels: Vec<String> = match raw {
            None => Vec::new(),
            Some(s) if s.trim().is_empty() => Vec::new(),
            Some(s) => serde_json::from_str(s).ok()?,
        };
        labels.sort();
        Some(labels)
    };
    match (parse_sorted(a), parse_sorted(b)) {
        (Some(la), Some(lb)) => la == lb,
        _ => false,
    }
}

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

pub fn detect_external_update_reason(
    prev_updated_at: Option<&str>,
    next_updated_at: Option<&str>,
    prev_comment_count: i32,
    next_comment_count: i32,
    has_field_changes: bool,
    existing_reason: Option<&str>,
) -> Option<String> {
    if next_comment_count > prev_comment_count {
        return Some("Neuer Kommentar".to_string());
    }
    if has_field_changes {
        return Some(existing_reason.unwrap_or("Ticket aktualisiert").to_string());
    }
    let timestamp_advanced = match (prev_updated_at, next_updated_at) {
        (Some(old), Some(new)) => {
            match (
                parse_external_timestamp_utc(old),
                parse_external_timestamp_utc(new),
            ) {
                (Some(prev_dt), Some(next_dt)) => {
                    next_dt.signed_duration_since(prev_dt).num_seconds() > 5
                }
                _ => new > old,
            }
        }
        _ => false,
    };
    if timestamp_advanced {
        Some(existing_reason.unwrap_or("Ticket aktualisiert").to_string())
    } else {
        None
    }
}
