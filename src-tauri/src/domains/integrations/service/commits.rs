use std::collections::HashSet;
use serde::{Deserialize, Serialize};
use crate::db;
use crate::domains::gitlab::client::{self as gl_client, GitLabApiCommit};
use crate::domains::todo::repository as todo_repo;
use crate::error::AppError;
use super::load_gitlab_context;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExternalCommitDto {
    pub sha: String,
    pub short_sha: String,
    pub title: String,
    pub message: Option<String>,
    pub author_name: String,
    pub created_at: String,
    pub web_url: Option<String>,
    pub source: String,
}

fn to_external_commit_dto(commit: GitLabApiCommit, source: &str) -> ExternalCommitDto {
    let short_sha = if commit.short_id.trim().is_empty() {
        commit.id.chars().take(8).collect()
    } else {
        commit.short_id
    };
    let created_at = if !commit.created_at.trim().is_empty() {
        commit.created_at
    } else {
        commit.authored_date.unwrap_or_default()
    };
    ExternalCommitDto {
        sha: commit.id,
        short_sha,
        title: commit.title,
        message: commit.message,
        author_name: if commit.author_name.trim().is_empty() {
            "Unbekannt".to_string()
        } else {
            commit.author_name
        },
        created_at,
        web_url: commit.web_url,
        source: source.to_string(),
    }
}

pub async fn get_external_commits(todo_id: &str) -> Result<Vec<ExternalCommitDto>, AppError> {
    let todo = {
        let mut conn = db::establish_connection();
        todo_repo::get_todo_by_id(&mut conn, todo_id)?
    };

    let (Some(repo_id), Some(iid)) = (todo.gitlab_repo_id.as_deref(), todo.gitlab_iid) else {
        return Ok(Vec::new());
    };

    let (repo, connection, token) = load_gitlab_context(repo_id)?;
    let mut seen_shas: HashSet<String> = HashSet::new();
    let mut commits: Vec<ExternalCommitDto> = Vec::new();

    if todo.gitlab_item_type.as_deref() == Some("merge_request") {
        let mr_commits = gl_client::fetch_merge_request_commits(
            &connection.base_url,
            &token,
            connection.allow_insecure,
            repo.gitlab_project_id,
            iid,
        )
        .await?;
        for c in mr_commits {
            let key = c.id.to_ascii_lowercase();
            if seen_shas.insert(key) {
                commits.push(to_external_commit_dto(c, "merge_request"));
            }
        }
        return Ok(commits);
    }

    let related_mr_iids = gl_client::fetch_issue_related_mr_iids(
        &connection.base_url,
        &token,
        connection.allow_insecure,
        repo.gitlab_project_id,
        iid,
    )
    .await?;

    for mr_iid in related_mr_iids {
        if let Ok(mr_commits) = gl_client::fetch_merge_request_commits(
            &connection.base_url,
            &token,
            connection.allow_insecure,
            repo.gitlab_project_id,
            mr_iid,
        )
        .await
        {
            for c in mr_commits {
                let key = c.id.to_ascii_lowercase();
                if seen_shas.insert(key) {
                    commits.push(to_external_commit_dto(c, "merge_request"));
                }
            }
        }
    }

    let system_notes = gl_client::fetch_issue_system_notes(
        &connection.base_url,
        &token,
        connection.allow_insecure,
        repo.gitlab_project_id,
        iid,
    )
    .await?;

    let note_shas = gl_client::extract_commit_shas_from_system_notes(&system_notes);
    for sha in note_shas {
        let sha_lower = sha.to_ascii_lowercase();
        let already_present = seen_shas
            .iter()
            .any(|existing| existing.starts_with(&sha_lower) || sha_lower.starts_with(existing));
        if already_present {
            continue;
        }
        if let Ok(commit) = gl_client::fetch_commit_by_sha(
            &connection.base_url,
            &token,
            connection.allow_insecure,
            repo.gitlab_project_id,
            &sha,
        )
        .await
        {
            let key = commit.id.to_ascii_lowercase();
            if seen_shas.insert(key) {
                commits.push(to_external_commit_dto(commit, "system_note"));
            }
        }
    }

    commits.sort_by(|a, b| b.created_at.cmp(&a.created_at));
    Ok(commits)
}
