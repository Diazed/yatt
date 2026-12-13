use std::collections::HashSet;
use uuid::Uuid;
use crate::db;
use crate::error::AppError;
use super::super::models::{JiraProject, JiraProjectDto};
use super::super::repository;
use super::connection::normalize_optional_text;

fn validate_sync_scope(sync_scope: &str) -> Result<String, AppError> {
    let allowed = ["assigned_to_me", "watched", "reported_by_me", "all"];
    let mut seen = HashSet::new();
    let mut parts = Vec::new();
    for item in sync_scope.split(',').map(str::trim).filter(|s| !s.is_empty()) {
        if !allowed.contains(&item) {
            return Err(AppError::new(&format!(
                "Ungültiger Jira Sync-Modus '{}'.",
                item
            )));
        }
        if seen.insert(item) {
            parts.push(item);
        }
    }
    if parts.is_empty() {
        Ok("assigned_to_me".to_string())
    } else if parts.contains(&"all") {
        Ok("all".to_string())
    } else {
        Ok(parts.join(","))
    }
}

pub fn get_jira_projects(project_id: Option<String>) -> Result<Vec<JiraProjectDto>, AppError> {
    let mut conn = db::establish_connection();
    repository::get_project_dtos(&mut conn, project_id.as_deref())
}

#[allow(clippy::too_many_arguments)]
pub fn link_jira_project(
    connection_id: String,
    project_id: String,
    default_activity_id: Option<String>,
    jira_project_key: String,
    name: String,
    sync_scope: String,
    jql_filter: Option<String>,
) -> Result<JiraProjectDto, AppError> {
    let trimmed_key = jira_project_key.trim().to_uppercase();
    let trimmed_name = name.trim();
    if trimmed_key.is_empty() || trimmed_name.is_empty() {
        return Err(AppError::new(
            "Jira-Projektschlüssel und Name dürfen nicht leer sein.",
        ));
    }

    let validated_scope = validate_sync_scope(&sync_scope)?;
    let clean_activity_id = normalize_optional_text(default_activity_id);
    let clean_jql = normalize_optional_text(jql_filter);

    let mut conn = db::establish_connection();
    repository::get_connection_by_id(&mut conn, &connection_id)?;

    if repository::find_duplicate_project(&mut conn, &project_id, &connection_id, &trimmed_key)?
        .is_some()
    {
        return Err(AppError::new(
            "Dieses Jira-Projekt ist bereits mit diesem YATT-Projekt verknüpft.",
        ));
    }

    let new_jp = JiraProject {
        id: Uuid::new_v4().to_string(),
        connection_id,
        project_id,
        default_activity_id: clean_activity_id,
        jira_project_key: trimmed_key,
        name: trimmed_name.to_string(),
        sync_scope: validated_scope,
        jql_filter: clean_jql,
        last_synced_at: None,
    };

    let inserted = repository::insert_project(&mut conn, &new_jp)?;
    repository::get_project_dto_by_id(&mut conn, &inserted.id)
}

pub fn update_jira_project(
    id: String,
    default_activity_id: Option<String>,
    sync_scope: String,
    jql_filter: Option<String>,
) -> Result<JiraProjectDto, AppError> {
    let validated_scope = validate_sync_scope(&sync_scope)?;
    let clean_activity_id = normalize_optional_text(default_activity_id);
    let clean_jql = normalize_optional_text(jql_filter);

    let mut conn = db::establish_connection();
    repository::get_project_by_id(&mut conn, &id)?;
    repository::update_project(
        &mut conn,
        &id,
        clean_activity_id.as_deref(),
        &validated_scope,
        clean_jql.as_deref(),
    )?;

    repository::get_project_dto_by_id(&mut conn, &id)
}

pub fn unlink_jira_project(id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    repository::delete_project(&mut conn, &id)
}
