use crate::error::AppError;
use super::http::{
    map_network_error, parse_write_json_response, prepare_request, PRIVATE_TOKEN_HEADER,
};

pub async fn update_time_estimate(
    base_url: &str,
    token: &str,
    allow_insecure: bool,
    gitlab_project_id: i32,
    iid: i32,
    is_mr: bool,
    estimated_seconds: Option<i32>,
) -> Result<(), AppError> {
    let (normalized_url, clean_token, client) = prepare_request(base_url, token, allow_insecure)?;
    let resource = if is_mr { "merge_requests" } else { "issues" };

    let response = if let Some(secs) = estimated_seconds.filter(|s| *s > 0) {
        let endpoint = format!(
            "{}/api/v4/projects/{}/{}/{}/time_estimate",
            normalized_url, gitlab_project_id, resource, iid
        );
        client
            .post(&endpoint)
            .header(PRIVATE_TOKEN_HEADER, clean_token)
            .query(&[("duration", format!("{}s", secs))])
            .send()
            .await
            .map_err(map_network_error)?
    } else {
        let endpoint = format!(
            "{}/api/v4/projects/{}/{}/{}/reset_time_estimate",
            normalized_url, gitlab_project_id, resource, iid
        );
        client
            .post(&endpoint)
            .header(PRIVATE_TOKEN_HEADER, clean_token)
            .send()
            .await
            .map_err(map_network_error)?
    };

    let _: serde_json::Value = parse_write_json_response(response).await?;
    Ok(())
}

pub async fn add_spent_time(
    base_url: &str,
    token: &str,
    allow_insecure: bool,
    gitlab_project_id: i32,
    iid: i32,
    is_mr: bool,
    seconds: i32,
    summary: Option<&str>,
) -> Result<(), AppError> {
    let (normalized_url, clean_token, client) = prepare_request(base_url, token, allow_insecure)?;
    let resource = if is_mr { "merge_requests" } else { "issues" };
    let endpoint = format!(
        "{}/api/v4/projects/{}/{}/{}/add_spent_time",
        normalized_url, gitlab_project_id, resource, iid
    );

    let mut params = vec![("duration", format!("{}s", seconds))];
    if let Some(text) = summary.map(str::trim).filter(|s| !s.is_empty()) {
        params.push(("summary", text.to_string()));
    }

    let response = client
        .post(&endpoint)
        .header(PRIVATE_TOKEN_HEADER, clean_token)
        .query(&params)
        .send()
        .await
        .map_err(map_network_error)?;

    let _: serde_json::Value = parse_write_json_response(response).await?;
    Ok(())
}
