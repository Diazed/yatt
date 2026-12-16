use std::collections::HashSet;
use reqwest::Client;
use serde::Deserialize;
use serde_json::json;
use crate::error::AppError;
use super::super::models::NormalizedJiraIssue;
use super::http::{
    apply_auth, map_network_error, parse_json_response, prepare_request, ISSUES_PER_PAGE,
    KEY_CHUNK_SIZE, MAX_SEARCH_PAGES,
};
use super::issues_models::{normalize_raw_issue, JiraRawIssue};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct CloudSearchResponse {
    #[serde(default)]
    issues: Vec<JiraRawIssue>,
    next_page_token: Option<String>,
}

#[derive(Debug, Deserialize)]
struct ServerSearchResponse {
    #[serde(default)]
    issues: Vec<JiraRawIssue>,
    total: usize,
}

async fn execute_jql_search(
    client: &Client,
    normalized_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    jql: &str,
) -> Result<Vec<NormalizedJiraIssue>, AppError> {
    let fields = vec![
        "summary",
        "description",
        "status",
        "assignee",
        "labels",
        "duedate",
        "timeoriginalestimate",
        "timespent",
        "priority",
        "updated",
        "comment",
    ];
    let mut results = Vec::new();

    if auth_type == "cloud" {
        let endpoint = format!("{}/rest/api/3/search/jql", normalized_url);
        let mut next_token: Option<String> = None;

        for _ in 0..MAX_SEARCH_PAGES {
            let mut body = json!({
                "jql": jql,
                "fields": fields,
                "maxResults": ISSUES_PER_PAGE,
            });
            if let Some(ref tok) = next_token {
                body.as_object_mut()
                    .unwrap()
                    .insert("nextPageToken".to_string(), json!(tok));
            }

            let req = apply_auth(client.post(&endpoint), auth_type, email, token)
                .header("Accept", "application/json")
                .json(&body);
            let response = req.send().await.map_err(map_network_error)?;
            let page: CloudSearchResponse = parse_json_response(response).await?;
            results.extend(
                page.issues
                    .into_iter()
                    .map(|raw| normalize_raw_issue(normalized_url, raw)),
            );

            next_token = page.next_page_token.filter(|s| !s.trim().is_empty());
            if next_token.is_none() {
                break;
            }
        }
    } else {
        let endpoint = format!("{}/rest/api/2/search", normalized_url);
        let mut start_at: usize = 0;

        for _ in 0..MAX_SEARCH_PAGES {
            let body = json!({
                "jql": jql,
                "fields": fields,
                "startAt": start_at,
                "maxResults": ISSUES_PER_PAGE,
            });

            let req = apply_auth(client.post(&endpoint), auth_type, email, token)
                .header("Accept", "application/json")
                .json(&body);
            let response = req.send().await.map_err(map_network_error)?;
            let page: ServerSearchResponse = parse_json_response(response).await?;
            let count = page.issues.len();
            results.extend(
                page.issues
                    .into_iter()
                    .map(|raw| normalize_raw_issue(normalized_url, raw)),
            );
            start_at += count;
            if count == 0 || start_at >= page.total {
                break;
            }
        }
    }

    Ok(results)
}

pub fn build_open_issues_jql(
    project_key: &str,
    sync_scope: &str,
    jql_filter: Option<&str>,
) -> String {
    let mut parts = vec![
        format!("project = \"{}\"", project_key.replace('"', "")),
        "statusCategory != Done".to_string(),
    ];

    let scopes: Vec<&str> = sync_scope
        .split(',')
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .collect();

    if !scopes.contains(&"all") {
        let mut scope_clauses = Vec::new();
        for scope in &scopes {
            match *scope {
                "assigned_to_me" => scope_clauses.push("assignee = currentUser()"),
                "watched" => scope_clauses.push("watcher = currentUser()"),
                "reported_by_me" => scope_clauses.push("reporter = currentUser()"),
                _ => {}
            }
        }
        if scope_clauses.is_empty() {
            scope_clauses.push("assignee = currentUser()");
        }
        parts.push(format!("({})", scope_clauses.join(" OR ")));
    }

    if let Some(custom) = jql_filter.map(str::trim).filter(|s| !s.is_empty()) {
        parts.push(format!("({})", custom));
    }

    parts.join(" AND ")
}

#[allow(clippy::too_many_arguments)]
pub async fn fetch_open_issues(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    allow_insecure: bool,
    project_key: &str,
    sync_scope: &str,
    jql_filter: Option<&str>,
) -> Result<Vec<NormalizedJiraIssue>, AppError> {
    let (normalized_url, client) =
        prepare_request(base_url, auth_type, email, token, allow_insecure)?;
    let jql = build_open_issues_jql(project_key, sync_scope, jql_filter);
    execute_jql_search(&client, &normalized_url, auth_type, email, token, &jql).await
}

pub async fn fetch_issues_by_keys(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    allow_insecure: bool,
    keys: &[String],
) -> Result<Vec<NormalizedJiraIssue>, AppError> {
    if keys.is_empty() {
        return Ok(Vec::new());
    }
    let (normalized_url, client) =
        prepare_request(base_url, auth_type, email, token, allow_insecure)?;

    let mut seen = HashSet::new();
    let unique_keys: Vec<String> = keys
        .iter()
        .filter(|k| seen.insert((*k).clone()))
        .cloned()
        .collect();

    let mut resolved = Vec::new();
    for chunk in unique_keys.chunks(KEY_CHUNK_SIZE) {
        let quoted: Vec<String> = chunk
            .iter()
            .map(|k| format!("\"{}\"", k.replace('"', "")))
            .collect();
        let jql = format!("key in ({})", quoted.join(","));
        let chunk_res =
            execute_jql_search(&client, &normalized_url, auth_type, email, token, &jql).await?;
        resolved.extend(chunk_res);
    }

    Ok(resolved)
}
