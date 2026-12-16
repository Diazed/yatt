use reqwest::Client;
use serde::Deserialize;
use serde_json::json;
use crate::error::AppError;
use super::super::models::{GitLabApiIssue, GitLabApiUser};
use super::http::{
    map_network_error, matches_label_filters, parse_gid_i32, parse_json_response, parse_label_list,
    MAX_ISSUE_PAGES, PRIVATE_TOKEN_HEADER,
};

#[derive(Debug, Deserialize)]
struct GqlResponse {
    data: Option<GqlData>,
    errors: Option<Vec<GqlError>>,
}

#[derive(Debug, Deserialize)]
struct GqlError {
    message: String,
}

#[derive(Debug, Deserialize)]
struct GqlData {
    project: Option<GqlProject>,
}

#[derive(Debug, Deserialize)]
struct GqlProject {
    issues: GqlIssueConnection,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct GqlIssueConnection {
    page_info: GqlPageInfo,
    nodes: Vec<GqlIssueNode>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct GqlPageInfo {
    has_next_page: bool,
    end_cursor: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
struct GqlIssueNode {
    id: String,
    iid: String,
    title: String,
    description: Option<String>,
    state: String,
    web_url: String,
    due_date: Option<String>,
    updated_at: Option<String>,
    #[serde(default)]
    user_notes_count: Option<i32>,
    #[serde(default)]
    confidential: bool,
    labels: Option<GqlLabelConnection>,
    assignees: Option<GqlUserConnection>,
}

#[derive(Debug, Deserialize)]
struct GqlLabelConnection {
    nodes: Vec<GqlLabelNode>,
}

#[derive(Debug, Deserialize)]
struct GqlLabelNode {
    title: String,
}

#[derive(Debug, Deserialize)]
struct GqlUserConnection {
    nodes: Vec<GqlUserNode>,
}

#[derive(Debug, Deserialize)]
struct GqlUserNode {
    id: String,
    username: String,
    name: Option<String>,
}

pub(super) async fn fetch_explicitly_subscribed_issues(
    client: &Client,
    normalized_url: &str,
    clean_token: &str,
    path_with_namespace: &str,
    label_filter: Option<&str>,
    exclude_label_filter: Option<&str>,
) -> Result<Vec<GitLabApiIssue>, AppError> {
    let endpoint = format!("{}/api/graphql", normalized_url);
    let query = r#"
        query($fullPath: ID!, $after: String) {
            project(fullPath: $fullPath) {
                issues(state: opened, subscribed: EXPLICITLY_SUBSCRIBED, first: 100, after: $after) {
                    pageInfo { hasNextPage endCursor }
                    nodes {
                        id iid title description state webUrl dueDate updatedAt userNotesCount confidential
                        labels { nodes { title } }
                        assignees { nodes { id username name } }
                    }
                }
            }
        }
    "#;

    let include_labels = parse_label_list(label_filter);
    let exclude_labels = parse_label_list(exclude_label_filter);
    let mut after: Option<String> = None;
    let mut result = Vec::new();

    for _ in 0..MAX_ISSUE_PAGES {
        let payload = json!({
            "query": query,
            "variables": { "fullPath": path_with_namespace, "after": after }
        });

        let response = client
            .post(&endpoint)
            .header(PRIVATE_TOKEN_HEADER, clean_token)
            .json(&payload)
            .send()
            .await
            .map_err(map_network_error)?;

        let gql: GqlResponse = parse_json_response(response).await?;
        if let Some(first) = gql.errors.and_then(|e| e.into_iter().next()) {
            return Err(AppError::new(&format!(
                "GitLab GraphQL-Fehler (explicitly_subscribed): {}",
                first.message
            )));
        }

        let Some(conn) = gql.data.and_then(|d| d.project).map(|p| p.issues) else {
            break;
        };

        for node in conn.nodes {
            let (Some(issue_id), Ok(iid)) = (parse_gid_i32(&node.id), node.iid.parse::<i32>()) else {
                continue;
            };
            let labels: Vec<String> = node
                .labels
                .map(|l| l.nodes.into_iter().map(|n| n.title).collect())
                .unwrap_or_default();

            if !matches_label_filters(&labels, &include_labels, &exclude_labels) {
                continue;
            }

            let assignees: Vec<GitLabApiUser> = node
                .assignees
                .map(|a| {
                    a.nodes
                        .into_iter()
                        .filter_map(|u| {
                            Some(GitLabApiUser {
                                id: parse_gid_i32(&u.id)?,
                                username: u.username,
                                name: u.name,
                            })
                        })
                        .collect()
                })
                .unwrap_or_default();

            result.push(GitLabApiIssue {
                id: issue_id,
                iid,
                title: node.title,
                description: node.description,
                state: node.state.to_ascii_lowercase(),
                web_url: node.web_url,
                due_date: node.due_date,
                labels,
                assignee: assignees.first().cloned(),
                assignees,
                time_stats: None,
                updated_at: node.updated_at,
                user_notes_count: node.user_notes_count.unwrap_or(0).max(0),
                confidential: node.confidential,
            });
        }

        if !conn.page_info.has_next_page {
            break;
        }
        after = conn.page_info.end_cursor;
        if after.is_none() {
            break;
        }
    }

    Ok(result)
}
