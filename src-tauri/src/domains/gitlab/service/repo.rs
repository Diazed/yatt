use std::collections::HashSet;
use uuid::Uuid;
use crate::db;
use crate::error::AppError;
use super::super::models::{GitLabRepo, GitLabRepoDto};
use super::super::repository;

fn normalize_optional_text(value: Option<String>) -> Option<String> {
    value.map(|s| s.trim().to_string()).filter(|s| !s.is_empty())
}

fn validate_scope_list(
    raw: &str,
    allowed: &[&str],
    default_scope: &str,
    label: &str,
) -> Result<String, AppError> {
    let mut seen = HashSet::new();
    let mut parts = Vec::new();
    for item in raw.split(',').map(str::trim).filter(|s| !s.is_empty()) {
        if !allowed.contains(&item) {
            return Err(AppError::new(&format!(
                "Ungültiger {}-Modus '{}'. Unterstützt werden: {}.",
                label,
                item,
                allowed.join(", ")
            )));
        }
        if seen.insert(item) {
            parts.push(item);
        }
    }
    if parts.is_empty() {
        Ok(default_scope.to_string())
    } else if parts.contains(&"all") {
        Ok("all".to_string())
    } else {
        Ok(parts.join(","))
    }
}

fn validate_sync_scope(sync_scope: &str) -> Result<String, AppError> {
    validate_scope_list(
        sync_scope,
        &["assigned_to_me", "explicitly_subscribed", "created_by_me", "all"],
        "assigned_to_me",
        "Issue-Sync",
    )
}

fn validate_mr_sync_scope(mr_sync_scope: Option<&str>) -> Result<String, AppError> {
    validate_scope_list(
        mr_sync_scope.unwrap_or("assigned_to_me,reviewer"),
        &["assigned_to_me", "reviewer", "created_by_me", "all"],
        "assigned_to_me,reviewer",
        "MR-Sync",
    )
}

pub fn get_gitlab_repos(project_id: Option<String>) -> Result<Vec<GitLabRepoDto>, AppError> {
    let mut conn = db::establish_connection();
    repository::get_repo_dtos(&mut conn, project_id.as_deref())
}

#[allow(clippy::too_many_arguments)]
pub fn link_gitlab_repo(
    connection_id: String,
    project_id: String,
    default_activity_id: Option<String>,
    gitlab_project_id: i32,
    path_with_namespace: String,
    name: String,
    sync_scope: String,
    label_filter: Option<String>,
    exclude_label_filter: Option<String>,
    sync_merge_requests: Option<bool>,
    mr_sync_scope: Option<String>,
) -> Result<GitLabRepoDto, AppError> {
    let trimmed_path = path_with_namespace.trim();
    let trimmed_name = name.trim();
    if trimmed_path.is_empty() || trimmed_name.is_empty() {
        return Err(AppError::new(
            "Repository-Pfad und Name dürfen nicht leer sein.",
        ));
    }

    let validated_scope = validate_sync_scope(&sync_scope)?;
    let validated_mr_scope = validate_mr_sync_scope(mr_sync_scope.as_deref())?;
    let clean_activity_id = normalize_optional_text(default_activity_id);
    let clean_label_filter = normalize_optional_text(label_filter);
    let clean_exclude_label_filter = normalize_optional_text(exclude_label_filter);

    let mut conn = db::establish_connection();
    repository::get_connection_by_id(&mut conn, &connection_id)?;

    if repository::find_duplicate_repo(&mut conn, &project_id, &connection_id, gitlab_project_id)?
        .is_some()
    {
        return Err(AppError::new(
            "Dieses GitLab-Repository ist bereits mit diesem Projekt verknüpft.",
        ));
    }

    let new_repo = GitLabRepo {
        id: Uuid::new_v4().to_string(),
        connection_id,
        project_id,
        default_activity_id: clean_activity_id,
        gitlab_project_id,
        path_with_namespace: trimmed_path.to_string(),
        name: trimmed_name.to_string(),
        sync_scope: validated_scope,
        label_filter: clean_label_filter,
        last_synced_at: None,
        exclude_label_filter: clean_exclude_label_filter,
        sync_merge_requests: sync_merge_requests.unwrap_or(false),
        mr_sync_scope: validated_mr_scope,
    };

    let inserted = repository::insert_repo(&mut conn, &new_repo)?;
    repository::get_repo_dto_by_id(&mut conn, &inserted.id)
}

#[allow(clippy::too_many_arguments)]
pub fn update_gitlab_repo(
    id: String,
    default_activity_id: Option<String>,
    sync_scope: String,
    label_filter: Option<String>,
    exclude_label_filter: Option<String>,
    sync_merge_requests: Option<bool>,
    mr_sync_scope: Option<String>,
) -> Result<GitLabRepoDto, AppError> {
    let validated_scope = validate_sync_scope(&sync_scope)?;
    let validated_mr_scope = validate_mr_sync_scope(mr_sync_scope.as_deref())?;
    let clean_activity_id = normalize_optional_text(default_activity_id);
    let clean_label_filter = normalize_optional_text(label_filter);
    let clean_exclude_label_filter = normalize_optional_text(exclude_label_filter);

    let mut conn = db::establish_connection();
    let existing = repository::get_repo_by_id(&mut conn, &id)?;

    repository::update_repo(
        &mut conn,
        &id,
        clean_activity_id.as_deref(),
        &validated_scope,
        clean_label_filter.as_deref(),
        clean_exclude_label_filter.as_deref(),
        sync_merge_requests.unwrap_or(existing.sync_merge_requests),
        &validated_mr_scope,
    )?;

    repository::get_repo_dto_by_id(&mut conn, &id)
}

pub fn unlink_gitlab_repo(id: String) -> Result<(), AppError> {
    let mut conn = db::establish_connection();
    repository::delete_repo(&mut conn, &id)
}
