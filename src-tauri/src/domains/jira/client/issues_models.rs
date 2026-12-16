use serde::Deserialize;
use serde_json::Value;
use super::super::models::{JiraApiStatus, JiraApiUser, NormalizedJiraIssue};
use super::adf::{extract_jira_description, map_jira_priority};

#[derive(Debug, Deserialize)]
pub(super) struct JiraRawIssue {
    id: String,
    key: String,
    fields: JiraRawFields,
}

#[derive(Debug, Deserialize)]
struct JiraRawFields {
    summary: String,
    description: Option<Value>,
    status: JiraApiStatus,
    assignee: Option<JiraApiUser>,
    #[serde(default)]
    labels: Vec<String>,
    duedate: Option<String>,
    timeoriginalestimate: Option<i32>,
    timespent: Option<i32>,
    priority: Option<JiraRawPriority>,
    updated: Option<String>,
    comment: Option<JiraRawCommentContainer>,
}

#[derive(Debug, Deserialize)]
struct JiraRawCommentContainer {
    total: Option<i32>,
    #[serde(default)]
    comments: Vec<Value>,
}

#[derive(Debug, Deserialize)]
struct JiraRawPriority {
    name: Option<String>,
}

pub(super) fn normalize_raw_issue(
    normalized_base_url: &str,
    raw: JiraRawIssue,
) -> NormalizedJiraIssue {
    let status_category = raw
        .fields
        .status
        .status_category
        .as_ref()
        .and_then(|c| c.key.as_deref())
        .unwrap_or("indeterminate")
        .to_ascii_lowercase();

    let assignee_id = raw.fields.assignee.as_ref().and_then(JiraApiUser::effective_id);
    let assignee_name = raw.fields.assignee.as_ref().and_then(|u| {
        u.display_name
            .as_deref()
            .or(u.name.as_deref())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string)
    });

    let comment_count = raw
        .fields
        .comment
        .as_ref()
        .map(|c| c.total.unwrap_or(c.comments.len() as i32).max(0))
        .unwrap_or(0);

    NormalizedJiraIssue {
        id: raw.id,
        web_url: format!("{}/browse/{}", normalized_base_url, raw.key),
        key: raw.key,
        summary: raw.fields.summary,
        description: extract_jira_description(raw.fields.description.as_ref()),
        status_name: raw.fields.status.name,
        status_category,
        labels: raw.fields.labels,
        due_date: raw.fields.duedate,
        estimated_seconds: raw.fields.timeoriginalestimate.filter(|s| *s > 0),
        logged_seconds: raw.fields.timespent.unwrap_or(0).max(0),
        priority: map_jira_priority(raw.fields.priority.as_ref().and_then(|p| p.name.as_deref())),
        assignee_id,
        assignee_name,
        updated_at: raw.fields.updated,
        comment_count,
    }
}
