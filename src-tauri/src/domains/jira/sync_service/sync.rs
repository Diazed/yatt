use std::collections::HashSet;
use crate::db;
use crate::domains::gitlab::models::SyncResultDto;
use crate::error::AppError;
use super::super::{client, keyring_store, repository};
use super::reconcile::reconcile_jira_issues;

pub async fn sync_single_project(jira_project_id: &str) -> Result<SyncResultDto, AppError> {
    let (jira_project, connection, local_open) = {
        let mut conn = db::establish_connection();
        let jp = repository::get_project_by_id(&mut conn, jira_project_id)?;
        let jc = repository::get_connection_by_id(&mut conn, &jp.connection_id)?;
        let local = repository::get_local_open_jira_issues(&mut conn, &jp.id)?;
        (jp, jc, local)
    };

    let token = keyring_store::get_token(&connection.id)?;
    let open_issues = client::fetch_open_issues(
        &connection.base_url,
        &connection.auth_type,
        connection.email.as_deref(),
        &token,
        connection.allow_insecure,
        &jira_project.jira_project_key,
        &jira_project.sync_scope,
        jira_project.jql_filter.as_deref(),
    )
    .await?;

    let fetched_ids: HashSet<&str> = open_issues.iter().map(|i| i.id.as_str()).collect();
    let disappeared_keys: Vec<String> = local_open
        .into_iter()
        .filter(|(id, _)| !fetched_ids.contains(id.as_str()))
        .map(|(_, key)| key)
        .collect();

    let disappeared_issues = if disappeared_keys.is_empty() {
        Vec::new()
    } else {
        client::fetch_issues_by_keys(
            &connection.base_url,
            &connection.auth_type,
            connection.email.as_deref(),
            &token,
            connection.allow_insecure,
            &disappeared_keys,
        )
        .await?
    };

    let mut conn = db::establish_connection();
    reconcile_jira_issues(&mut conn, &jira_project, &open_issues, &disappeared_issues)
}

pub async fn sync_all_projects() -> Result<SyncResultDto, AppError> {
    let projects = {
        let mut conn = db::establish_connection();
        repository::get_all_projects(&mut conn)?
    };

    let mut aggregate = SyncResultDto::default();
    for jp in projects {
        match sync_single_project(&jp.id).await {
            Ok(stats) => {
                aggregate.synced_repos += stats.synced_repos;
                aggregate.created_todos += stats.created_todos;
                aggregate.updated_todos += stats.updated_todos;
                aggregate.closed_todos += stats.closed_todos;
                aggregate.reopened_todos += stats.reopened_todos;
                aggregate.errors.extend(stats.errors);
            }
            Err(err) => {
                aggregate
                    .errors
                    .push(format!("Jira {}: {}", jp.jira_project_key, err.code));
            }
        }
    }

    Ok(aggregate)
}
