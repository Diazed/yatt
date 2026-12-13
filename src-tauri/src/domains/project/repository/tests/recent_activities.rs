use chrono::{Duration, NaiveDate};
use diesel::prelude::*;
use crate::domains::activity::models::Activity;
use crate::domains::activity::repository::{create_activity, get_recently_used_activities};
use crate::domains::project::models::Project;
use crate::domains::project::repository::create_project;
use crate::domains::time_tracking::models::TimeEntry;
use crate::schema::time_entries;

use super::setup_db;

#[test]
fn get_recently_used_activities_deduplicates_orders_by_recency_and_handles_zero_limit() {
    let mut conn = setup_db();

    create_project(
        &mut conn,
        Project {
            id: "proj-1".to_string(),
            name: "Workspace".to_string(),
            icon: None,
        },
    )
    .unwrap();

    for (id, name) in [("act-1", "First"), ("act-2", "Second"), ("act-3", "Third")] {
        create_activity(
            &mut conn,
            Activity {
                id: id.to_string(),
                project_id: "proj-1".to_string(),
                name: name.to_string(),
                color: None,
                icon: None,
            },
            vec![],
        )
        .unwrap();
    }

    let base = NaiveDate::from_ymd_opt(2026, 12, 10)
        .unwrap()
        .and_hms_opt(8, 0, 0)
        .unwrap();
    let entries = [
        ("te-1", "act-1", 0),
        ("te-2", "act-2", 1),
        ("te-3", "act-1", 2),
        ("te-4", "act-3", 3),
        ("te-5", "act-2", 4),
    ];
    for (id, activity_id, offset_hours) in entries {
        let start = base + Duration::hours(offset_hours);
        diesel::insert_into(time_entries::table)
            .values(&TimeEntry {
                id: id.to_string(),
                activity_id: activity_id.to_string(),
                start_time: start,
                end_time: Some(start + Duration::minutes(30)),
                note: None,
                todo_id: None,
                meeting_id: None,
            })
            .execute(&mut conn)
            .unwrap();
    }

    let all_recent = get_recently_used_activities(&mut conn, 10).unwrap();
    assert_eq!(
        all_recent.iter().map(|a| a.id.as_str()).collect::<Vec<_>>(),
        vec!["act-2", "act-3", "act-1"]
    );

    let limited = get_recently_used_activities(&mut conn, 2).unwrap();
    assert_eq!(
        limited.iter().map(|a| a.id.as_str()).collect::<Vec<_>>(),
        vec!["act-2", "act-3"]
    );

    assert!(get_recently_used_activities(&mut conn, 0).unwrap().is_empty());
    assert!(get_recently_used_activities(&mut conn, -1).unwrap().is_empty());
}
