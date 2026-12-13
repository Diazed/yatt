use std::collections::HashSet;
use reqwest::Client;
use crate::error::AppError;
use super::super::models::GitLabApiMergeRequest;
use super::http::{
    build_http_client, map_network_error, normalize_base_url, parse_json_response, parse_scopes,
    validate_token, IID_CHUNK_SIZE, ISSUES_PER_PAGE, MAX_ISSUE_PAGES, PRIVATE_TOKEN_HEADER,
};

async fn fetch_rest_mrs_for_scope(
    client: &Client,
    endpoint: &str,
    clean_token: &str,
    scope: &str,
    gitlab_user_id: Option<i32>,
    label_filter: Option<&str>,
    exclude_label_filter: Option<&str>,
) -> Result<Vec<GitLabApiMergeRequest>, AppError> {
    let mut all_mrs = Vec::new();

    for page in 1..=MAX_ISSUE_PAGES {
        let mut query_params: Vec<(&str, String)> = vec![
            ("state", "opened".to_string()),
            ("per_page", ISSUES_PER_PAGE.to_string()),
            ("page", page.to_string()),
        ];

        match scope {
            "assigned_to_me" => {
                if let Some(uid) = gitlab_user_id {
                    query_params.push(("assignee_id", uid.to_string()));
                } else {
                    query_params.push(("scope", "assigned_to_me".to_string()));
                }
            }
            "reviewer" => {
                if let Some(uid) = gitlab_user_id {
                    query_params.push(("reviewer_id", uid.to_string()));
                }
            }
            "created_by_me" => {
                if let Some(uid) = gitlab_user_id {
                    query_params.push(("author_id", uid.to_string()));
                } else {
                    query_params.push(("scope", "created_by_me".to_string()));
                }
            }
            _ => {}
        }

        if let Some(labels) = label_filter.map(str::trim).filter(|s| !s.is_empty()) {
            query_params.push(("labels", labels.to_string()));
        }
        if let Some(excl) = exclude_label_filter.map(str::trim).filter(|s| !s.is_empty()) {
            query_params.push(("not[labels]", excl.to_string()));
        }

        let response = client
            .get(endpoint)
            .header(PRIVATE_TOKEN_HEADER, clean_token)
            .query(&query_params)
            .send()
            .await
            .map_err(map_network_error)?;

        let has_next_page = response
            .headers()
            .get("x-next-page")
            .and_then(|v| v.to_str().ok())
            .map(|s| !s.trim().is_empty())
            .unwrap_or(true);

        let page_mrs: Vec<GitLabApiMergeRequest> = parse_json_response(response).await?;
        let fetched_count = page_mrs.len();
        all_mrs.extend(page_mrs);

        if !has_next_page || fetched_count < ISSUES_PER_PAGE {
            break;
        }
    }

    Ok(all_mrs)
}

#[allow(clippy::too_many_arguments)]
pub async fn fetch_open_merge_requests(
    base_url: &str,
    token: &str,
    gitlab_project_id: i32,
    mr_sync_scope: &str,
    gitlab_user_id: Option<i32>,
    label_filter: Option<&str>,
    exclude_label_filter: Option<&str>,
) -> Result<Vec<GitLabApiMergeRequest>, AppError> {
    let normalized_url = normalize_base_url(base_url)?;
    let clean_token = validate_token(token)?;
    let client = build_http_client()?;
    let endpoint = format!(
        "{}/api/v4/projects/{}/merge_requests",
        normalized_url, gitlab_project_id
    );

    let scopes = parse_scopes(mr_sync_scope);
    if scopes.contains(&"all") {
        return fetch_rest_mrs_for_scope(
            &client,
            &endpoint,
            clean_token,
            "all",
            gitlab_user_id,
            label_filter,
            exclude_label_filter,
        )
        .await;
    }

    let mut seen_ids = HashSet::new();
    let mut combined = Vec::new();
    for scope in scopes {
        if scope == "reviewer" && gitlab_user_id.is_none() {
            continue;
        }
        let fetched = fetch_rest_mrs_for_scope(
            &client,
            &endpoint,
            clean_token,
            scope,
            gitlab_user_id,
            label_filter,
            exclude_label_filter,
        )
        .await?;
        for mr in fetched {
            if seen_ids.insert(mr.id) {
                combined.push(mr);
            }
        }
    }
    Ok(combined)
}

pub async fn fetch_merge_requests_by_iids(
    base_url: &str,
    token: &str,
    gitlab_project_id: i32,
    iids: &[i32],
) -> Result<Vec<GitLabApiMergeRequest>, AppError> {
    if iids.is_empty() {
        return Ok(Vec::new());
    }

    let normalized_url = normalize_base_url(base_url)?;
    let clean_token = validate_token(token)?;
    let client = build_http_client()?;
    let endpoint = format!(
        "{}/api/v4/projects/{}/merge_requests",
        normalized_url, gitlab_project_id
    );

    let mut unique_iids: Vec<i32> = iids.to_vec();
    unique_iids.sort_unstable();
    unique_iids.dedup();

    let mut resolved = Vec::new();
    for chunk in unique_iids.chunks(IID_CHUNK_SIZE) {
        let mut query_params: Vec<(&str, String)> =
            vec![("per_page", ISSUES_PER_PAGE.to_string())];
        for iid in chunk {
            query_params.push(("iids[]", iid.to_string()));
        }

        let response = client
            .get(&endpoint)
            .header(PRIVATE_TOKEN_HEADER, clean_token)
            .query(&query_params)
            .send()
            .await
            .map_err(map_network_error)?;

        let chunk_mrs: Vec<GitLabApiMergeRequest> = parse_json_response(response).await?;
        resolved.extend(chunk_mrs);
    }

    Ok(resolved)
}
