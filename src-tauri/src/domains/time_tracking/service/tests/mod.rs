mod contiguous;
mod day_adjustment;
mod overtime;
mod split;
mod time_entry;
mod timeline;

use diesel::prelude::*;
use crate::domains::activity::models::Activity;
use crate::domains::project::models::Project;
use crate::domains::tag::models::Tag;
use crate::schema::{activities, projects, tags};

pub(super) fn setup_in_memory_db() -> SqliteConnection {
    let mut conn = SqliteConnection::establish(":memory:").expect("in-memory db");
    crate::db::configure_connection(&mut conn);
    crate::db::run_migrations(&mut conn);
    conn
}

pub(super) fn seed_project_activities_and_tags(conn: &mut SqliteConnection) {
    diesel::insert_into(projects::table)
        .values(&Project {
            id: "p1".to_string(),
            name: "Core".to_string(),
            icon: None,
        })
        .execute(conn)
        .unwrap();

    diesel::insert_into(activities::table)
        .values(&vec![
            Activity {
                id: "a1".to_string(),
                project_id: "p1".to_string(),
                name: "Dev".to_string(),
                color: Some("#3b82f6".to_string()),
                icon: None,
            },
            Activity {
                id: "a2".to_string(),
                project_id: "p1".to_string(),
                name: "Review".to_string(),
                color: Some("#10b981".to_string()),
                icon: None,
            },
        ])
        .execute(conn)
        .unwrap();

    diesel::insert_into(tags::table)
        .values(&vec![
            Tag {
                id: "t1".to_string(),
                name: "Backend".to_string(),
                color: None,
            },
            Tag {
                id: "t2".to_string(),
                name: "Urgent".to_string(),
                color: None,
            },
        ])
        .execute(conn)
        .unwrap();
}
