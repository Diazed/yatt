use base64::{engine::general_purpose::STANDARD, Engine as _};
use reqwest::header::{CONTENT_LENGTH, CONTENT_TYPE, LOCATION};
use reqwest::Client;
use url::Url;
use crate::db;
use crate::domains::gitlab::client as gl_client;
use crate::domains::todo::repository as todo_repo;
use crate::error::AppError;
use super::load_gitlab_context;

const MAX_IMAGE_BYTES: usize = 10 * 1024 * 1024;
const MAX_REDIRECTS: usize = 5;

#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct ResolvedImageCandidate {
    pub url: String,
    pub attach_token: bool,
}

pub(crate) fn is_same_origin(base: &Url, target: &Url) -> bool {
    base.scheme().eq_ignore_ascii_case(target.scheme())
        && base
            .host_str()
            .zip(target.host_str())
            .is_some_and(|(a, b)| a.eq_ignore_ascii_case(b))
        && base.port_or_known_default() == target.port_or_known_default()
}

fn extract_project_upload_suffix(path: &str) -> Option<&str> {
    let idx = path.find("/uploads/")?;
    let suffix = &path[idx + "/uploads/".len()..];
    if suffix.is_empty() || suffix.starts_with("-/") || !suffix.contains('/') {
        return None;
    }
    Some(suffix)
}

fn push_unique_candidate(
    list: &mut Vec<ResolvedImageCandidate>,
    url: String,
    attach_token: bool,
) {
    if !list.iter().any(|c| c.url == url) {
        list.push(ResolvedImageCandidate { url, attach_token });
    }
}

pub(crate) fn resolve_gitlab_image_urls(
    base_url: &str,
    repo_path: &str,
    gitlab_project_id: i32,
    raw_src: &str,
) -> Result<Vec<ResolvedImageCandidate>, AppError> {
    let trimmed = raw_src.trim();
    if trimmed.is_empty() {
        return Err(AppError::new("Bild-URL darf nicht leer sein."));
    }

    let clean_base = base_url.trim().trim_end_matches('/');
    let base_parsed = Url::parse(clean_base)
        .map_err(|_| AppError::new("Ungültige GitLab-Basis-URL für Medien-Proxy."))?;
    if base_parsed.scheme() != "http" && base_parsed.scheme() != "https" {
        return Err(AppError::new("Ungültige GitLab-Basis-URL für Medien-Proxy."));
    }

    // Protocol-relative URLs (e.g. //cdn.example.com/img.png) or full URLs with scheme
    if trimmed.starts_with("//") {
        let joined = base_parsed
            .join(trimmed)
            .map_err(|_| AppError::new("Ungültige Bild-URL."))?;
        let same_origin = is_same_origin(&base_parsed, &joined);
        return Ok(vec![ResolvedImageCandidate {
            url: joined.to_string(),
            attach_token: same_origin,
        }]);
    }

    if let Ok(parsed) = Url::parse(trimmed) {
        if parsed.scheme() != "http" && parsed.scheme() != "https" {
            return Err(AppError::new(
                "Es werden nur http:// und https:// Bild-URLs unterstützt.",
            ));
        }

        let same_origin = is_same_origin(&base_parsed, &parsed);
        let mut candidates = Vec::new();
        if same_origin {
            if let Some(suffix) = extract_project_upload_suffix(parsed.path()) {
                push_unique_candidate(
                    &mut candidates,
                    format!(
                        "{}/api/v4/projects/{}/uploads/{}",
                        clean_base, gitlab_project_id, suffix
                    ),
                    true,
                );
            }
            push_unique_candidate(&mut candidates, parsed.to_string(), true);
        } else {
            // Security: NEVER attach PRIVATE-TOKEN to third-party hosts.
            push_unique_candidate(&mut candidates, parsed.to_string(), false);
        }
        return Ok(candidates);
    }

    // Relative path on the GitLab instance
    let clean_repo = repo_path.trim().trim_matches('/');
    let rel_no_slash = trimmed.trim_start_matches('/');
    let mut candidates = Vec::new();

    if let Some(suffix) = rel_no_slash.strip_prefix("uploads/") {
        if !suffix.is_empty() && !suffix.starts_with("-/") && suffix.contains('/') {
            push_unique_candidate(
                &mut candidates,
                format!(
                    "{}/api/v4/projects/{}/uploads/{}",
                    clean_base, gitlab_project_id, suffix
                ),
                true,
            );
        }
        push_unique_candidate(
            &mut candidates,
            format!("{}/-/project/{}/uploads/{}", clean_base, gitlab_project_id, suffix),
            true,
        );
        if !clean_repo.is_empty() {
            push_unique_candidate(
                &mut candidates,
                format!("{}/{}/uploads/{}", clean_base, clean_repo, suffix),
                true,
            );
        }
    } else if trimmed.starts_with('/') {
        if let Some(suffix) = extract_project_upload_suffix(trimmed) {
            push_unique_candidate(
                &mut candidates,
                format!(
                    "{}/api/v4/projects/{}/uploads/{}",
                    clean_base, gitlab_project_id, suffix
                ),
                true,
            );
        }
        if let Ok(joined) = base_parsed.join(trimmed) {
            if is_same_origin(&base_parsed, &joined) {
                push_unique_candidate(&mut candidates, joined.to_string(), true);
            }
        }
        push_unique_candidate(&mut candidates, format!("{}{}", clean_base, trimmed), true);
    } else {
        if !clean_repo.is_empty() {
            push_unique_candidate(
                &mut candidates,
                format!("{}/{}/{}", clean_base, clean_repo, rel_no_slash),
                true,
            );
        }
        push_unique_candidate(
            &mut candidates,
            format!("{}/{}", clean_base, rel_no_slash),
            true,
        );
    }

    if candidates.is_empty() {
        return Err(AppError::new("Bild-URL konnte nicht aufgelöst werden."));
    }
    Ok(candidates)
}

