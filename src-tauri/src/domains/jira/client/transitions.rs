use serde::Deserialize;
use serde_json::json;
use crate::error::AppError;
use super::super::models::JiraApiTransition;
use super::http::{
    api_prefix, apply_auth, check_status, map_network_error, parse_json_response, prepare_request,
};

#[derive(Debug, Deserialize)]
struct TransitionsResponse {
    #[serde(default)]
    transitions: Vec<JiraApiTransition>,
}

pub async fn get_transitions(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    allow_insecure: bool,
    issue_key: &str,
) -> Result<Vec<JiraApiTransition>, AppError> {
    let (normalized_url, client) =
        prepare_request(base_url, auth_type, email, token, allow_insecure)?;

    let endpoint = format!(
        "{}{}/issue/{}/transitions",
        normalized_url,
        api_prefix(auth_type),
        issue_key
    );
    let req = apply_auth(client.get(&endpoint), auth_type, email, token)
        .header("Accept", "application/json");
    let response = req.send().await.map_err(map_network_error)?;
    let data: TransitionsResponse = parse_json_response(response).await?;
    Ok(data.transitions)
}

pub async fn transition_issue(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    allow_insecure: bool,
    issue_key: &str,
    transition_id: &str,
) -> Result<(), AppError> {
    let (normalized_url, client) =
        prepare_request(base_url, auth_type, email, token, allow_insecure)?;

    let endpoint = format!(
        "{}{}/issue/{}/transitions",
        normalized_url,
        api_prefix(auth_type),
        issue_key
    );
    let req = apply_auth(client.post(&endpoint), auth_type, email, token)
        .header("Accept", "application/json")
        .json(&json!({ "transition": { "id": transition_id } }));
    let response = req.send().await.map_err(map_network_error)?;
    check_status(response).await?;
    Ok(())
}
