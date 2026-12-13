mod custom_fields;

use diesel::prelude::*;

pub(super) fn setup_db() -> SqliteConnection {
    let mut conn = SqliteConnection::establish(":memory:").expect("in-memory db");
    crate::db::configure_connection(&mut conn);
    crate::db::run_migrations(&mut conn);
    conn
}
