use keyring::{Entry, Error as KeyringError};

use crate::error::AppError;

const KEYRING_SERVICE: &str = "yatt-gitlab";

fn build_entry(connection_id: &str) -> Result<Entry, AppError> {
    Entry::new(KEYRING_SERVICE, connection_id).map_err(|err| {
        AppError::new(&format!(
            "Windows-Tresor konnte nicht initialisiert werden: {}",
            err
        ))
    })
}

pub fn save_token(connection_id: &str, token: &str) -> Result<(), AppError> {
    let trimmed = token.trim();
    if trimmed.is_empty() {
        return Err(AppError::new(
            "Der GitLab Personal Access Token darf nicht leer sein.",
        ));
    }

    let entry = build_entry(connection_id)?;
    entry.set_password(trimmed).map_err(|err| {
        AppError::new(&format!(
            "Token konnte nicht im Windows-Tresor gespeichert werden: {}",
            err
        ))
    })
}

pub fn get_token(connection_id: &str) -> Result<String, AppError> {
    let entry = build_entry(connection_id)?;
    match entry.get_password() {
        Ok(token) if !token.trim().is_empty() => Ok(token),
        Ok(_) | Err(KeyringError::NoEntry) => Err(AppError::new(
            "Kein GitLab-Token im Windows-Tresor gefunden. Bitte hinterlege deinen Personal Access Token erneut.",
        )),
        Err(err) => Err(AppError::new(&format!(
            "Fehler beim Lesen des GitLab-Tokens aus dem Windows-Tresor: {}",
            err
        ))),
    }
}

pub fn has_token(connection_id: &str) -> bool {
    get_token(connection_id).is_ok()
}

pub fn delete_token(connection_id: &str) -> Result<(), AppError> {
    let entry = build_entry(connection_id)?;
    match entry.delete_credential() {
        Ok(()) | Err(KeyringError::NoEntry) => Ok(()),
        Err(err) => Err(AppError::new(&format!(
            "Fehler beim Löschen des GitLab-Tokens aus dem Windows-Tresor: {}",
            err
        ))),
    }
}
