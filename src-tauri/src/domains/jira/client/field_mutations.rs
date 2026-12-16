use serde_json::{json, Value};
use crate::error::AppError;
use super::http::{api_prefix, apply_auth, check_status, map_network_error, prepare_request};

async fn put_issue_endpoint(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    allow_insecure: bool,
    path_suffix: &str,
    body: &Value,
) -> Result<(), AppError> {
    let (normalized_url, client) =
        prepare_request(base_url, auth_type, email, token, allow_insecure)?;
    let endpoint = format!("{}{}{}", normalized_url, api_prefix(auth_type), path_suffix);

    let req = apply_auth(client.put(&endpoint), auth_type, email, token)
        .header("Accept", "application/json")
        .json(body);
    let response = req.send().await.map_err(map_network_error)?;
    check_status(response).await?;
    Ok(())
}

pub async fn update_issue_description(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    allow_insecure: bool,
    issue_key: &str,
    description: Option<&str>,
) -> Result<(), AppError> {
    let clean_desc = description.unwrap_or("").trim();
    let desc_value = if auth_type == "cloud" {
        if clean_desc.is_empty() {
            Value::Null
        } else {
            let paragraphs: Vec<Value> = clean_desc
                .split('\n')
                .map(|line| {
                    json!({
                        "type": "paragraph",
                        "content": if line.is_empty() {
                            vec![]
                        } else {
                            vec![json!({ "type": "text", "text": line })]
                        }
                    })
                })
                .collect();
            json!({ "type": "doc", "version": 1, "content": paragraphs })
        }
    } else {
        json!(clean_desc)
    };

    put_issue_endpoint(
        base_url,
        auth_type,
        email,
        token,
        allow_insecure,
        &format!("/issue/{}", issue_key),
        &json!({ "fields": { "description": desc_value } }),
    )
    .await
}

pub async fn assign_issue(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    allow_insecure: bool,
    issue_key: &str,
    account_id: &str,
) -> Result<(), AppError> {
    let body = if auth_type == "cloud" {
        json!({ "accountId": account_id })
    } else {
        json!({ "name": account_id })
    };
    put_issue_endpoint(
        base_url,
        auth_type,
        email,
        token,
        allow_insecure,
        &format!("/issue/{}/assignee", issue_key),
        &body,
    )
    .await
}

pub async fn update_issue_priority(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    allow_insecure: bool,
    issue_key: &str,
    priority: &str,
) -> Result<(), AppError> {
    let jira_name = match priority {
        "low" => "Low",
        "medium" => "Medium",
        "high" => "High",
        "urgent" => "Highest",
        _ => return Ok(()),
    };
    put_issue_endpoint(
        base_url,
        auth_type,
        email,
        token,
        allow_insecure,
        &format!("/issue/{}", issue_key),
        &json!({ "fields": { "priority": { "name": jira_name } } }),
    )
    .await
}

pub async fn update_issue_due_date(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    allow_insecure: bool,
    issue_key: &str,
    due_date: Option<&str>,
) -> Result<(), AppError> {
    let clean_due = due_date.map(str::trim).filter(|s| !s.is_empty());
    put_issue_endpoint(
        base_url,
        auth_type,
        email,
        token,
        allow_insecure,
        &format!("/issue/{}", issue_key),
        &json!({ "fields": { "duedate": clean_due } }),
    )
    .await
}

pub async fn update_issue_labels(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    allow_insecure: bool,
    issue_key: &str,
    labels: &[String],
) -> Result<(), AppError> {
    put_issue_endpoint(
        base_url,
        auth_type,
        email,
        token,
        allow_insecure,
        &format!("/issue/{}", issue_key),
        &json!({ "fields": { "labels": labels } }),
    )
    .await
}
