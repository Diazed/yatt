use crate::error::AppError;
use super::super::models::{GitLabApiLabel, GitLabApiUser, GitLabRemoteProjectDto};
use super::http::{
    build_http_client, map_network_error, normalize_base_url, parse_json_response, validate_token,
    PRIVATE_TOKEN_HEADER,
};

pub async fn verify_user(base_url: &str, token: &str) -> Result<GitLabApiUser, AppError> {
    let normalized_url = normalize_base_url(base_url)?;
    let clean_token = validate_token(token)?;
    let client = build_http_client()?;

    let endpoint = format!("{}/api/v4/user", normalized_url);
    let response = client
        .get(&endpoint)
        .header(PRIVATE_TOKEN_HEADER, clean_token)
        .send()
        .await
        .map_err(map_network_error)?;

    parse_json_response(response).await
}

pub async fn search_member_projects(
    base_url: &str,
    token: &str,
    search: Option<&str>,
) -> Result<Vec<GitLabRemoteProjectDto>, AppError> {
    let normalized_url = normalize_base_url(base_url)?;
    let clean_token = validate_token(token)?;
    let client = build_http_client()?;

    let endpoint = format!("{}/api/v4/projects", normalized_url);
    let mut query_params: Vec<(&str, String)> = vec![
        ("membership", "true".to_string()),
        ("simple", "true".to_string()),
        ("archived", "false".to_string()),
        ("order_by", "last_activity_at".to_string()),
        ("sort", "desc".to_string()),
        ("per_page", "50".to_string()),
    ];

    if let Some(term) = search.map(str::trim).filter(|s| !s.is_empty()) {
        query_params.push(("search", term.to_string()));
    }

    let response = client
        .get(&endpoint)
        .header(PRIVATE_TOKEN_HEADER, clean_token)
        .query(&query_params)
        .send()
        .await
        .map_err(map_network_error)?;

    parse_json_response(response).await
}

pub async fn fetch_project_labels(
    base_url: &str,
    token: &str,
    gitlab_project_id: i32,
) -> Result<Vec<String>, AppError> {
    let normalized_url = normalize_base_url(base_url)?;
    let clean_token = validate_token(token)?;
    let client = build_http_client()?;
    let endpoint = format!(
        "{}/api/v4/projects/{}/labels",
        normalized_url, gitlab_project_id
    );

    let response = client
        .get(&endpoint)
        .header(PRIVATE_TOKEN_HEADER, clean_token)
        .query(&[("per_page", "100")])
        .send()
        .await
        .map_err(map_network_error)?;

    let labels: Vec<GitLabApiLabel> = parse_json_response(response).await?;
    Ok(labels.into_iter().map(|l| l.name).collect())
}
