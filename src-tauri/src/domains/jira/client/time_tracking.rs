use serde_json::json;
use crate::error::AppError;
use super::adf::single_paragraph_adf;
use super::http::{
    api_prefix, apply_auth, build_http_client, check_status, map_network_error, normalize_base_url,
    validate_credentials,
};

pub async fn update_issue_estimate(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    issue_key: &str,
    estimated_seconds: Option<i32>,
) -> Result<(), AppError> {
    let normalized_url = normalize_base_url(base_url)?;
    validate_credentials(auth_type, email, token)?;
    let client = build_http_client()?;

    let endpoint = format!(
        "{}{}/issue/{}",
        normalized_url,
        api_prefix(auth_type),
        issue_key
    );
    let body = if let Some(secs) = estimated_seconds.filter(|s| *s > 0) {
        let mins = (secs + 59) / 60;
        json!({ "fields": { "timetracking": { "originalEstimate": format!("{}m", mins) } } })
    } else {
        json!({ "fields": { "timetracking": { "originalEstimate": "0m" } } })
    };
    let req = apply_auth(client.put(&endpoint), auth_type, email, token)
        .header("Accept", "application/json")
        .json(&body);
    let response = req.send().await.map_err(map_network_error)?;
    check_status(response).await?;
    Ok(())
}

pub async fn add_worklog(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    issue_key: &str,
    seconds: i32,
    comment_text: Option<&str>,
) -> Result<(), AppError> {
    let normalized_url = normalize_base_url(base_url)?;
    validate_credentials(auth_type, email, token)?;
    let client = build_http_client()?;

    let endpoint = format!(
        "{}{}/issue/{}/worklog",
        normalized_url,
        api_prefix(auth_type),
        issue_key
    );
    let mut payload = serde_json::Map::new();
    payload.insert("timeSpentSeconds".to_string(), json!(seconds.max(60)));
    if let Some(text) = comment_text.map(str::trim).filter(|s| !s.is_empty()) {
        let comment_val = if auth_type == "cloud" {
            single_paragraph_adf(text)
        } else {
            json!(text)
        };
        payload.insert("comment".to_string(), comment_val);
    }

    let req = apply_auth(client.post(&endpoint), auth_type, email, token)
        .header("Accept", "application/json")
        .json(&payload);
    let response = req.send().await.map_err(map_network_error)?;
    check_status(response).await?;
    Ok(())
}
