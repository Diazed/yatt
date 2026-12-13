use diesel::prelude::*;
use serde::{Deserialize, Serialize};
use crate::domains::tag::models::Tag;

#[derive(Debug, Clone, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::meetings)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct Meeting {
    pub id: String,
    pub name: String,
    pub days_of_week: String,
    pub start_time: String,
    pub estimated_duration: Option<i32>,
    pub auto_stop: bool,
    pub activity_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::meeting_tags)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct MeetingTag {
    pub meeting_id: String,
    pub tag_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MeetingDto {
    pub id: String,
    pub name: String,
    pub days_of_week: String,
    pub start_time: String,
    pub estimated_duration: Option<i32>,
    pub auto_stop: bool,
    pub activity_id: Option<String>,
    pub default_tags: Vec<Tag>,
}
