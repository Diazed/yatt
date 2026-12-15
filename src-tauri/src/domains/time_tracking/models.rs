use chrono::NaiveDateTime;
use diesel::prelude::*;
use serde::{Deserialize, Serialize};
use crate::domains::activity::models::ActivityCustomField;
use crate::domains::tag::models::Tag;

#[derive(Debug, Clone, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::time_entries)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct TimeEntry {
    pub id: String,
    pub activity_id: String,
    pub start_time: NaiveDateTime,
    pub end_time: Option<NaiveDateTime>,
    pub note: Option<String>,
    pub todo_id: Option<String>,
    pub meeting_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::time_entry_tags)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct TimeEntryTag {
    pub time_entry_id: String,
    pub tag_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::pauses)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct Pause {
    pub id: String,
    pub time_entry_id: String,
    pub start_time: NaiveDateTime,
    pub end_time: Option<NaiveDateTime>,
    pub counts_as_work: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TimelineEntryDto {
    pub id: String,
    pub activity_id: String,
    pub activity_name: String,
    pub project_name: Option<String>,
    pub project_icon: Option<String>,
    pub activity_color: Option<String>,
    pub activity_icon: Option<String>,
    pub todo_id: Option<String>,
    pub todo_title: Option<String>,
    pub todo_gitlab_iid: Option<i32>,
    pub meeting_id: Option<String>,
    pub meeting_name: Option<String>,
    pub start_time: NaiveDateTime,
    pub end_time: Option<NaiveDateTime>,
    pub note: Option<String>,
    pub activity_custom_fields: Vec<ActivityCustomField>,
    pub tags: Vec<Tag>,
    pub pauses: Vec<Pause>,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct AdjacentTimeEntriesDto {
    pub previous: Option<TimelineEntryDto>,
    pub next: Option<TimelineEntryDto>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct GapAction {
    pub gap_index: usize,
    pub action: String, // "work" | "pause" | "activity" | "keep" (legacy "task" also supported)
    #[serde(alias = "task_id")]
    pub activity_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SplitSegmentPause {
    pub start_time: NaiveDateTime,
    pub end_time: Option<NaiveDateTime>,
    #[serde(default)]
    pub counts_as_work: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SplitSegment {
    pub activity_id: String,
    #[serde(default)]
    pub todo_id: Option<String>,
    #[serde(default)]
    pub meeting_id: Option<String>,
    pub start_time: NaiveDateTime,
    pub end_time: NaiveDateTime,
    pub tag_ids: Vec<String>,
    pub pauses: Vec<SplitSegmentPause>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::day_adjustments)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct DayAdjustment {
    pub id: String,
    pub date: String,
    pub target_minutes: i32,
    pub note: Option<String>,
}
