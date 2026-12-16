use std::collections::HashSet;
use crate::db;
use crate::error::AppError;
use super::super::models::SyncResultDto;
use super::super::{client, keyring_store, repository};
use super::reconcile::{reconcile_repo_issues, reconcile_repo_merge_requests};

pub async fn sync_single_repo(repo_id: &str) -> Result<SyncResultDto, AppError> {
    let (repo, connection, local_open_issues, local_open_mrs) = {
        let mut conn = db::establish_connection();
        let repo = repository::get_repo_by_id(&mut conn, repo_id)?;
        let connection = repository::get_connection_by_id(&mut conn, &repo.connection_id)?;
        let local_issues = repository::get_local_open_repo_issues(&mut conn, &repo.id)?;
        let local_mrs = if repo.sync_merge_requests {
            repository::get_local_open_repo_merge_requests(&mut conn, &repo.id)?
        } else {
            Vec::new()
        };
        (repo, connection, local_issues, local_mrs)
    };

    let token = keyring_store::get_token(&connection.id)?;

    let open_issues = client::fetch_open_issues(
        &connection.base_url,
        &token,
        connection.allow_insecure,
        repo.gitlab_project_id,
        &repo.path_with_namespace,
        &repo.sync_scope,
        connection.gitlab_user_id,
        repo.label_filter.as_deref(),
        repo.exclude_label_filter.as_deref(),
    )
    .await?;

    let fetched_open_ids: HashSet<i32> = open_issues.iter().map(|i| i.id).collect();
    let disappeared_iids: Vec<i32> = local_open_issues
        .into_iter()
        .filter(|(issue_id, _)| !fetched_open_ids.contains(issue_id))
        .map(|(_, iid)| iid)
        .collect();

    let disappeared_issues = if disappeared_iids.is_empty() {
        Vec::new()
    } else {
        client::fetch_issues_by_iids(
            &connection.base_url,
            &token,
            connection.allow_insecure,
            repo.gitlab_project_id,
            &disappeared_iids,
        )
        .await?
    };

    let (open_mrs, disappeared_mrs) = if repo.sync_merge_requests {
        let fetched_mrs = client::fetch_open_merge_requests(
            &connection.base_url,
            &token,
            connection.allow_insecure,
            repo.gitlab_project_id,
            &repo.mr_sync_scope,
            connection.gitlab_user_id,
            repo.label_filter.as_deref(),
            repo.exclude_label_filter.as_deref(),
        )
        .await?;

        let fetched_mr_ids: HashSet<i32> = fetched_mrs.iter().map(|m| m.id).collect();
        let disappeared_mr_iids: Vec<i32> = local_open_mrs
            .into_iter()
            .filter(|(mr_id, _)| !fetched_mr_ids.contains(mr_id))
            .map(|(_, iid)| iid)
            .collect();

        let dis_mrs = if disappeared_mr_iids.is_empty() {
            Vec::new()
        } else {
            client::fetch_merge_requests_by_iids(
                &connection.base_url,
                &token,
                connection.allow_insecure,
                repo.gitlab_project_id,
                &disappeared_mr_iids,
            )
            .await?
        };
        (fetched_mrs, dis_mrs)
    } else {
        (Vec::new(), Vec::new())
    };

    let mut conn = db::establish_connection();
    let mut result = reconcile_repo_issues(&mut conn, &repo, &open_issues, &disappeared_issues)?;
    if repo.sync_merge_requests {
        let mr_res = reconcile_repo_merge_requests(&mut conn, &repo, &open_mrs, &disappeared_mrs)?;
        result.created_todos += mr_res.created_todos;
        result.updated_todos += mr_res.updated_todos;
        result.closed_todos += mr_res.closed_todos;
        result.reopened_todos += mr_res.reopened_todos;
        result.errors.extend(mr_res.errors);
    }

    Ok(result)
}

pub async fn sync_all_repos() -> Result<SyncResultDto, AppError> {
    let repos = {
        let mut conn = db::establish_connection();
        repository::get_all_repos(&mut conn)?
    };

    let mut aggregate = SyncResultDto::default();
    for repo in repos {
        match sync_single_repo(&repo.id).await {
            Ok(repo_stats) => {
                aggregate.synced_repos += repo_stats.synced_repos;
                aggregate.created_todos += repo_stats.created_todos;
                aggregate.updated_todos += repo_stats.updated_todos;
                aggregate.closed_todos += repo_stats.closed_todos;
                aggregate.reopened_todos += repo_stats.reopened_todos;
                aggregate.errors.extend(repo_stats.errors);
            }
            Err(err) => {
                aggregate
                    .errors
                    .push(format!("{}: {}", repo.path_with_namespace, err.code));
            }
        }
    }

    Ok(aggregate)
}
