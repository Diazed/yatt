use chrono::NaiveDateTime;
use diesel::prelude::*;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::jira_connections)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct JiraConnection {
    pub id: String,
    pub name: String,
    pub base_url: String,
    pub auth_type: String,
    pub email: Option<String>,
    pub account_id: Option<String>,
    pub display_name: Option<String>,
    pub created_at: NaiveDateTime,
    pub allow_insecure: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::jira_projects)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct JiraProject {
    pub id: String,
    pub connection_id: String,
    pub project_id: String,
    pub default_activity_id: Option<String>,
    pub jira_project_key: String,
    pub name: String,
    pub sync_scope: String,
    pub jql_filter: Option<String>,
    pub last_synced_at: Option<NaiveDateTime>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JiraConnectionDto {
    pub id: String,
    pub name: String,
    pub base_url: String,
    pub auth_type: String,
    pub email: Option<String>,
    pub account_id: Option<String>,
    pub display_name: Option<String>,
    pub has_token: bool,
    pub created_at: NaiveDateTime,
    pub allow_insecure: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JiraUserTestDto {
    pub account_id: String,
    pub display_name: Option<String>,
    pub email: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JiraRemoteProjectDto {
    pub id: String,
    pub key: String,
    pub name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JiraProjectDto {
    pub id: String,
    pub connection_id: String,
    pub connection_name: String,
    pub project_id: String,
    pub project_name: Option<String>,
    pub default_activity_id: Option<String>,
    pub default_activity_name: Option<String>,
    pub jira_project_key: String,
    pub name: String,
    pub sync_scope: String,
    pub jql_filter: Option<String>,
    pub last_synced_at: Option<NaiveDateTime>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct JiraApiUser {
    #[serde(rename = "accountId")]
    pub account_id: Option<String>,
    pub key: Option<String>,
    pub name: Option<String>,
    #[serde(rename = "displayName")]
    pub display_name: Option<String>,
    #[serde(rename = "emailAddress")]
    pub email_address: Option<String>,
}

impl JiraApiUser {
    pub fn effective_id(&self) -> Option<String> {
        self.account_id
            .as_deref()
            .or(self.name.as_deref())
            .or(self.key.as_deref())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(str::to_string)
    }
}

#[derive(Debug, Clone)]
pub struct NormalizedJiraIssue {
    pub id: String,
    pub key: String,
    pub summary: String,
    pub description: Option<String>,
    pub status_name: String,
    pub status_category: String,
    pub labels: Vec<String>,
    pub due_date: Option<String>,
    pub estimated_seconds: Option<i32>,
    pub logged_seconds: i32,
    pub priority: Option<String>,
    pub assignee_id: Option<String>,
    pub assignee_name: Option<String>,
    pub web_url: String,
    pub updated_at: Option<String>,
    pub comment_count: i32,
}

#[derive(Debug, Clone, Deserialize)]
pub struct JiraApiTransition {
    pub id: String,
    pub name: String,
    pub to: JiraApiStatus,
}

#[derive(Debug, Clone, Deserialize)]
pub struct JiraApiStatus {
    pub name: String,
    #[serde(rename = "statusCategory")]
    pub status_category: Option<JiraApiStatusCategory>,
}

#[derive(Debug, Clone, Deserialize)]
pub struct JiraApiStatusCategory {
    pub key: Option<String>,
}
