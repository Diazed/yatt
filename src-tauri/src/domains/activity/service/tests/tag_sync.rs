use chrono::NaiveDate;
use diesel::prelude::*;
use crate::domains::activity::models::Activity;
use crate::domains::activity::repository::create_activity;
use crate::domains::activity::service::update_activity_on_conn;
use crate::domains::project::models::Project;
use crate::domains::tag::models::Tag;
use crate::domains::time_tracking::models::{TimeEntry, TimeEntryTag};
use crate::schema::{projects, tags, time_entries, time_entry_tags};

fn setup_db() -> SqliteConnection {
    let mut conn = SqliteConnection::establish(":memory:").expect("in-memory db");
    crate::db::configure_connection(&mut conn);
    crate::db::run_migrations(&mut conn);
    conn
}

#[test]
fn update_activity_syncs_default_tags_retroactively_onto_existing_time_entries() {
    let mut conn = setup_db();

    diesel::insert_into(projects::table)
        .values(&Project {
            id: "p1".to_string(),
            name: "Proj".to_string(),
            icon: None,
        })
        .execute(&mut conn)
        .unwrap();

    diesel::insert_into(tags::table)
        .values(&vec![
            Tag { id: "t1".to_string(), name: "Old".to_string(), color: None },
            Tag { id: "t2".to_string(), name: "New".to_string(), color: None },
            Tag { id: "t3".to_string(), name: "Manual".to_string(), color: None },
        ])
        .execute(&mut conn)
        .unwrap();

    create_activity(
        &mut conn,
        Activity {
            id: "a1".to_string(),
            project_id: "p1".to_string(),
            name: "Coding".to_string(),
            color: None,
            icon: None,
        },
        vec!["t1".to_string()],
    )
    .unwrap();

    let dt = NaiveDate::from_ymd_opt(2026, 12, 10)
        .unwrap()
        .and_hms_opt(9, 0, 0)
        .unwrap();
    diesel::insert_into(time_entries::table)
        .values(&TimeEntry {
            id: "te1".to_string(),
            activity_id: "a1".to_string(),
            start_time: dt,
            end_time: Some(dt + chrono::Duration::hours(1)),
            note: None,
            todo_id: None,
            meeting_id: None,
        })
        .execute(&mut conn)
        .unwrap();
    diesel::insert_into(time_entry_tags::table)
        .values(&vec![
            TimeEntryTag { time_entry_id: "te1".to_string(), tag_id: "t1".to_string() },
            TimeEntryTag { time_entry_id: "te1".to_string(), tag_id: "t3".to_string() },
        ])
        .execute(&mut conn)
        .unwrap();

    // Replace default tags [t1] -> [t2]: t1 removed, t2 added, manual tag t3 preserved!
    update_activity_on_conn(
        &mut conn,
        "a1",
        Some("p1"),
        "Coding",
        None,
        None,
        vec!["t2".to_string()],
    )
    .unwrap();

    let mut tag_ids: Vec<String> = time_entry_tags::table
        .filter(time_entry_tags::time_entry_id.eq("te1"))
        .select(time_entry_tags::tag_id)
        .load(&mut conn)
        .unwrap();
    tag_ids.sort();
    assert_eq!(tag_ids, vec!["t2".to_string(), "t3".to_string()]);
}
