use diesel::connection::SimpleConnection;
use diesel::prelude::*;
use diesel::sqlite::SqliteConnection;
use diesel_migrations::{embed_migrations, EmbeddedMigrations, MigrationHarness};
use std::env;
use std::fs;
use std::path::PathBuf;
use std::sync::{Once, OnceLock};

pub const MIGRATIONS: EmbeddedMigrations = embed_migrations!("migrations");

static MIGRATION_INIT: Once = Once::new();
static DB_PATH: OnceLock<PathBuf> = OnceLock::new();
static APP_DATA_DIR: OnceLock<PathBuf> = OnceLock::new();

pub fn init_database(app_data_dir: PathBuf) -> Result<(), String> {
    fs::create_dir_all(&app_data_dir)
        .map_err(|e| format!("Failed to create app data directory: {}", e))?;
    let _ = APP_DATA_DIR.set(app_data_dir.clone());
    let db_file = app_data_dir.join("yatt.sqlite");
    let _ = DB_PATH.set(db_file);
    let _ = establish_connection();
    Ok(())
}

pub fn attachments_dir() -> PathBuf {
    let dir = APP_DATA_DIR
        .get()
        .map(|d| d.join("attachments"))
        .unwrap_or_else(|| std::env::temp_dir().join("yatt_test_attachments"));
    let _ = fs::create_dir_all(&dir);
    dir
}

fn resolve_database_url() -> String {
    #[cfg(debug_assertions)]
    {
        dotenvy::dotenv().ok();
    }

    if let Ok(url) = env::var("DATABASE_URL") {
        if !url.trim().is_empty() {
            return url;
        }
    }

    if let Some(path) = DB_PATH.get() {
        return path.to_string_lossy().to_string();
    }

    "yatt.sqlite".to_string()
}

pub fn configure_connection(conn: &mut SqliteConnection) {
    conn.batch_execute("PRAGMA foreign_keys = ON;")
        .expect("Failed to enable SQLite foreign_keys pragma");
}

pub fn run_migrations(conn: &mut SqliteConnection) {
    conn.run_pending_migrations(MIGRATIONS)
        .expect("Failed to run pending database migrations");
}

pub fn establish_connection() -> SqliteConnection {
    let database_url = resolve_database_url();

    let mut conn = SqliteConnection::establish(&database_url)
        .unwrap_or_else(|_| panic!("Error connecting to {}", database_url));

    configure_connection(&mut conn);

    MIGRATION_INIT.call_once(|| {
        run_migrations(&mut conn);
    });

    conn
}

#[cfg(test)]
mod tests {
    use super::*;
    use diesel::dsl::sql;
    use diesel::sql_types::BigInt;

    #[test]
    fn migrations_run_and_revert_cleanly_on_fresh_in_memory_db() {
        let mut conn = SqliteConnection::establish(":memory:").expect("in-memory sqlite");
        configure_connection(&mut conn);
        run_migrations(&mut conn);

        let status_count: i64 = crate::schema::todo_statuses::table
            .select(sql::<BigInt>("COUNT(*)"))
            .first(&mut conn)
            .expect("count todo_statuses");
        assert_eq!(status_count, 3);

        conn.revert_last_migration(MIGRATIONS)
            .expect("revert last migration cleanly");
        run_migrations(&mut conn);

        let status_count_after: i64 = crate::schema::todo_statuses::table
            .select(sql::<BigInt>("COUNT(*)"))
            .first(&mut conn)
            .expect("count todo_statuses after re-apply");
        assert_eq!(status_count_after, 3);
    }
}
