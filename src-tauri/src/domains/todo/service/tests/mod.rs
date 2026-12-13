mod status;
mod timer;
mod todo_crud;

use diesel::prelude::*;
use crate::domains::activity::models::{Activity, ActivityTag};
use crate::domains::project::models::Project;
use crate::domains::tag::models::Tag;
use crate::schema::{activities, activity_tags, projects, tags};

pub(super) fn setup_in_memory_db() -> SqliteConnection {
    let mut conn = SqliteConnection::establish(":memory:").expect("in-memory db");
    crate::db::configure_connection(&mut conn);
    crate::db::run_migrations(&mut conn);
    conn
}

pub(super) fn seed_project_and_activity(conn: &mut SqliteConnection) {
    diesel::insert_into(projects::table)
        .values(&Project {
            id: "proj-1".to_string(),
            name: "Core Platform".to_string(),
            icon: Some("Folder".to_string()),
        })
        .execute(conn)
        .unwrap();

    diesel::insert_into(activities::table)
        .values(&Activity {
            id: "act-1".to_string(),
            project_id: "proj-1".to_string(),
            name: "Backend Engineering".to_string(),
            color: Some("#3b82f6".to_string()),
            icon: Some("Code".to_string()),
        })
        .execute(conn)
        .unwrap();

    diesel::insert_into(tags::table)
        .values(&Tag {
            id: "tag-rust".to_string(),
            name: "Rust".to_string(),
            color: Some("#f97316".to_string()),
        })
        .execute(conn)
        .unwrap();

    diesel::insert_into(activity_tags::table)
        .values(&ActivityTag {
            activity_id: "act-1".to_string(),
            tag_id: "tag-rust".to_string(),
        })
        .execute(conn)
        .unwrap();
}
