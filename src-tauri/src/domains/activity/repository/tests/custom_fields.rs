use diesel::prelude::*;
use crate::domains::activity::models::{Activity, ActivityCustomField};
use crate::domains::activity::repository::{
    add_custom_field, create_activity, get_activity_custom_fields, get_all_custom_field_names,
    remove_custom_field, update_custom_field,
};
use crate::domains::project::models::Project;
use crate::schema::projects;

use super::setup_db;

#[test]
fn activity_custom_fields_crud_and_distinct_names_work_end_to_end() {
    let mut conn = setup_db();
    diesel::insert_into(projects::table)
        .values(&Project {
            id: "p1".to_string(),
            name: "Proj".to_string(),
            icon: None,
        })
        .execute(&mut conn)
        .unwrap();

    create_activity(
        &mut conn,
        Activity {
            id: "a1".to_string(),
            project_id: "p1".to_string(),
            name: "A1".to_string(),
            color: None,
            icon: None,
        },
        vec![],
    )
    .unwrap();
    create_activity(
        &mut conn,
        Activity {
            id: "a2".to_string(),
            project_id: "p1".to_string(),
            name: "A2".to_string(),
            color: None,
            icon: None,
        },
        vec![],
    )
    .unwrap();

    add_custom_field(
        &mut conn,
        ActivityCustomField {
            id: "cf1".to_string(),
            activity_id: "a1".to_string(),
            field_name: "Kostenstelle".to_string(),
            field_value: "DEV-100".to_string(),
        },
    )
    .unwrap();
    add_custom_field(
        &mut conn,
        ActivityCustomField {
            id: "cf2".to_string(),
            activity_id: "a2".to_string(),
            field_name: "Kostenstelle".to_string(),
            field_value: "OPS-200".to_string(),
        },
    )
    .unwrap();

    let names = get_all_custom_field_names(&mut conn).unwrap();
    assert_eq!(names, vec!["Kostenstelle".to_string()]);

    let updated = update_custom_field(&mut conn, "cf1", "Kostenstelle", "DEV-999").unwrap();
    assert_eq!(updated.field_value, "DEV-999");

    remove_custom_field(&mut conn, "cf2").unwrap();
    assert_eq!(get_activity_custom_fields(&mut conn, "a2").unwrap().len(), 0);
}
