use chrono::{Duration, NaiveDate};
use diesel::prelude::*;
use crate::domains::activity::models::Activity;
use crate::domains::activity::repository::create_activity;
use crate::domains::project::models::Project;
use crate::domains::project::repository::{
    create_project, delete_project, get_projects, update_project,
};
use crate::domains::time_tracking::models::{Pause, TimeEntry};
use crate::schema::{activities, pauses, time_entries};

use super::setup_db;

#[test]
fn project_crud_and_cascade_delete_cleans_up_activities_and_time_entries() {
    let mut conn = setup_db();

    let created = create_project(
        &mut conn,
        Project {
            id: "proj-1".to_string(),
            name: "Initial Project".to_string(),
            icon: Some("Folder".to_string()),
        },
    )
    .unwrap();
    assert_eq!(created.name, "Initial Project");
    assert_eq!(get_projects(&mut conn).unwrap().len(), 1);

    let updated = update_project(&mut conn, "proj-1", "Renamed Project", None).unwrap();
    assert_eq!(updated.name, "Renamed Project");
    assert_eq!(updated.icon, None);

    create_activity(
        &mut conn,
        Activity {
            id: "act-1".to_string(),
            project_id: "proj-1".to_string(),
            name: "Coding".to_string(),
            color: None,
            icon: None,
        },
        vec![],
    )
    .unwrap();

    let start = NaiveDate::from_ymd_opt(2026, 12, 10)
        .unwrap()
        .and_hms_opt(9, 0, 0)
        .unwrap();
    diesel::insert_into(time_entries::table)
        .values(&TimeEntry {
            id: "te-1".to_string(),
            activity_id: "act-1".to_string(),
            start_time: start,
            end_time: Some(start + Duration::hours(2)),
            note: None,
            todo_id: None,
            meeting_id: None,
        })
        .execute(&mut conn)
        .unwrap();

    diesel::insert_into(pauses::table)
        .values(&Pause {
            id: "pause-1".to_string(),
            time_entry_id: "te-1".to_string(),
            start_time: start + Duration::minutes(30),
            end_time: Some(start + Duration::minutes(45)),
            counts_as_work: false,
        })
        .execute(&mut conn)
        .unwrap();

    delete_project(&mut conn, "proj-1").unwrap();

    assert!(get_projects(&mut conn).unwrap().is_empty());
    assert_eq!(activities::table.count().get_result::<i64>(&mut conn).unwrap(), 0);
    assert_eq!(time_entries::table.count().get_result::<i64>(&mut conn).unwrap(), 0);
    assert_eq!(pauses::table.count().get_result::<i64>(&mut conn).unwrap(), 0);
}