fn infer_mime_type(header_mime: Option<&str>, url_str: &str, bytes: &[u8]) -> Option<String> {
    if let Some(raw) = header_mime {
        let base_mime = raw.split(';').next().unwrap_or("").trim().to_ascii_lowercase();
        if base_mime.starts_with("image/") {
            return Some(base_mime);
        }
        if base_mime == "text/html" || base_mime == "application/xhtml+xml" {
            return None;
        }
    }

    if bytes.starts_with(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A]) {
        return Some("image/png".to_string());
    }
    if bytes.starts_with(&[0xFF, 0xD8, 0xFF]) {
        return Some("image/jpeg".to_string());
    }
    if bytes.starts_with(b"GIF87a") || bytes.starts_with(b"GIF89a") {
        return Some("image/gif".to_string());
    }
    if bytes.len() >= 12 && &bytes[0..4] == b"RIFF" && &bytes[8..12] == b"WEBP" {
        return Some("image/webp".to_string());
    }
    let trimmed_start = bytes
        .iter()
        .position(|b| !b.is_ascii_whitespace())
        .map(|i| &bytes[i..])
        .unwrap_or(&[]);
    if trimmed_start.starts_with(b"<svg") || trimmed_start.starts_with(b"<?xml") {
        if let Ok(preview) = std::str::from_utf8(&trimmed_start[..trimmed_start.len().min(512)]) {
            if preview.contains("<svg") {
                return Some("image/svg+xml".to_string());
            }
        }
    }

    let path_lower = Url::parse(url_str)
        .map(|u| u.path().to_ascii_lowercase())
        .unwrap_or_else(|_| url_str.to_ascii_lowercase());
    if path_lower.ends_with(".png") {
        Some("image/png".to_string())
    } else if path_lower.ends_with(".jpg") || path_lower.ends_with(".jpeg") {
        Some("image/jpeg".to_string())
    } else if path_lower.ends_with(".gif") {
        Some("image/gif".to_string())
    } else if path_lower.ends_with(".webp") {
        Some("image/webp".to_string())
    } else if path_lower.ends_with(".svg") {
        Some("image/svg+xml".to_string())
    } else if path_lower.ends_with(".bmp") {
        Some("image/bmp".to_string())
    } else if path_lower.ends_with(".ico") {
        Some("image/x-icon".to_string())
    } else {
        None
    }
}

