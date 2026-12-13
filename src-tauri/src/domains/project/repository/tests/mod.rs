use diesel::prelude::*;

mod project_crud;
mod recent_activities;
mod tag_cascades;

pub(super) fn setup_db() -> SqliteConnection {
    let mut conn = SqliteConnection::establish(":memory:").expect("in-memory db");
    crate::db::configure_connection(&mut conn);
    crate::db::run_migrations(&mut conn);
    conn
}
