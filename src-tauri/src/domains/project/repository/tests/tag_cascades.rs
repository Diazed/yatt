use chrono::{Duration, NaiveDate};
use diesel::prelude::*;
use crate::domains::activity::models::{Activity, ActivityTag};
use crate::domains::activity::repository::create_activity;
use crate::domains::meeting::models::{Meeting, MeetingTag};
use crate::domains::project::models::Project;
use crate::domains::project::repository::create_project;
use crate::domains::tag::models::Tag;
use crate::domains::tag::repository::{create_tag, delete_tag, get_tags};
use crate::domains::time_tracking::models::{TimeEntry, TimeEntryTag};
use crate::domains::todo::models::{Todo, TodoTag};
use crate::domains::todo::repository::get_todo_status_by_role;
use crate::schema::{
    activity_tags, meeting_tags, meetings, time_entries, time_entry_tags, todo_tags, todos,
};

use super::setup_db;

#[test]
fn tag_delete_cascades_cleanly_across_activities_entries_todos_and_meetings() {
    let mut conn = setup_db();

    create_project(
        &mut conn,
        Project {
            id: "proj-1".to_string(),
            name: "Platform".to_string(),
            icon: None,
        },
    )
    .unwrap();

    create_activity(
        &mut conn,
        Activity {
            id: "act-1".to_string(),
            project_id: "proj-1".to_string(),
            name: "Development".to_string(),
            color: None,
            icon: None,
        },
        vec![],
    )
    .unwrap();

    let dt = NaiveDate::from_ymd_opt(2026, 12, 10)
        .unwrap()
        .and_hms_opt(10, 0, 0)
        .unwrap();
    diesel::insert_into(time_entries::table)
        .values(&TimeEntry {
            id: "te-1".to_string(),
            activity_id: "act-1".to_string(),
            start_time: dt,
            end_time: Some(dt + Duration::hours(1)),
            note: None,
            todo_id: None,
            meeting_id: None,
        })
        .execute(&mut conn)
        .unwrap();

    let todo_status = get_todo_status_by_role(&mut conn, "todo").unwrap();
    diesel::insert_into(todos::table)
        .values(&Todo {
            id: "todo-1".to_string(),
            project_id: Some("proj-1".to_string()),
            activity_id: Some("act-1".to_string()),
            status_id: todo_status.id,
            title: "Tagged Todo".to_string(),
            description: None,
            priority: None,
            due_date: None,
            sort_order: 0,
            gitlab_repo_id: None,
            gitlab_issue_id: None,
            gitlab_iid: None,
            gitlab_url: None,
            gitlab_state: None,
            gitlab_labels_json: None,
            local_completed_while_gitlab_open: false,
            created_at: dt,
            updated_at: dt,
            gitlab_item_type: None,
            jira_project_id: None,
            jira_issue_id: None,
            jira_issue_key: None,
            jira_url: None,
            jira_state: None,
            jira_status_category: None,
            jira_labels_json: None,
            external_assigned_to_me: true,
            external_assignee_name: None,
            estimated_seconds: None,
            external_logged_seconds: 0,
            external_updated_at: None,
            external_comment_count: 0,
            has_unread_updates: false,
            unread_reason: None,
            gitlab_confidential: false,
        })
        .execute(&mut conn)
        .unwrap();

    diesel::insert_into(meetings::table)
        .values(&Meeting {
            id: "meet-1".to_string(),
            name: "Standup".to_string(),
            days_of_week: "[1,2,3,4,5]".to_string(),
            start_time: "09:30".to_string(),
            estimated_duration: Some(15),
            auto_stop: true,
            activity_id: Some("act-1".to_string()),
        })
        .execute(&mut conn)
        .unwrap();

    create_tag(
        &mut conn,
        Tag {
            id: "tag-1".to_string(),
            name: "Backend".to_string(),
            color: Some("#3b82f6".to_string()),
        },
    )
    .unwrap();

    diesel::insert_into(activity_tags::table)
        .values(&ActivityTag {
            activity_id: "act-1".to_string(),
            tag_id: "tag-1".to_string(),
        })
        .execute(&mut conn)
        .unwrap();
    diesel::insert_into(time_entry_tags::table)
        .values(&TimeEntryTag {
            time_entry_id: "te-1".to_string(),
            tag_id: "tag-1".to_string(),
        })
        .execute(&mut conn)
        .unwrap();
    diesel::insert_into(todo_tags::table)
        .values(&TodoTag {
            todo_id: "todo-1".to_string(),
            tag_id: "tag-1".to_string(),
        })
        .execute(&mut conn)
        .unwrap();
    diesel::insert_into(meeting_tags::table)
        .values(&MeetingTag {
            meeting_id: "meet-1".to_string(),
            tag_id: "tag-1".to_string(),
        })
        .execute(&mut conn)
        .unwrap();

    delete_tag(&mut conn, "tag-1").unwrap();

    assert!(get_tags(&mut conn).unwrap().is_empty());
    assert_eq!(activity_tags::table.count().get_result::<i64>(&mut conn).unwrap(), 0);
    assert_eq!(time_entry_tags::table.count().get_result::<i64>(&mut conn).unwrap(), 0);
    assert_eq!(todo_tags::table.count().get_result::<i64>(&mut conn).unwrap(), 0);
    assert_eq!(meeting_tags::table.count().get_result::<i64>(&mut conn).unwrap(), 0);
}
