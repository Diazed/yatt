use diesel::prelude::*;
use serde::{Deserialize, Serialize};
use crate::domains::tag::models::Tag;

#[derive(Debug, Clone, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::activities)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct Activity {
    pub id: String,
    pub project_id: String,
    pub name: String,
    pub color: Option<String>,
    pub icon: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::activity_custom_fields)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct ActivityCustomField {
    pub id: String,
    pub activity_id: String,
    pub field_name: String,
    pub field_value: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Queryable, Selectable, Insertable)]
#[diesel(table_name = crate::schema::activity_tags)]
#[diesel(check_for_backend(diesel::sqlite::Sqlite))]
pub struct ActivityTag {
    pub activity_id: String,
    pub tag_id: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ActivityDto {
    pub id: String,
    pub project_id: String,
    pub name: String,
    pub color: Option<String>,
    pub icon: Option<String>,
    pub custom_fields: Vec<ActivityCustomField>,
    pub default_tags: Vec<Tag>,
}
