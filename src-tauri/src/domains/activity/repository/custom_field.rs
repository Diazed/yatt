use diesel::prelude::*;
use crate::error::AppError;
use crate::schema::activity_custom_fields;
use super::super::models::ActivityCustomField;

pub fn add_custom_field(
    conn: &mut SqliteConnection,
    new_field: ActivityCustomField,
) -> Result<ActivityCustomField, AppError> {
    diesel::insert_into(activity_custom_fields::table)
        .values(&new_field)
        .returning(ActivityCustomField::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn update_custom_field(
    conn: &mut SqliteConnection,
    id: &str,
    field_name: &str,
    field_value: &str,
) -> Result<ActivityCustomField, AppError> {
    diesel::update(activity_custom_fields::table.filter(activity_custom_fields::id.eq(id)))
        .set((
            activity_custom_fields::field_name.eq(field_name),
            activity_custom_fields::field_value.eq(field_value),
        ))
        .returning(ActivityCustomField::as_returning())
        .get_result(conn)
        .map_err(Into::into)
}

pub fn remove_custom_field(conn: &mut SqliteConnection, id: &str) -> Result<(), AppError> {
    diesel::delete(activity_custom_fields::table.filter(activity_custom_fields::id.eq(id)))
        .execute(conn)
        .map(|_| ())
        .map_err(Into::into)
}

pub fn get_activity_custom_fields(
    conn: &mut SqliteConnection,
    activity_id: &str,
) -> Result<Vec<ActivityCustomField>, AppError> {
    activity_custom_fields::table
        .filter(activity_custom_fields::activity_id.eq(activity_id))
        .select(ActivityCustomField::as_select())
        .load(conn)
        .map_err(Into::into)
}

pub fn get_custom_fields_for_activities(
    conn: &mut SqliteConnection,
    activity_ids: &[String],
) -> Result<Vec<ActivityCustomField>, AppError> {
    activity_custom_fields::table
        .filter(activity_custom_fields::activity_id.eq_any(activity_ids))
        .select(ActivityCustomField::as_select())
        .load(conn)
        .map_err(Into::into)
}

pub fn get_all_custom_field_names(conn: &mut SqliteConnection) -> Result<Vec<String>, AppError> {
    activity_custom_fields::table
        .select(activity_custom_fields::field_name)
        .distinct()
        .load::<String>(conn)
        .map_err(Into::into)
}
