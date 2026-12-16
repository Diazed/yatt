use std::time::Duration;
use reqwest::{Client, Response, StatusCode};
use serde::de::DeserializeOwned;
use url::Url;
use crate::error::AppError;

pub(super) const REQUEST_TIMEOUT_SECS: u64 = 20;
pub(crate) const PRIVATE_TOKEN_HEADER: &str = "PRIVATE-TOKEN";
pub(super) const MAX_ISSUE_PAGES: usize = 5;
pub(super) const ISSUES_PER_PAGE: usize = 100;
pub(super) const IID_CHUNK_SIZE: usize = 50;

pub fn normalize_base_url(base_url: &str) -> Result<String, AppError> {
    let mut cleaned = base_url.trim().trim_end_matches('/').to_string();
    if cleaned.is_empty() {
        return Err(AppError::new("Bitte gib eine GitLab-Basis-URL an."));
    }

    loop {
        let lower = cleaned.to_ascii_lowercase();
        if lower.ends_with("/api/v4") {
            let new_len = cleaned.len() - "/api/v4".len();
            cleaned.truncate(new_len);
            cleaned = cleaned.trim_end_matches('/').to_string();
        } else {
            break;
        }
    }

    let parsed = Url::parse(&cleaned).map_err(|_| {
        AppError::new(
            "Ungültige GitLab-Basis-URL. Bitte verwende das Format https://gitlab.example.com.",
        )
    })?;

    let scheme = parsed.scheme();
    if (scheme != "http" && scheme != "https") || parsed.host_str().is_none() {
        return Err(AppError::new(
            "Ungültige GitLab-Basis-URL. Es werden nur http:// und https:// unterstützt.",
        ));
    }

    Ok(cleaned)
}

pub(crate) fn validate_url_security(
    normalized_url: &str,
    allow_insecure: bool,
) -> Result<(), AppError> {
    if !allow_insecure && normalized_url.to_ascii_lowercase().starts_with("http://") {
        return Err(AppError::new(
            "Unsichere HTTP-Verbindungen sind nicht erlaubt. Verwende https:// oder aktiviere 'Unsichere Verbindungen erlauben'.",
        ));
    }
    Ok(())
}

pub(super) fn validate_token(token: &str) -> Result<&str, AppError> {
    let trimmed = token.trim();
    if trimmed.is_empty() {
        return Err(AppError::new(
            "Bitte gib einen gültigen GitLab Personal Access Token an.",
        ));
    }
    Ok(trimmed)
}

pub(crate) fn build_http_client_with_redirect(
    allow_insecure: bool,
    redirect_policy: reqwest::redirect::Policy,
) -> Result<Client, AppError> {
    let mut builder = Client::builder()
        .timeout(Duration::from_secs(REQUEST_TIMEOUT_SECS))
        .redirect(redirect_policy);
    if allow_insecure {
        builder = builder.danger_accept_invalid_certs(true);
    }
    builder.build().map_err(|err| {
        AppError::new(&format!(
            "HTTP-Client konnte nicht initialisiert werden: {}",
            err
        ))
    })
}

pub(super) fn build_http_client(allow_insecure: bool) -> Result<Client, AppError> {
    build_http_client_with_redirect(allow_insecure, reqwest::redirect::Policy::default())
}

pub(super) fn prepare_request<'a>(
    base_url: &str,
    token: &'a str,
    allow_insecure: bool,
) -> Result<(String, &'a str, Client), AppError> {
    let normalized_url = normalize_base_url(base_url)?;
    validate_url_security(&normalized_url, allow_insecure)?;
    let clean_token = validate_token(token)?;
    let client = build_http_client(allow_insecure)?;
    Ok((normalized_url, clean_token, client))
}

pub(crate) fn map_network_error(err: reqwest::Error) -> AppError {
    if err.is_timeout() {
        return AppError::new(
            "Zeitüberschreitung bei der Verbindung zum GitLab-Server. Bitte prüfe die Erreichbarkeit.",
        );
    }
    if err.is_connect() {
        return AppError::new(
            "Verbindung zum GitLab-Server fehlgeschlagen. Bitte prüfe die Basis-URL und deine Netzwerkverbindung.",
        );
    }
    AppError::new(&format!(
        "Netzwerkfehler bei der Kommunikation mit GitLab: {}",
        err
    ))
}

async fn parse_json_response_internal<T: DeserializeOwned>(
    response: Response,
    write_action: bool,
) -> Result<T, AppError> {
    let status = response.status();
    if !status.is_success() {
        let message = match status {
            StatusCode::UNAUTHORIZED => {
                "Authentifizierung fehlgeschlagen (401): Der GitLab-Token ist ungültig oder abgelaufen.".to_string()
            }
            StatusCode::FORBIDDEN => {
                if write_action {
                    "Zugriff verweigert (403): Für schreibende Aktionen (Schließen, Kommentieren, Label-Sync) benötigt der GitLab-Token den Scope 'api'.".to_string()
                } else {
                    "Zugriff verweigert (403): Dem GitLab-Token fehlen erforderliche Berechtigungen (z. B. 'read_api').".to_string()
                }
            }
            StatusCode::NOT_FOUND => {
                "GitLab-Endpunkt oder Projekt wurde nicht gefunden (404). Bitte prüfe Basis-URL und Berechtigungen.".to_string()
            }
            _ => format!(
                "GitLab-Server antwortete mit unerwartetem HTTP-Status {}.",
                status.as_u16()
            ),
        };
        return Err(AppError::new(&message));
    }

    response.json::<T>().await.map_err(|err| {
        AppError::new(&format!(
            "Antwort des GitLab-Servers konnte nicht gelesen werden: {}",
            err
        ))
    })
}

pub(super) async fn parse_json_response<T: DeserializeOwned>(
    response: Response,
) -> Result<T, AppError> {
    parse_json_response_internal(response, false).await
}

pub(super) async fn parse_write_json_response<T: DeserializeOwned>(
    response: Response,
) -> Result<T, AppError> {
    parse_json_response_internal(response, true).await
}

pub fn parse_scopes(raw: &str) -> Vec<&str> {
    let list: Vec<&str> = raw
        .split(',')
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .collect();
    if list.is_empty() {
        vec!["assigned_to_me"]
    } else {
        list
    }
}

pub(super) fn parse_label_list(raw: Option<&str>) -> Vec<String> {
    raw.map(|s| {
        s.split(',')
            .map(str::trim)
            .filter(|item| !item.is_empty())
            .map(str::to_string)
            .collect()
    })
    .unwrap_or_default()
}

pub(super) fn matches_label_filters(
    labels: &[String],
    include_filter: &[String],
    exclude_filter: &[String],
) -> bool {
    let has_all_included = include_filter
        .iter()
        .all(|req| labels.iter().any(|l| l.eq_ignore_ascii_case(req)));
    if !has_all_included {
        return false;
    }

    let has_any_excluded = exclude_filter
        .iter()
        .any(|excl| labels.iter().any(|l| l.eq_ignore_ascii_case(excl)));
    !has_any_excluded
}

pub(super) fn parse_gid_i32(gid: &str) -> Option<i32> {
    gid.rsplit('/').next().and_then(|s| s.parse::<i32>().ok())
}
