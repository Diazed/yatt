use super::http::{matches_label_filters, normalize_base_url, parse_gid_i32, parse_scopes};

#[test]
fn normalizes_standard_and_suffixed_gitlab_urls() {
    assert_eq!(
        normalize_base_url("https://gitlab.com").unwrap(),
        "https://gitlab.com"
    );
    assert_eq!(
        normalize_base_url("  https://gitlab.example.de/  ").unwrap(),
        "https://gitlab.example.de"
    );
    assert_eq!(
        normalize_base_url("https://gitlab.example.de/api/v4").unwrap(),
        "https://gitlab.example.de"
    );
    assert_eq!(
        normalize_base_url(" https://gitlab.example.de/api/v4/ ").unwrap(),
        "https://gitlab.example.de"
    );
    assert_eq!(
        normalize_base_url("https://company.internal/gitlab/api/v4///").unwrap(),
        "https://company.internal/gitlab"
    );
    assert_eq!(
        normalize_base_url("http://localhost:8080/api/V4/").unwrap(),
        "http://localhost:8080"
    );
}

#[test]
fn rejects_empty_or_invalid_gitlab_urls() {
    assert!(normalize_base_url("").is_err());
    assert!(normalize_base_url("   ").is_err());
    assert!(normalize_base_url("gitlab.example.com").is_err());
    assert!(normalize_base_url("ftp://gitlab.example.com").is_err());
}

#[test]
fn parses_gids_scopes_and_label_filters() {
    assert_eq!(parse_gid_i32("gid://gitlab/Issue/12345"), Some(12345));
    assert_eq!(parse_gid_i32("gid://gitlab/User/42"), Some(42));
    assert_eq!(parse_scopes(""), vec!["assigned_to_me"]);
    assert_eq!(
        parse_scopes("assigned_to_me, explicitly_subscribed "),
        vec!["assigned_to_me", "explicitly_subscribed"]
    );

    let labels = vec!["Backend".to_string(), "Bug".to_string()];
    assert!(matches_label_filters(
        &labels,
        &["backend".to_string()],
        &["wontfix".to_string()]
    ));
    assert!(!matches_label_filters(
        &labels,
        &["backend".to_string()],
        &["bug".to_string()]
    ));
}
