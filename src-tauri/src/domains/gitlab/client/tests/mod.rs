use super::commits::extract_commit_shas_from_system_notes;
use super::http::{
    matches_label_filters, normalize_base_url, parse_gid_i32, parse_scopes, validate_url_security,
};
use super::notes::GitLabApiNote;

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

#[test]
fn validate_url_security_enforces_https_unless_allow_insecure() {
    assert!(validate_url_security("https://gitlab.example.com", false).is_ok());
    assert!(validate_url_security("https://gitlab.example.com", true).is_ok());
    assert!(validate_url_security("http://gitlab.internal:8080", false).is_err());
    assert!(validate_url_security("http://gitlab.internal:8080", true).is_ok());
}

#[test]
fn extract_commit_shas_from_system_notes_parses_and_deduplicates() {
    let make_note = |id: i64, body: &str, system: bool| GitLabApiNote {
        id,
        body: body.to_string(),
        author: None,
        created_at: "2026-12-16T10:00:00Z".to_string(),
        updated_at: None,
        system,
        internal: false,
        confidential: false,
    };

    let notes = vec![
        make_note(1, "mentioned in commit deadbeef", false), // user comment -> ignored
        make_note(
            2,
            "mentioned in commit a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2",
            true,
        ),
        make_note(3, "mentioned in commit team/repo@1234abcd", true),
        make_note(
            4,
            "closed via commit [a1b2c3d4](https://gitlab.example.com/team/repo/-/commit/a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2)",
            true,
        ),
        make_note(5, "mentioned in merge request !42", true),
        make_note(6, "assigned to @alice", true),
        make_note(
            7,
            "added 1 commit\n\n<ul><li>ff00aa11 - Fix auth check</li></ul>",
            true,
        ),
    ];

    let shas = extract_commit_shas_from_system_notes(&notes);
    assert_eq!(
        shas,
        vec![
            "a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2".to_string(),
            "1234abcd".to_string(),
            "ff00aa11".to_string(),
        ]
    );
}