async fn fetch_candidate_image(
    client: &Client,
    base_parsed: &Url,
    token: &str,
    candidate: &ResolvedImageCandidate,
) -> Result<String, AppError> {
    let mut current_url = Url::parse(&candidate.url)
        .map_err(|_| AppError::new("Ungültige aufgelöste Bild-URL."))?;
    let mut allow_token = candidate.attach_token && is_same_origin(base_parsed, &current_url);

    for _ in 0..=MAX_REDIRECTS {
        let mut req = client.get(current_url.as_str());
        if allow_token {
            req = req.header(gl_client::PRIVATE_TOKEN_HEADER, token);
        }

        let mut response = req.send().await.map_err(gl_client::map_network_error)?;
        let status = response.status();

        if status.is_redirection() {
            let Some(loc) = response.headers().get(LOCATION).and_then(|v| v.to_str().ok()) else {
                return Err(AppError::new("Bild-Weiterleitung ohne Ziel-URL."));
            };
            let next_url = current_url
                .join(loc)
                .map_err(|_| AppError::new("Ungültiges Weiterleitungsziel für Bild."))?;
            if next_url.scheme() != "http" && next_url.scheme() != "https" {
                return Err(AppError::new("Ungültiges Protokoll bei Bild-Weiterleitung."));
            }
            // Security: drop PRIVATE-TOKEN if redirected away from GitLab host.
            allow_token = allow_token && is_same_origin(base_parsed, &next_url);
            current_url = next_url;
            continue;
        }

        if !status.is_success() {
            return Err(AppError::new(&format!(
                "Bild konnte nicht geladen werden (HTTP {}).",
                status.as_u16()
            )));
        }

        if let Some(len_val) = response
            .headers()
            .get(CONTENT_LENGTH)
            .and_then(|v| v.to_str().ok())
            .and_then(|s| s.parse::<usize>().ok())
        {
            if len_val > MAX_IMAGE_BYTES {
                return Err(AppError::new(
                    "Das Bild überschreitet die maximale Größe von 10 MB.",
                ));
            }
        }

        let header_mime = response
            .headers()
            .get(CONTENT_TYPE)
            .and_then(|v| v.to_str().ok())
            .map(str::to_string);

        if let Some(ref raw_mime) = header_mime {
            let mime_lower = raw_mime
                .split(';')
                .next()
                .unwrap_or("")
                .trim()
                .to_ascii_lowercase();
            if mime_lower == "text/html" || mime_lower == "application/xhtml+xml" {
                return Err(AppError::new(
                    "GitLab lieferte eine HTML-Seite statt eines Bildes zurück.",
                ));
            }
        }

        let mut bytes = Vec::new();
        while let Some(chunk) = response.chunk().await.map_err(gl_client::map_network_error)? {
            if bytes.len() + chunk.len() > MAX_IMAGE_BYTES {
                return Err(AppError::new(
                    "Das Bild überschreitet die maximale Größe von 10 MB.",
                ));
            }
            bytes.extend_from_slice(&chunk);
        }

        if bytes.is_empty() {
            return Err(AppError::new("Bildantwort ist leer."));
        }

        let mime = infer_mime_type(header_mime.as_deref(), current_url.as_str(), &bytes)
            .ok_or_else(|| AppError::new("Nicht unterstützter Bildtyp."))?;

        let b64 = STANDARD.encode(&bytes);
        return Ok(format!("data:{};base64,{}", mime, b64));
    }

    Err(AppError::new("Zu viele Weiterleitungen beim Laden des Bildes."))
}

pub async fn fetch_gitlab_image(todo_id: &str, image_url: &str) -> Result<String, AppError> {
    let todo = {
        let mut conn = db::establish_connection();
        todo_repo::get_todo_by_id(&mut conn, todo_id)?
    };
    let repo_id = todo
        .gitlab_repo_id
        .as_deref()
        .ok_or_else(|| AppError::new("Dieses Todo ist nicht mit GitLab verknüpft."))?;

    let (repo, connection, token) = load_gitlab_context(repo_id)?;
    let normalized_base = gl_client::normalize_base_url(&connection.base_url)?;
    gl_client::validate_url_security(&normalized_base, connection.allow_insecure)?;

    let base_parsed = Url::parse(&normalized_base)
        .map_err(|_| AppError::new("Ungültige GitLab-Basis-URL."))?;
    let candidates = resolve_gitlab_image_urls(
        &normalized_base,
        &repo.path_with_namespace,
        repo.gitlab_project_id,
        image_url,
    )?;

    let client = gl_client::build_http_client_with_redirect(
        connection.allow_insecure,
        reqwest::redirect::Policy::none(),
    )?;

    let mut last_err = AppError::new("Bild konnte nicht geladen werden.");
    for candidate in candidates {
        match fetch_candidate_image(&client, &base_parsed, &token, &candidate).await {
            Ok(data_url) => return Ok(data_url),
            Err(err) => last_err = err,
        }
    }

    Err(last_err)
}
