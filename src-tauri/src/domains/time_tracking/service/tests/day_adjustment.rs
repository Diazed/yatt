use crate::domains::setting::repository as setting_repo;
use crate::domains::time_tracking::service::upsert_day_adjustments_range_on_conn;

use super::setup_in_memory_db;

#[test]
fn upsert_day_adjustments_range_skips_zero_target_weekdays_and_validates_inputs() {
    let mut conn1 = setup_in_memory_db();
    let res_default = upsert_day_adjustments_range_on_conn(
        &mut conn1,
        "2026-12-11".to_string(),
        "2026-12-15".to_string(),
        0,
        Some("  Urlaub  ".to_string()),
        true,
    )
    .unwrap();
    let dates_default: Vec<&str> = res_default.iter().map(|d| d.date.as_str()).collect();
    assert_eq!(dates_default, vec!["2026-12-11", "2026-12-14", "2026-12-15"]);
    assert!(res_default
        .iter()
        .all(|d| d.target_minutes == 0 && d.note.as_deref() == Some("Urlaub")));

    let mut conn2 = setup_in_memory_db();
    setting_repo::set_setting(&mut conn2, "target_hours_5", "0").unwrap();
    let res_custom_fri = upsert_day_adjustments_range_on_conn(
        &mut conn2,
        "2026-12-11".to_string(),
        "2026-12-15".to_string(),
        240,
        None,
        true,
    )
    .unwrap();
    let dates_custom_fri: Vec<&str> = res_custom_fri.iter().map(|d| d.date.as_str()).collect();
    assert_eq!(dates_custom_fri, vec!["2026-12-14", "2026-12-15"]);

    let mut conn3 = setup_in_memory_db();
    let res_no_skip = upsert_day_adjustments_range_on_conn(
        &mut conn3,
        "2026-12-11".to_string(),
        "2026-12-15".to_string(),
        480,
        None,
        false,
    )
    .unwrap();
    let dates_no_skip: Vec<&str> = res_no_skip.iter().map(|d| d.date.as_str()).collect();
    assert_eq!(
        dates_no_skip,
        vec![
            "2026-12-11",
            "2026-12-12",
            "2026-12-13",
            "2026-12-14",
            "2026-12-15",
        ]
    );

    let mut conn4 = setup_in_memory_db();
    let res_single_sat = upsert_day_adjustments_range_on_conn(
        &mut conn4,
        "2026-12-12".to_string(),
        "2026-12-12".to_string(),
        120,
        Some("Sondereinsatz".to_string()),
        true,
    )
    .unwrap();
    assert_eq!(res_single_sat.len(), 1);
    assert_eq!(res_single_sat[0].date, "2026-12-12");
    assert_eq!(res_single_sat[0].target_minutes, 120);

    let mut conn5 = setup_in_memory_db();
    let err_neg = upsert_day_adjustments_range_on_conn(
        &mut conn5,
        "2026-12-11".to_string(),
        "2026-12-11".to_string(),
        -1,
        None,
        true,
    )
    .unwrap_err();
    assert_eq!(err_neg.code, "ERR_VALIDATION_FAILED");

    let err_order = upsert_day_adjustments_range_on_conn(
        &mut conn5,
        "2026-12-15".to_string(),
        "2026-12-11".to_string(),
        0,
        None,
        true,
    )
    .unwrap_err();
    assert_eq!(err_order.code, "ERR_VALIDATION_FAILED");

    let err_too_long = upsert_day_adjustments_range_on_conn(
        &mut conn5,
        "2026-01-01".to_string(),
        "2027-01-03".to_string(),
        0,
        None,
        true,
    )
    .unwrap_err();
    assert_eq!(err_too_long.code, "ERR_VALIDATION_FAILED");

    let err_invalid_date = upsert_day_adjustments_range_on_conn(
        &mut conn5,
        "2026-13-45".to_string(),
        "2026-12-15".to_string(),
        0,
        None,
        true,
    )
    .unwrap_err();
    assert_eq!(err_invalid_date.code, "ERR_VALIDATION_FAILED");
}
