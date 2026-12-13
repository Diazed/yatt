use std::collections::HashSet;
use reqwest::Client;
use crate::error::AppError;
use super::super::models::GitLabApiIssue;
use super::http::{
    build_http_client, map_network_error, normalize_base_url, parse_json_response, parse_scopes,
    validate_token, IID_CHUNK_SIZE, ISSUES_PER_PAGE, MAX_ISSUE_PAGES, PRIVATE_TOKEN_HEADER,
};
use super::issues_graphql::fetch_explicitly_subscribed_issues;

async fn fetch_rest_issues_for_scope(
    client: &Client,
    endpoint: &str,
    clean_token: &str,
    scope: &str,
    gitlab_user_id: Option<i32>,
    label_filter: Option<&str>,
    exclude_label_filter: Option<&str>,
) -> Result<Vec<GitLabApiIssue>, AppError> {
    let mut all_issues = Vec::new();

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

        let page_issues: Vec<GitLabApiIssue> = parse_json_response(response).await?;
        let fetched_count = page_issues.len();
        all_issues.extend(page_issues);

        if !has_next_page || fetched_count < ISSUES_PER_PAGE {
            break;
        }
    }

    Ok(all_issues)
}

#[allow(clippy::too_many_arguments)]
pub async fn fetch_open_issues(
    base_url: &str,
    token: &str,
    gitlab_project_id: i32,
    path_with_namespace: &str,
    sync_scope: &str,
    gitlab_user_id: Option<i32>,
    label_filter: Option<&str>,
    exclude_label_filter: Option<&str>,
) -> Result<Vec<GitLabApiIssue>, AppError> {
    let normalized_url = normalize_base_url(base_url)?;
    let clean_token = validate_token(token)?;
    let client = build_http_client()?;
    let endpoint = format!(
        "{}/api/v4/projects/{}/issues",
        normalized_url, gitlab_project_id
    );

    let scopes = parse_scopes(sync_scope);
    if scopes.contains(&"all") {
        return fetch_rest_issues_for_scope(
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
        let fetched = if scope == "explicitly_subscribed" {
            fetch_explicitly_subscribed_issues(
                &client,
                &normalized_url,
                clean_token,
                path_with_namespace,
                label_filter,
                exclude_label_filter,
            )
            .await?
        } else {
            fetch_rest_issues_for_scope(
                &client,
                &endpoint,
                clean_token,
                scope,
                gitlab_user_id,
                label_filter,
                exclude_label_filter,
            )
            .await?
        };

        for issue in fetched {
            if seen_ids.insert(issue.id) {
                combined.push(issue);
            }
        }
    }

    Ok(combined)
}

pub async fn fetch_issues_by_iids(
    base_url: &str,
    token: &str,
    gitlab_project_id: i32,
    iids: &[i32],
) -> Result<Vec<GitLabApiIssue>, AppError> {
    if iids.is_empty() {
        return Ok(Vec::new());
    }

    let normalized_url = normalize_base_url(base_url)?;
    let clean_token = validate_token(token)?;
    let client = build_http_client()?;
    let endpoint = format!(
        "{}/api/v4/projects/{}/issues",
        normalized_url, gitlab_project_id
    );

    let mut unique_iids: Vec<i32> = iids.to_vec();
    unique_iids.sort_unstable();
    unique_iids.dedup();

    let mut resolved_issues = Vec::new();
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

        let chunk_issues: Vec<GitLabApiIssue> = parse_json_response(response).await?;
        resolved_issues.extend(chunk_issues);
    }

    Ok(resolved_issues)
}
