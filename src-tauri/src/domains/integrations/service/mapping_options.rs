use std::collections::HashMap;
use serde::{Deserialize, Serialize};
use crate::db;
use crate::domains::gitlab::models::SyncResultDto;
use crate::domains::gitlab::{
    client as gl_client, keyring_store as gl_keyring, repository as gl_repo,
    sync_service as gl_sync,
};
use crate::domains::jira::{
    client as jira_client, keyring_store as jira_keyring, repository as jira_repo,
    sync_service as jira_sync,
};
use crate::error::AppError;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExternalMappingOptionsDto {
    pub gitlab_labels: Vec<String>,
    pub jira_statuses: Vec<String>,
}

pub(super) fn push_unique_ci(
    target: &mut HashMap<String, String>,
    values: impl IntoIterator<Item = String>,
) {
    for raw in values {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            continue;
        }
        target
            .entry(trimmed.to_lowercase())
            .or_insert_with(|| trimmed.to_string());
    }
}

pub(super) fn sorted_ci_values(map: HashMap<String, String>) -> Vec<String> {
    let mut list: Vec<String> = map.into_values().collect();
    list.sort_by_key(|s| s.to_lowercase());
    list
}

pub async fn get_external_mapping_options() -> Result<ExternalMappingOptionsDto, AppError> {
    let (gl_targets, jira_targets) = {
        let mut conn = db::establish_connection();
        let gl_repos = gl_repo::get_all_repos(&mut conn).unwrap_or_default();
        let gl_conns = gl_repo::get_connections(&mut conn).unwrap_or_default();
        let gl_conn_map: HashMap<String, _> =
            gl_conns.into_iter().map(|c| (c.id.clone(), c)).collect();

        let gl_list: Vec<(String, String, bool, i32)> = gl_repos
            .into_iter()
            .filter_map(|r| {
                let c = gl_conn_map.get(&r.connection_id)?;
                Some((
                    c.id.clone(),
                    c.base_url.clone(),
                    c.allow_insecure,
                    r.gitlab_project_id,
                ))
            })
            .collect();

        let jira_projects = jira_repo::get_all_projects(&mut conn).unwrap_or_default();
        let jira_conns = jira_repo::get_connections(&mut conn).unwrap_or_default();
        let jira_conn_map: HashMap<String, _> =
            jira_conns.into_iter().map(|c| (c.id.clone(), c)).collect();

        let jira_list: Vec<(String, String, String, Option<String>, bool, String)> = jira_projects
            .into_iter()
            .filter_map(|p| {
                let c = jira_conn_map.get(&p.connection_id)?;
                Some((
                    c.id.clone(),
                    c.base_url.clone(),
                    c.auth_type.clone(),
                    c.email.clone(),
                    c.allow_insecure,
                    p.jira_project_key,
                ))
            })
            .collect();

        (gl_list, jira_list)
    };

    let mut gitlab_labels_map: HashMap<String, String> = HashMap::new();
    for (conn_id, base_url, allow_insecure, gitlab_project_id) in gl_targets {
        if let Ok(token) = gl_keyring::get_token(&conn_id) {
            if let Ok(labels) =
                gl_client::fetch_project_labels(&base_url, &token, allow_insecure, gitlab_project_id)
                    .await
            {
                push_unique_ci(&mut gitlab_labels_map, labels);
            }
        }
    }

    let mut jira_statuses_map: HashMap<String, String> = HashMap::new();
    for (conn_id, base_url, auth_type, email, allow_insecure, project_key) in jira_targets {
        if let Ok(token) = jira_keyring::get_token(&conn_id) {
            if let Ok(statuses) = jira_client::fetch_project_statuses(
                &base_url,
                &auth_type,
                email.as_deref(),
                &token,
                allow_insecure,
                &project_key,
            )
            .await
            {
                push_unique_ci(&mut jira_statuses_map, statuses);
            }
        }
    }

    Ok(ExternalMappingOptionsDto {
        gitlab_labels: sorted_ci_values(gitlab_labels_map),
        jira_statuses: sorted_ci_values(jira_statuses_map),
    })
}

pub async fn sync_all_integrations() -> Result<SyncResultDto, AppError> {
    let gl_res = gl_sync::sync_all_repos().await?;
    let jira_res = jira_sync::sync_all_projects().await?;

    let mut combined = SyncResultDto {
        synced_repos: gl_res.synced_repos + jira_res.synced_repos,
        created_todos: gl_res.created_todos + jira_res.created_todos,
        updated_todos: gl_res.updated_todos + jira_res.updated_todos,
        closed_todos: gl_res.closed_todos + jira_res.closed_todos,
        reopened_todos: gl_res.reopened_todos + jira_res.reopened_todos,
        errors: gl_res.errors,
    };
    combined.errors.extend(jira_res.errors);
    Ok(combined)
}
