use diesel::sqlite::SqliteConnection;

pub fn establish_connection() -> SqliteConnection {
    crate::db::establish_connection()
}
