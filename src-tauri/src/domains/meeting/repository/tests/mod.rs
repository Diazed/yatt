use diesel::prelude::*;
use crate::domains::meeting::models::Meeting;
use crate::domains::meeting::repository::{
    create_meeting, delete_meeting, get_meetings, update_meeting,
};
use crate::domains::tag::models::Tag;
use crate::schema::meeting_tags::dsl::{meeting_id, meeting_tags, tag_id};
use crate::schema::tags as tags_schema;

#[test]
fn meeting_crud_replaces_default_tags_and_cascades_on_delete() {
    let mut conn = SqliteConnection::establish(":memory:").expect("in-memory db");
    crate::db::configure_connection(&mut conn);
    crate::db::run_migrations(&mut conn);

    diesel::insert_into(tags_schema::table)
        .values(&vec![
            Tag { id: "t1".to_string(), name: "Daily".to_string(), color: None },
            Tag { id: "t2".to_string(), name: "Sync".to_string(), color: None },
        ])
        .execute(&mut conn)
        .unwrap();

    create_meeting(
        &mut conn,
        Meeting {
            id: "m1".to_string(),
            name: "Standup".to_string(),
            days_of_week: "0,1,2,3,4".to_string(),
            start_time: "09:30".to_string(),
            estimated_duration: Some(15),
            auto_stop: false,
            activity_id: None,
        },
        vec!["t1".to_string()],
    )
    .unwrap();

    let updated = update_meeting(
        &mut conn,
        "m1",
        "Standup Neu",
        "0,2,4",
        "10:00",
        Some(30),
        true,
        None,
        vec!["t2".to_string()],
    )
    .unwrap();
    assert_eq!(updated.name, "Standup Neu");
    assert_eq!(updated.estimated_duration, Some(30));
    assert!(updated.auto_stop);

    let attached: Vec<String> = meeting_tags
        .filter(meeting_id.eq("m1"))
        .select(tag_id)
        .load(&mut conn)
        .unwrap();
    assert_eq!(attached, vec!["t2".to_string()]);

    delete_meeting(&mut conn, "m1").unwrap();
    assert!(get_meetings(&mut conn).unwrap().is_empty());
    let remaining_tags: Vec<String> = meeting_tags
        .filter(meeting_id.eq("m1"))
        .select(tag_id)
        .load(&mut conn)
        .unwrap();
    assert!(remaining_tags.is_empty());
}
