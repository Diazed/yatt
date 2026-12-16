use serde::de::DeserializeOwned;
use serde_json::json;
use crate::error::AppError;
use super::super::models::{GitLabApiIssue, GitLabApiMergeRequest};
use super::http::{
    map_network_error, parse_write_json_response, prepare_request, PRIVATE_TOKEN_HEADER,
};

async fn put_resource_json<T: DeserializeOwned>(
    base_url: &str,
    token: &str,
    allow_insecure: bool,
    gitlab_project_id: i32,
    resource: &str,
    iid: i32,
    body: &serde_json::Value,
) -> Result<T, AppError> {
    let (normalized_url, clean_token, client) = prepare_request(base_url, token, allow_insecure)?;
    let endpoint = format!(
        "{}/api/v4/projects/{}/{}/{}",
        normalized_url, gitlab_project_id, resource, iid
    );
    let response = client
        .put(&endpoint)
        .header(PRIVATE_TOKEN_HEADER, clean_token)
        .json(body)
        .send()
        .await
        .map_err(map_network_error)?;
    parse_write_json_response(response).await
}

fn build_labels_body(add_labels: &[String], remove_labels: &[String]) -> serde_json::Value {
    let mut body = serde_json::Map::new();
    if !add_labels.is_empty() {
        body.insert("add_labels".to_string(), json!(add_labels.join(",")));
    }
    if !remove_labels.is_empty() {
        body.insert("remove_labels".to_string(), json!(remove_labels.join(",")));
    }
    serde_json::Value::Object(body)
}

pub async fn update_issue_labels(
    base_url: &str,
    token: &str,
    allow_insecure: bool,
    gitlab_project_id: i32,
    iid: i32,
    add_labels: &[String],
    remove_labels: &[String],
) -> Result<GitLabApiIssue, AppError> {
    let body = build_labels_body(add_labels, remove_labels);
    put_resource_json(
        base_url,
        token,
        allow_insecure,
        gitlab_project_id,
        "issues",
        iid,
        &body,
    )
    .await
}

pub async fn update_merge_request_labels(
    base_url: &str,
    token: &str,
    allow_insecure: bool,
    gitlab_project_id: i32,
    iid: i32,
    add_labels: &[String],
    remove_labels: &[String],
) -> Result<GitLabApiMergeRequest, AppError> {
    let body = build_labels_body(add_labels, remove_labels);
    put_resource_json(
        base_url,
        token,
        allow_insecure,
        gitlab_project_id,
        "merge_requests",
        iid,
        &body,
    )
    .await
}

pub async fn close_issue(
    base_url: &str,
    token: &str,
    allow_insecure: bool,
    gitlab_project_id: i32,
    iid: i32,
) -> Result<GitLabApiIssue, AppError> {
    put_resource_json(
        base_url,
        token,
        allow_insecure,
        gitlab_project_id,
        "issues",
        iid,
        &json!({ "state_event": "close" }),
    )
    .await
}

pub async fn close_merge_request(
    base_url: &str,
    token: &str,
    allow_insecure: bool,
    gitlab_project_id: i32,
    iid: i32,
) -> Result<GitLabApiMergeRequest, AppError> {
    put_resource_json(
        base_url,
        token,
        allow_insecure,
        gitlab_project_id,
        "merge_requests",
        iid,
        &json!({ "state_event": "close" }),
    )
    .await
}

pub async fn update_description(
    base_url: &str,
    token: &str,
    allow_insecure: bool,
    gitlab_project_id: i32,
    iid: i32,
    is_mr: bool,
    description: Option<&str>,
) -> Result<Option<String>, AppError> {
    let resource = if is_mr { "merge_requests" } else { "issues" };
    let val: serde_json::Value = put_resource_json(
        base_url,
        token,
        allow_insecure,
        gitlab_project_id,
        resource,
        iid,
        &json!({ "description": description.unwrap_or("") }),
    )
    .await?;
    Ok(val
        .get("updated_at")
        .and_then(|v| v.as_str())
        .map(str::to_string))
}

pub async fn assign_to_user(
    base_url: &str,
    token: &str,
    allow_insecure: bool,
    gitlab_project_id: i32,
    iid: i32,
    is_mr: bool,
    user_id: i32,
) -> Result<Option<String>, AppError> {
    let resource = if is_mr { "merge_requests" } else { "issues" };
    let val: serde_json::Value = put_resource_json(
        base_url,
        token,
        allow_insecure,
        gitlab_project_id,
        resource,
        iid,
        &json!({ "assignee_ids": [user_id] }),
    )
    .await?;
    Ok(val
        .get("updated_at")
        .and_then(|v| v.as_str())
        .map(str::to_string))
}

pub async fn update_issue_due_date(
    base_url: &str,
    token: &str,
    allow_insecure: bool,
    gitlab_project_id: i32,
    iid: i32,
    due_date: Option<&str>,
) -> Result<GitLabApiIssue, AppError> {
    let due_value = due_date.map(str::trim).unwrap_or("");
    put_resource_json(
        base_url,
        token,
        allow_insecure,
        gitlab_project_id,
        "issues",
        iid,
        &json!({ "due_date": due_value }),
    )
    .await
}
