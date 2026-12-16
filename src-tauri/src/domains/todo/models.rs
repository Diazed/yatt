use chrono::NaiveDateTime;
use diesel::prelude::*;
use serde::{Deserialize, Serialize};
use crate::domains::tag::models::Tag;

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::todo_statuses)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct TodoStatus {
    pub id: String,
    pub name: String,
    pub color: Option<String>,
    pub sort_order: i32,
    pub system_role: Option<String>,
    pub gitlab_labels_json: Option<String>,
    pub jira_statuses_json: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct StatusMappingRule {
    pub value: String,
    #[serde(default = "default_true")]
    pub auto_apply: bool,
}

fn default_true() -> bool {
    true
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TodoStatusDto {
    pub id: String,
    pub name: String,
    pub color: Option<String>,
    pub sort_order: i32,
    pub system_role: Option<String>,
    pub gitlab_labels: Vec<String>,
    pub jira_statuses: Vec<String>,
    pub gitlab_label_rules: Vec<StatusMappingRule>,
    pub jira_status_rules: Vec<StatusMappingRule>,
}

pub fn parse_mapping_rules(raw: Option<&str>) -> Vec<StatusMappingRule> {
    let Some(s) = raw else {
        return Vec::new();
    };
    if let Ok(rules) = serde_json::from_str::<Vec<StatusMappingRule>>(s) {
        return rules;
    }
    if let Ok(legacy) = serde_json::from_str::<Vec<String>>(s) {
        return legacy
            .into_iter()
            .map(|value| StatusMappingRule {
                value,
                auto_apply: true,
            })
            .collect();
    }
    Vec::new()
}

pub fn parse_auto_apply_values(raw: Option<&str>) -> Vec<String> {
    parse_mapping_rules(raw)
        .into_iter()
        .filter(|r| r.auto_apply)
        .map(|r| r.value)
        .collect()
}

pub fn parse_all_mapping_values(raw: Option<&str>) -> Vec<String> {
    parse_mapping_rules(raw)
        .into_iter()
        .map(|r| r.value)
        .collect()
}

pub fn parse_json_string_vec(raw: Option<&str>) -> Vec<String> {
    parse_all_mapping_values(raw)
}

pub fn normalize_mapping_rules(
    rules: Option<Vec<StatusMappingRule>>,
    legacy: Option<Vec<String>>,
) -> Option<Option<String>> {
    let items: Vec<StatusMappingRule> = match (rules, legacy) {
        (Some(r), _) => r,
        (None, Some(l)) => l
            .into_iter()
            .map(|value| StatusMappingRule {
                value,
                auto_apply: true,
            })
            .collect(),
        (None, None) => return None,
    };

    let mut cleaned: Vec<StatusMappingRule> = Vec::new();
    for item in items {
        let trimmed = item.value.trim();
        if !trimmed.is_empty()
            && !cleaned
                .iter()
                .any(|existing| existing.value.eq_ignore_ascii_case(trimmed))
        {
            cleaned.push(StatusMappingRule {
                value: trimmed.to_string(),
                auto_apply: item.auto_apply,
            });
        }
    }

    if cleaned.is_empty() {
        Some(None)
    } else {
        Some(serde_json::to_string(&cleaned).ok())
    }
}

pub fn normalize_mapping_list(values: Option<Vec<String>>) -> Option<String> {
    let items = values?;
    let mut cleaned = Vec::new();
    for item in items {
        let trimmed = item.trim();
        if !trimmed.is_empty() && !cleaned.iter().any(|existing: &String| existing.eq_ignore_ascii_case(trimmed)) {
            cleaned.push(trimmed.to_string());
        }
    }
    if cleaned.is_empty() {
        None
    } else {
        serde_json::to_string(&cleaned).ok()
    }
}

impl From<TodoStatus> for TodoStatusDto {
    fn from(status: TodoStatus) -> Self {
        let gitlab_label_rules = parse_mapping_rules(status.gitlab_labels_json.as_deref());
        let jira_status_rules = parse_mapping_rules(status.jira_statuses_json.as_deref());
        let gitlab_labels = gitlab_label_rules.iter().map(|r| r.value.clone()).collect();
        let jira_statuses = jira_status_rules.iter().map(|r| r.value.clone()).collect();
        Self {
            id: status.id,
            name: status.name,
            color: status.color,
            sort_order: status.sort_order,
            system_role: status.system_role,
            gitlab_labels,
            jira_statuses,
            gitlab_label_rules,
            jira_status_rules,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::todos)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct Todo {
    pub id: String,
    pub project_id: Option<String>,
    pub activity_id: Option<String>,
    pub status_id: String,
    pub title: String,
    pub description: Option<String>,
    pub priority: Option<String>,
    pub due_date: Option<String>,
    pub sort_order: i32,
    pub gitlab_repo_id: Option<String>,
    pub gitlab_issue_id: Option<i32>,
    pub gitlab_iid: Option<i32>,
    pub gitlab_url: Option<String>,
    pub gitlab_state: Option<String>,
    pub gitlab_labels_json: Option<String>,
    pub local_completed_while_gitlab_open: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
    pub gitlab_item_type: Option<String>,
    pub jira_project_id: Option<String>,
    pub jira_issue_id: Option<String>,
    pub jira_issue_key: Option<String>,
    pub jira_url: Option<String>,
    pub jira_state: Option<String>,
    pub jira_status_category: Option<String>,
    pub jira_labels_json: Option<String>,
    pub external_assigned_to_me: bool,
    pub external_assignee_name: Option<String>,
    pub estimated_seconds: Option<i32>,
    pub external_logged_seconds: i32,
    pub external_updated_at: Option<String>,
    pub external_comment_count: i32,
    pub has_unread_updates: bool,
    pub unread_reason: Option<String>,
    pub gitlab_confidential: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::todo_checklist_items)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct TodoChecklistItem {
    pub id: String,
    pub todo_id: String,
    pub title: String,
    pub is_checked: bool,
    pub sort_order: i32,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::todo_tags)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct TodoTag {
    pub todo_id: String,
    pub tag_id: String,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::todo_attachments)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct TodoAttachment {
    pub id: String,
    pub todo_id: String,
    pub file_name: String,
    pub mime_type: String,
    pub size_bytes: i32,
    pub storage_path: String,
    pub created_at: NaiveDateTime,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TodoAttachmentDto {
    pub id: String,
    pub todo_id: String,
    pub file_name: String,
    pub mime_type: String,
    pub size_bytes: i32,
    pub created_at: NaiveDateTime,
}

impl From<TodoAttachment> for TodoAttachmentDto {
    fn from(att: TodoAttachment) -> Self {
        Self {
            id: att.id,
            todo_id: att.todo_id,
            file_name: att.file_name,
            mime_type: att.mime_type,
            size_bytes: att.size_bytes,
            created_at: att.created_at,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TodoDto {
    pub id: String,
    pub project_id: Option<String>,
    pub project_name: Option<String>,
    pub activity_id: Option<String>,
    pub activity_name: Option<String>,
    pub activity_color: Option<String>,
    pub status_id: String,
    pub status_name: String,
    pub status_color: Option<String>,
    pub status_system_role: Option<String>,
    pub title: String,
    pub description: Option<String>,
    pub priority: Option<String>,
    pub due_date: Option<String>,
    pub sort_order: i32,
    pub gitlab_repo_id: Option<String>,
    pub gitlab_repo_path: Option<String>,
    pub gitlab_issue_id: Option<i32>,
    pub gitlab_iid: Option<i32>,
    pub gitlab_url: Option<String>,
    pub gitlab_state: Option<String>,
    pub gitlab_labels: Vec<String>,
    pub gitlab_item_type: Option<String>,
    pub gitlab_confidential: bool,
    pub jira_project_id: Option<String>,
    pub jira_project_key: Option<String>,
    pub jira_issue_id: Option<String>,
    pub jira_issue_key: Option<String>,
    pub jira_url: Option<String>,
    pub jira_state: Option<String>,
    pub jira_status_category: Option<String>,
    pub jira_labels: Vec<String>,
    pub external_assigned_to_me: bool,
    pub external_assignee_name: Option<String>,
    pub local_completed_while_gitlab_open: bool,
    pub checklist_items: Vec<TodoChecklistItem>,
    pub tags: Vec<Tag>,
    pub tracked_seconds: i64,
    pub estimated_seconds: Option<i32>,
    pub external_logged_seconds: i32,
    pub external_updated_at: Option<String>,
    pub external_comment_count: i32,
    pub has_unread_updates: bool,
    pub unread_reason: Option<String>,
    pub is_timer_running: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}
