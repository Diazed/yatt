use std::collections::HashSet;
use serde::Deserialize;
use crate::error::AppError;
use super::super::models::{JiraApiStatus, JiraApiUser, JiraRemoteProjectDto};
use super::http::{
    api_prefix, apply_auth, map_network_error, parse_json_response, prepare_request,
};

pub async fn verify_user(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    allow_insecure: bool,
) -> Result<JiraApiUser, AppError> {
    let (normalized_url, client) =
        prepare_request(base_url, auth_type, email, token, allow_insecure)?;

    let endpoint = format!("{}{}/myself", normalized_url, api_prefix(auth_type));
    let req = apply_auth(client.get(&endpoint), auth_type, email, token)
        .header("Accept", "application/json");
    let response = req.send().await.map_err(map_network_error)?;
    parse_json_response(response).await
}

#[derive(Debug, Deserialize)]
struct CloudProjectSearchPage {
    #[serde(default)]
    values: Vec<JiraRemoteProjectDto>,
}

pub async fn search_remote_projects(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    allow_insecure: bool,
    search: Option<&str>,
) -> Result<Vec<JiraRemoteProjectDto>, AppError> {
    let (normalized_url, client) =
        prepare_request(base_url, auth_type, email, token, allow_insecure)?;

    if auth_type == "cloud" {
        let endpoint = format!("{}/rest/api/3/project/search", normalized_url);
        let mut query: Vec<(&str, String)> = vec![("maxResults", "50".to_string())];
        if let Some(term) = search.map(str::trim).filter(|s| !s.is_empty()) {
            query.push(("query", term.to_string()));
        }
        let req = apply_auth(client.get(&endpoint), auth_type, email, token)
            .header("Accept", "application/json")
            .query(&query);
        let response = req.send().await.map_err(map_network_error)?;
        let page: CloudProjectSearchPage = parse_json_response(response).await?;
        Ok(page.values)
    } else {
        let endpoint = format!("{}/rest/api/2/project", normalized_url);
        let req = apply_auth(client.get(&endpoint), auth_type, email, token)
            .header("Accept", "application/json");
        let response = req.send().await.map_err(map_network_error)?;
        let mut projects: Vec<JiraRemoteProjectDto> = parse_json_response(response).await?;
        if let Some(term) = search.map(str::trim).filter(|s| !s.is_empty()) {
            let needle = term.to_ascii_lowercase();
            projects.retain(|p| {
                p.name.to_ascii_lowercase().contains(&needle)
                    || p.key.to_ascii_lowercase().contains(&needle)
            });
        }
        projects.truncate(50);
        Ok(projects)
    }
}

#[derive(Debug, Deserialize)]
struct ProjectIssueTypeStatuses {
    #[serde(default)]
    statuses: Vec<JiraApiStatus>,
}

pub async fn fetch_project_statuses(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    allow_insecure: bool,
    project_key: &str,
) -> Result<Vec<String>, AppError> {
    let (normalized_url, client) =
        prepare_request(base_url, auth_type, email, token, allow_insecure)?;

    let endpoint = format!(
        "{}{}/project/{}/statuses",
        normalized_url,
        api_prefix(auth_type),
        project_key.trim()
    );
    let req = apply_auth(client.get(&endpoint), auth_type, email, token)
        .header("Accept", "application/json");
    let response = req.send().await.map_err(map_network_error)?;
    let issue_types: Vec<ProjectIssueTypeStatuses> = parse_json_response(response).await?;

    let mut seen = HashSet::new();
    let mut names = Vec::new();
    for it in issue_types {
        for status in it.statuses {
            let trimmed = status.name.trim();
            if !trimmed.is_empty() && seen.insert(trimmed.to_lowercase()) {
                names.push(trimmed.to_string());
            }
        }
    }
    Ok(names)
}
