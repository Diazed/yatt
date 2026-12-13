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
pub struct TodoStatusDto {
    pub id: String,
    pub name: String,
    pub color: Option<String>,
    pub sort_order: i32,
    pub system_role: Option<String>,
    pub gitlab_labels: Vec<String>,
    pub jira_statuses: Vec<String>,
}

pub fn parse_json_string_vec(raw: Option<&str>) -> Vec<String> {
    raw.and_then(|s| serde_json::from_str::<Vec<String>>(s).ok())
        .unwrap_or_default()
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
        let gitlab_labels = parse_json_string_vec(status.gitlab_labels_json.as_deref());
        let jira_statuses = parse_json_string_vec(status.jira_statuses_json.as_deref());
        Self {
            id: status.id,
            name: status.name,
            color: status.color,
            sort_order: status.sort_order,
            system_role: status.system_role,
            gitlab_labels,
            jira_statuses,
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
    pub is_timer_running: bool,
    pub created_at: NaiveDateTime,
    pub updated_at: NaiveDateTime,
}
