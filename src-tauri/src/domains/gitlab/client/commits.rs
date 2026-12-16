use serde::Deserialize;
use crate::error::AppError;
use super::http::{
    map_network_error, parse_json_response, prepare_request, PRIVATE_TOKEN_HEADER,
};
use super::notes::GitLabApiNote;

#[derive(Debug, Clone, Deserialize)]
pub struct GitLabApiCommit {
    pub id: String,
    #[serde(default)]
    pub short_id: String,
    pub title: String,
    #[serde(default)]
    pub message: Option<String>,
    #[serde(default)]
    pub author_name: String,
    #[serde(default)]
    pub author_email: Option<String>,
    #[serde(default)]
    pub authored_date: Option<String>,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub web_url: Option<String>,
}

#[derive(Debug, Deserialize)]
struct RelatedMergeRequestRef {
    iid: i32,
    #[serde(default)]
    project_id: Option<i32>,
}

pub async fn fetch_merge_request_commits(
    base_url: &str,
    token: &str,
    allow_insecure: bool,
    gitlab_project_id: i32,
    mr_iid: i32,
) -> Result<Vec<GitLabApiCommit>, AppError> {
    let (normalized_url, clean_token, client) = prepare_request(base_url, token, allow_insecure)?;
    let endpoint = format!(
        "{}/api/v4/projects/{}/merge_requests/{}/commits",
        normalized_url, gitlab_project_id, mr_iid
    );

    let response = client
        .get(&endpoint)
        .header(PRIVATE_TOKEN_HEADER, clean_token)
        .query(&[("per_page", "100")])
        .send()
        .await
        .map_err(map_network_error)?;

    parse_json_response(response).await
}

pub async fn fetch_issue_related_mr_iids(
    base_url: &str,
    token: &str,
    allow_insecure: bool,
    gitlab_project_id: i32,
    issue_iid: i32,
) -> Result<Vec<i32>, AppError> {
    let (normalized_url, clean_token, client) = prepare_request(base_url, token, allow_insecure)?;
    let endpoint = format!(
        "{}/api/v4/projects/{}/issues/{}/related_merge_requests",
        normalized_url, gitlab_project_id, issue_iid
    );

    let response = client
        .get(&endpoint)
        .header(PRIVATE_TOKEN_HEADER, clean_token)
        .query(&[("per_page", "100")])
        .send()
        .await
        .map_err(map_network_error)?;

    let mrs: Vec<RelatedMergeRequestRef> = parse_json_response(response).await?;
    let mut iids = Vec::new();
    for mr in mrs {
        if mr.project_id.is_none_or(|pid| pid == gitlab_project_id) && !iids.contains(&mr.iid) {
            iids.push(mr.iid);
        }
    }
    Ok(iids)
}

pub async fn fetch_commit_by_sha(
    base_url: &str,
    token: &str,
    allow_insecure: bool,
    gitlab_project_id: i32,
    sha: &str,
) -> Result<GitLabApiCommit, AppError> {
    let clean_sha = sha.trim();
    if clean_sha.is_empty() || !clean_sha.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err(AppError::new("Ungültiger Commit-SHA."));
    }

    let (normalized_url, clean_token, client) = prepare_request(base_url, token, allow_insecure)?;
    let endpoint = format!(
        "{}/api/v4/projects/{}/repository/commits/{}",
        normalized_url, gitlab_project_id, clean_sha
    );

    let response = client
        .get(&endpoint)
        .header(PRIVATE_TOKEN_HEADER, clean_token)
        .send()
        .await
        .map_err(map_network_error)?;

    parse_json_response(response).await
}

fn clean_sha_token(raw: &str) -> Option<String> {
    let after_at = raw.rsplit('@').next().unwrap_or(raw);
    let trimmed = after_at.trim_matches(|c: char| !c.is_ascii_alphanumeric());
    if (7..=40).contains(&trimmed.len()) && trimmed.chars().all(|c| c.is_ascii_hexdigit()) {
        Some(trimmed.to_ascii_lowercase())
    } else {
        None
    }
}

fn record_sha(shas: &mut Vec<String>, candidate: String) {
    if let Some(existing) = shas
        .iter_mut()
        .find(|s| s.starts_with(&candidate) || candidate.starts_with(s.as_str()))
    {
        if candidate.len() > existing.len() {
            *existing = candidate;
        }
        return;
    }
    shas.push(candidate);
}

pub fn extract_commit_shas_from_system_notes(notes: &[GitLabApiNote]) -> Vec<String> {
    let mut shas = Vec::new();

    for note in notes {
        if !note.system {
            continue;
        }
        let body = note.body.as_str();
        let lower = body.to_ascii_lowercase();

        // 1. Extract from `/commit/<sha>` or `/commits/<sha>` URLs
        for marker in ["/commit/", "/commits/"] {
            let mut search_from = 0;
            while let Some(pos) = lower[search_from..].find(marker) {
                let start = search_from + pos + marker.len();
                let rest = &body[start..];
                let token: String = rest
                    .chars()
                    .take_while(|c| c.is_ascii_hexdigit())
                    .collect();
                if let Some(sha) = clean_sha_token(&token) {
                    record_sha(&mut shas, sha);
                }
                search_from = start;
            }
        }

        // 2. Extract from `commit <sha>` / `commit namespace@<sha>` / `commit [<sha>](...)`
        let mut search_from = 0;
        while let Some(pos) = lower[search_from..].find("commit ") {
            let start = search_from + pos + "commit ".len();
            let rest = body[start..].trim_start();
            let token = rest
                .split(|c: char| c.is_whitespace() || c == '(' || c == ')')
                .next()
                .unwrap_or("");
            let head = token.split(']').next().unwrap_or(token);
            if let Some(sha) = clean_sha_token(head) {
                record_sha(&mut shas, sha);
            }
            search_from = start;
        }

        // 3. Extract from HTML commit list items (`<li><sha> - ...`)
        let mut search_from = 0;
        while let Some(pos) = lower[search_from..].find("<li>") {
            let start = search_from + pos + "<li>".len();
            let rest = body[start..].trim_start();
            let token = rest.split_whitespace().next().unwrap_or("");
            if let Some(sha) = clean_sha_token(token) {
                record_sha(&mut shas, sha);
            }
            search_from = start;
        }
    }

    shas
}
