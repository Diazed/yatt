use serde_json::json;
use super::http::validate_url_security;
use super::{build_open_issues_jql, extract_jira_description, normalize_base_url};

#[test]
fn normalizes_jira_urls_and_strips_api_suffixes() {
    assert_eq!(
        normalize_base_url("https://acme.atlassian.net/").unwrap(),
        "https://acme.atlassian.net"
    );
    assert_eq!(
        normalize_base_url("https://jira.internal.de/rest/api/2/").unwrap(),
        "https://jira.internal.de"
    );
    assert_eq!(
        normalize_base_url("https://acme.atlassian.net/rest/api/3").unwrap(),
        "https://acme.atlassian.net"
    );
    assert!(normalize_base_url("").is_err());
}

#[test]
fn extracts_plaintext_and_adf_descriptions() {
    let adf = json!({
        "type": "doc",
        "version": 1,
        "content": [
            { "type": "paragraph", "content": [{ "type": "text", "text": "Hallo Welt" }] },
            { "type": "taskList", "content": [
                { "type": "taskItem", "attrs": { "state": "TODO" }, "content": [{ "type": "text", "text": "Tests schreiben" }] },
                { "type": "taskItem", "attrs": { "state": "DONE" }, "content": [{ "type": "text", "text": "Schema bauen" }] }
            ]}
        ]
    });
    let parsed = extract_jira_description(Some(&adf)).unwrap();
    assert_eq!(
        parsed,
        "Hallo Welt\n- [ ] Tests schreiben\n- [x] Schema bauen"
    );
}

#[test]
fn builds_jql_for_combined_scopes_and_custom_filter() {
    let jql = build_open_issues_jql(
        "YATT",
        "assigned_to_me,watched",
        Some("labels = backend"),
    );
    assert_eq!(
        jql,
        "project = \"YATT\" AND statusCategory != Done AND (assignee = currentUser() OR watcher = currentUser()) AND (labels = backend)"
    );

    let all_jql = build_open_issues_jql("YATT", "all", None);
    assert_eq!(all_jql, "project = \"YATT\" AND statusCategory != Done");
}

#[test]
fn validate_url_security_enforces_https_unless_allow_insecure() {
    assert!(validate_url_security("https://acme.atlassian.net", false).is_ok());
    assert!(validate_url_security("https://acme.atlassian.net", true).is_ok());
    assert!(validate_url_security("http://jira.internal:8080", false).is_err());
    assert!(validate_url_security("http://jira.internal:8080", true).is_ok());
}
