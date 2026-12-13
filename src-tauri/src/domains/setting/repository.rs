use diesel::prelude::*;
use crate::error::AppError;
use super::models::Setting;
use crate::schema::settings;

pub fn get_settings(conn: &mut SqliteConnection) -> Result<Vec<Setting>, AppError> {
    settings::table
        .select(Setting::as_select())
        .load(conn)
        .map_err(Into::into)
}

pub fn get_setting_value(conn: &mut SqliteConnection, key: &str) -> Option<String> {
    settings::table
        .filter(settings::key.eq(key))
        .select(settings::value)
        .first::<String>(conn)
        .optional()
        .ok()
        .flatten()
}

pub fn get_bool_setting(conn: &mut SqliteConnection, key: &str, default: bool) -> bool {
    match get_setting_value(conn, key).as_deref() {
        Some("true") | Some("1") => true,
        Some("false") | Some("0") => false,
        _ => default,
    }
}

pub fn set_setting(conn: &mut SqliteConnection, key: &str, value: &str) -> Result<Setting, AppError> {
    diesel::insert_into(settings::table)
        .values((
            settings::key.eq(key),
            settings::value.eq(value),
        ))
        .on_conflict(settings::key)
        .do_update()
        .set(settings::value.eq(value))
        .returning(Setting::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}
