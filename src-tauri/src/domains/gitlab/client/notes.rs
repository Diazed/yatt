use serde::Deserialize;
use serde_json::json;
use crate::error::AppError;
use super::super::models::GitLabApiUser;
use super::http::{
    build_http_client, map_network_error, normalize_base_url, parse_json_response,
    parse_write_json_response, validate_token, PRIVATE_TOKEN_HEADER,
};

#[derive(Debug, Clone, Deserialize)]
pub struct GitLabApiNote {
    pub id: i64,
    pub body: String,
    pub author: Option<GitLabApiUser>,
    pub created_at: String,
    pub updated_at: Option<String>,
    #[serde(default)]
    pub system: bool,
    #[serde(default)]
    pub internal: bool,
    #[serde(default)]
    pub confidential: bool,
}

async fn fetch_notes_endpoint(
    base_url: &str,
    token: &str,
    endpoint_suffix: &str,
) -> Result<Vec<GitLabApiNote>, AppError> {
    let normalized_url = normalize_base_url(base_url)?;
    let clean_token = validate_token(token)?;
    let client = build_http_client()?;
    let endpoint = format!("{}/api/v4/{}", normalized_url, endpoint_suffix);

    let response = client
        .get(&endpoint)
        .header(PRIVATE_TOKEN_HEADER, clean_token)
        .query(&[("sort", "asc"), ("order_by", "created_at"), ("per_page", "100")])
        .send()
        .await
        .map_err(map_network_error)?;

    let notes: Vec<GitLabApiNote> = parse_json_response(response).await?;
    Ok(notes.into_iter().filter(|n| !n.system).collect())
}

async fn add_note_endpoint(
    base_url: &str,
    token: &str,
    endpoint_suffix: &str,
    body: &str,
    internal: bool,
) -> Result<(), AppError> {
    let normalized_url = normalize_base_url(base_url)?;
    let clean_token = validate_token(token)?;
    let client = build_http_client()?;
    let endpoint = format!("{}/api/v4/{}", normalized_url, endpoint_suffix);

    let mut payload = serde_json::Map::new();
    payload.insert("body".to_string(), json!(body));
    if internal {
        payload.insert("internal".to_string(), json!(true));
    }

    let response = client
        .post(&endpoint)
        .header(PRIVATE_TOKEN_HEADER, clean_token)
        .json(&payload)
        .send()
        .await
        .map_err(map_network_error)?;

    let _: serde_json::Value = parse_write_json_response(response).await?;
    Ok(())
}

pub async fn fetch_issue_notes(
    base_url: &str,
    token: &str,
    gitlab_project_id: i32,
    iid: i32,
) -> Result<Vec<GitLabApiNote>, AppError> {
    fetch_notes_endpoint(
        base_url,
        token,
        &format!("projects/{}/issues/{}/notes", gitlab_project_id, iid),
    )
    .await
}

pub async fn fetch_merge_request_notes(
    base_url: &str,
    token: &str,
    gitlab_project_id: i32,
    iid: i32,
) -> Result<Vec<GitLabApiNote>, AppError> {
    fetch_notes_endpoint(
        base_url,
        token,
        &format!("projects/{}/merge_requests/{}/notes", gitlab_project_id, iid),
    )
    .await
}

pub async fn add_issue_note(
    base_url: &str,
    token: &str,
    gitlab_project_id: i32,
    iid: i32,
    body: &str,
    internal: bool,
) -> Result<(), AppError> {
    add_note_endpoint(
        base_url,
        token,
        &format!("projects/{}/issues/{}/notes", gitlab_project_id, iid),
        body,
        internal,
    )
    .await
}

pub async fn add_merge_request_note(
    base_url: &str,
    token: &str,
    gitlab_project_id: i32,
    iid: i32,
    body: &str,
    internal: bool,
) -> Result<(), AppError> {
    add_note_endpoint(
        base_url,
        token,
        &format!("projects/{}/merge_requests/{}/notes", gitlab_project_id, iid),
        body,
        internal,
    )
    .await
}
