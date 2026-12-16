use std::time::Duration;
use reqwest::{Client, RequestBuilder, Response, StatusCode};
use serde::de::DeserializeOwned;
use url::Url;
use crate::error::AppError;

pub(super) const REQUEST_TIMEOUT_SECS: u64 = 20;
pub(super) const MAX_SEARCH_PAGES: usize = 5;
pub(super) const ISSUES_PER_PAGE: usize = 100;
pub(super) const KEY_CHUNK_SIZE: usize = 50;

pub fn normalize_base_url(base_url: &str) -> Result<String, AppError> {
    let mut cleaned = base_url.trim().trim_end_matches('/').to_string();
    if cleaned.is_empty() {
        return Err(AppError::new("Bitte gib eine Jira-Basis-URL an."));
    }

    for suffix in ["/rest/api/3", "/rest/api/2", "/rest/api/latest"] {
        if cleaned.to_ascii_lowercase().ends_with(suffix) {
            let new_len = cleaned.len() - suffix.len();
            cleaned.truncate(new_len);
            cleaned = cleaned.trim_end_matches('/').to_string();
        }
    }

    let parsed = Url::parse(&cleaned).map_err(|_| {
        AppError::new(
            "Ungültige Jira-Basis-URL. Bitte verwende das Format https://dein-team.atlassian.net.",
        )
    })?;

    let scheme = parsed.scheme();
    if (scheme != "http" && scheme != "https") || parsed.host_str().is_none() {
        return Err(AppError::new(
            "Ungültige Jira-Basis-URL. Es werden nur http:// und https:// unterstützt.",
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

pub(super) fn validate_credentials(
    auth_type: &str,
    email: Option<&str>,
    token: &str,
) -> Result<(), AppError> {
    if token.trim().is_empty() {
        return Err(AppError::new("Bitte gib einen gültigen Jira API-Token an."));
    }
    if auth_type == "cloud" && email.map(str::trim).filter(|s| !s.is_empty()).is_none() {
        return Err(AppError::new(
            "Für Jira Cloud wird die zugehörige Atlassian E-Mail-Adresse benötigt.",
        ));
    }
    Ok(())
}

pub(super) fn build_http_client(allow_insecure: bool) -> Result<Client, AppError> {
    let mut builder = Client::builder().timeout(Duration::from_secs(REQUEST_TIMEOUT_SECS));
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

pub(super) fn prepare_request(
    base_url: &str,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
    allow_insecure: bool,
) -> Result<(String, Client), AppError> {
    let normalized_url = normalize_base_url(base_url)?;
    validate_url_security(&normalized_url, allow_insecure)?;
    validate_credentials(auth_type, email, token)?;
    let client = build_http_client(allow_insecure)?;
    Ok((normalized_url, client))
}

pub(super) fn apply_auth(
    builder: RequestBuilder,
    auth_type: &str,
    email: Option<&str>,
    token: &str,
) -> RequestBuilder {
    let clean_token = token.trim();
    if auth_type == "cloud" {
        let clean_email = email.unwrap_or("").trim();
        builder.basic_auth(clean_email, Some(clean_token))
    } else {
        builder.bearer_auth(clean_token)
    }
}

pub(super) fn api_prefix(auth_type: &str) -> &'static str {
    if auth_type == "cloud" {
        "/rest/api/3"
    } else {
        "/rest/api/2"
    }
}

pub(super) fn map_network_error(err: reqwest::Error) -> AppError {
    if err.is_timeout() {
        return AppError::new(
            "Zeitüberschreitung bei der Verbindung zum Jira-Server. Bitte prüfe die Erreichbarkeit.",
        );
    }
    if err.is_connect() {
        return AppError::new(
            "Verbindung zum Jira-Server fehlgeschlagen. Bitte prüfe die Basis-URL und deine Netzwerkverbindung.",
        );
    }
    AppError::new(&format!(
        "Netzwerkfehler bei der Kommunikation mit Jira: {}",
        err
    ))
}

pub(super) async fn check_status(response: Response) -> Result<Response, AppError> {
    let status = response.status();
    if status.is_success() {
        return Ok(response);
    }
    let message = match status {
        StatusCode::UNAUTHORIZED => {
            "Jira-Authentifizierung fehlgeschlagen (401): E-Mail oder API-Token ist ungültig.".to_string()
        }
        StatusCode::FORBIDDEN => {
            "Jira-Zugriff verweigert (403): Dem Token fehlen Berechtigungen für diese Aktion.".to_string()
        }
        StatusCode::NOT_FOUND => {
            "Jira-Endpunkt oder Ticket wurde nicht gefunden (404). Bitte prüfe Basis-URL und Berechtigungen.".to_string()
        }
        _ => format!(
            "Jira-Server antwortete mit unerwartetem HTTP-Status {}.",
            status.as_u16()
        ),
    };
    Err(AppError::new(&message))
}

pub(super) async fn parse_json_response<T: DeserializeOwned>(
    response: Response,
) -> Result<T, AppError> {
    let checked = check_status(response).await?;
    checked.json::<T>().await.map_err(|err| {
        AppError::new(&format!(
            "Antwort des Jira-Servers konnte nicht gelesen werden: {}",
            err
        ))
    })
}
