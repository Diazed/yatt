use serde::Deserialize;
use serde_json::json;
use serde_json::Value;
use crate::error::AppError;
use super::super::models::JiraApiUser;
use super::adf::{extract_jira_description, single_paragraph_adf};
use super::http::{
    api_prefix, apply_auth, build_http_client, check_status, map_network_error, normalize_base_url,
    parse_json_response, validate_credentials,
};

#[derive(Debug, Deserialize)]
struct JiraCommentsResponse {
    #[serde(default)]
    comments: Vec<JiraRawComment>,
}

#[derive(Debug, Deserialize)]
struct JiraRawComment {
    id: String,
    author: Option<JiraApiUser>,
    body: Option<Value>,
    created: String,
    updated: Option<String>,
}

#[derive(Debug, Clone)]
pub struct NormalizedJiraComment {
    pub id: String,
    pub author_name: String,
    pub body: String,
    pub created_at: String,
    pub updated_at: Option<String>,
}

pub async fn fetch_comments(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    issue_key: &str,
) -> Result<Vec<NormalizedJiraComment>, AppError> {
    let normalized_url = normalize_base_url(base_url)?;
    validate_credentials(auth_type, email, token)?;
    let client = build_http_client()?;

    let endpoint = format!(
        "{}{}/issue/{}/comment",
        normalized_url,
        api_prefix(auth_type),
        issue_key
    );
    let req = apply_auth(client.get(&endpoint), auth_type, email, token)
        .header("Accept", "application/json")
        .query(&[("orderBy", "created"), ("maxResults", "100")]);
    let response = req.send().await.map_err(map_network_error)?;
    let data: JiraCommentsResponse = parse_json_response(response).await?;

    Ok(data
        .comments
        .into_iter()
        .filter_map(|c| {
            let body = extract_jira_description(c.body.as_ref())?;
            let author_name = c
                .author
                .as_ref()
                .and_then(|u| {
                    u.display_name
                        .as_deref()
                        .or(u.name.as_deref())
                        .map(str::trim)
                        .filter(|s| !s.is_empty())
                        .map(str::to_string)
                })
                .unwrap_or_else(|| "Unbekannt".to_string());
            Some(NormalizedJiraComment {
                id: c.id,
                author_name,
                body,
                created_at: c.created,
                updated_at: c.updated,
            })
        })
        .collect())
}

pub async fn add_comment(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    issue_key: &str,
    comment_text: &str,
) -> Result<(), AppError> {
    let normalized_url = normalize_base_url(base_url)?;
    validate_credentials(auth_type, email, token)?;
    let client = build_http_client()?;

    let endpoint = format!(
        "{}{}/issue/{}/comment",
        normalized_url,
        api_prefix(auth_type),
        issue_key
    );
    let body = if auth_type == "cloud" {
        json!({ "body": single_paragraph_adf(comment_text) })
    } else {
        json!({ "body": comment_text })
    };

    let req = apply_auth(client.post(&endpoint), auth_type, email, token)
        .header("Accept", "application/json")
        .json(&body);
    let response = req.send().await.map_err(map_network_error)?;
    check_status(response).await?;
    Ok(())
}
