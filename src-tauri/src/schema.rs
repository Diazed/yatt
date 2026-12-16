// @generated automatically by Diesel CLI / updated for domain refactoring & GitLab/Jira/Todos.

diesel::table! {
    activities (id) {
        id -> Text,
        project_id -> Text,
        name -> Text,
        color -> Nullable<Text>,
        icon -> Nullable<Text>,
    }
}

diesel::table! {
    activity_custom_fields (id) {
        id -> Text,
        activity_id -> Text,
        field_name -> Text,
        field_value -> Text,
    }
}

diesel::table! {
    activity_tags (activity_id, tag_id) {
        activity_id -> Text,
        tag_id -> Text,
    }
}

diesel::table! {
    day_adjustments (id) {
        id -> Text,
        date -> Text,
        target_minutes -> Integer,
        note -> Nullable<Text>,
    }
}

diesel::table! {
    gitlab_connections (id) {
        id -> Text,
        name -> Text,
        base_url -> Text,
        username -> Nullable<Text>,
        gitlab_user_id -> Nullable<Integer>,
        created_at -> Timestamp,
        allow_insecure -> Bool,
    }
}

diesel::table! {
    gitlab_repos (id) {
        id -> Text,
        connection_id -> Text,
        project_id -> Text,
        default_activity_id -> Nullable<Text>,
        gitlab_project_id -> Integer,
        path_with_namespace -> Text,
        name -> Text,
        sync_scope -> Text,
        label_filter -> Nullable<Text>,
        last_synced_at -> Nullable<Timestamp>,
        exclude_label_filter -> Nullable<Text>,
        sync_merge_requests -> Bool,
        mr_sync_scope -> Text,
    }
}

diesel::table! {
    jira_connections (id) {
        id -> Text,
        name -> Text,
        base_url -> Text,
        auth_type -> Text,
        email -> Nullable<Text>,
        account_id -> Nullable<Text>,
        display_name -> Nullable<Text>,
        created_at -> Timestamp,
        allow_insecure -> Bool,
    }
}

diesel::table! {
    jira_projects (id) {
        id -> Text,
        connection_id -> Text,
        project_id -> Text,
        default_activity_id -> Nullable<Text>,
        jira_project_key -> Text,
        name -> Text,
        sync_scope -> Text,
        jql_filter -> Nullable<Text>,
        last_synced_at -> Nullable<Timestamp>,
    }
}

diesel::table! {
    meeting_tags (meeting_id, tag_id) {
        meeting_id -> Text,
        tag_id -> Text,
    }
}

diesel::table! {
    meetings (id) {
        id -> Text,
        name -> Text,
        days_of_week -> Text,
        start_time -> Text,
        estimated_duration -> Nullable<Integer>,
        auto_stop -> Bool,
        activity_id -> Nullable<Text>,
    }
}

diesel::table! {
    pauses (id) {
        id -> Text,
        time_entry_id -> Text,
        start_time -> Timestamp,
        end_time -> Nullable<Timestamp>,
        counts_as_work -> Bool,
    }
}

diesel::table! {
    projects (id) {
        id -> Text,
        name -> Text,
        icon -> Nullable<Text>,
    }
}

diesel::table! {
    settings (key) {
        key -> Text,
        value -> Text,
    }
}

diesel::table! {
    tags (id) {
        id -> Text,
        name -> Text,
        color -> Nullable<Text>,
    }
}

diesel::table! {
    time_entries (id) {
        id -> Text,
        activity_id -> Text,
        start_time -> Timestamp,
        end_time -> Nullable<Timestamp>,
        note -> Nullable<Text>,
        todo_id -> Nullable<Text>,
        meeting_id -> Nullable<Text>,
    }
}

diesel::table! {
    time_entry_tags (time_entry_id, tag_id) {
        time_entry_id -> Text,
        tag_id -> Text,
    }
}

diesel::table! {
    todo_attachments (id) {
        id -> Text,
        todo_id -> Text,
        file_name -> Text,
        mime_type -> Text,
        size_bytes -> Integer,
        storage_path -> Text,
        created_at -> Timestamp,
    }
}

diesel::table! {
    todo_checklist_items (id) {
        id -> Text,
        todo_id -> Text,
        title -> Text,
        is_checked -> Bool,
        sort_order -> Integer,
    }
}

diesel::table! {
    todo_statuses (id) {
        id -> Text,
        name -> Text,
        color -> Nullable<Text>,
        sort_order -> Integer,
        system_role -> Nullable<Text>,
        gitlab_labels_json -> Nullable<Text>,
        jira_statuses_json -> Nullable<Text>,
    }
}

diesel::table! {
    todo_tags (todo_id, tag_id) {
        todo_id -> Text,
        tag_id -> Text,
    }
}

diesel::table! {
    todos (id) {
        id -> Text,
        project_id -> Nullable<Text>,
        activity_id -> Nullable<Text>,
        status_id -> Text,
        title -> Text,
        description -> Nullable<Text>,
        priority -> Nullable<Text>,
        due_date -> Nullable<Text>,
        sort_order -> Integer,
        gitlab_repo_id -> Nullable<Text>,
        gitlab_issue_id -> Nullable<Integer>,
        gitlab_iid -> Nullable<Integer>,
        gitlab_url -> Nullable<Text>,
        gitlab_state -> Nullable<Text>,
        gitlab_labels_json -> Nullable<Text>,
        local_completed_while_gitlab_open -> Bool,
        created_at -> Timestamp,
        updated_at -> Timestamp,
        gitlab_item_type -> Nullable<Text>,
        jira_project_id -> Nullable<Text>,
        jira_issue_id -> Nullable<Text>,
        jira_issue_key -> Nullable<Text>,
        jira_url -> Nullable<Text>,
        jira_state -> Nullable<Text>,
        jira_status_category -> Nullable<Text>,
        jira_labels_json -> Nullable<Text>,
        external_assigned_to_me -> Bool,
        external_assignee_name -> Nullable<Text>,
        estimated_seconds -> Nullable<Integer>,
        external_logged_seconds -> Integer,
        external_updated_at -> Nullable<Text>,
        external_comment_count -> Integer,
        has_unread_updates -> Bool,
        unread_reason -> Nullable<Text>,
        gitlab_confidential -> Bool,
    }
}

diesel::joinable!(activities -> projects (project_id));
diesel::joinable!(activity_custom_fields -> activities (activity_id));
diesel::joinable!(activity_tags -> activities (activity_id));
diesel::joinable!(activity_tags -> tags (tag_id));
diesel::joinable!(gitlab_repos -> activities (default_activity_id));
diesel::joinable!(gitlab_repos -> gitlab_connections (connection_id));
diesel::joinable!(gitlab_repos -> projects (project_id));
diesel::joinable!(jira_projects -> activities (default_activity_id));
diesel::joinable!(jira_projects -> jira_connections (connection_id));
diesel::joinable!(jira_projects -> projects (project_id));
diesel::joinable!(meeting_tags -> meetings (meeting_id));
diesel::joinable!(meeting_tags -> tags (tag_id));
diesel::joinable!(meetings -> activities (activity_id));
diesel::joinable!(pauses -> time_entries (time_entry_id));
diesel::joinable!(time_entries -> activities (activity_id));
diesel::joinable!(time_entries -> todos (todo_id));
diesel::joinable!(time_entry_tags -> tags (tag_id));
diesel::joinable!(time_entry_tags -> time_entries (time_entry_id));
diesel::joinable!(todo_attachments -> todos (todo_id));
diesel::joinable!(todo_checklist_items -> todos (todo_id));
diesel::joinable!(todo_tags -> tags (tag_id));
diesel::joinable!(todo_tags -> todos (todo_id));
diesel::joinable!(todos -> activities (activity_id));
diesel::joinable!(todos -> gitlab_repos (gitlab_repo_id));
diesel::joinable!(todos -> jira_projects (jira_project_id));
diesel::joinable!(todos -> projects (project_id));
diesel::joinable!(todos -> todo_statuses (status_id));

diesel::allow_tables_to_appear_in_same_query!(
    activities,
    activity_custom_fields,
    activity_tags,
    day_adjustments,
    gitlab_connections,
    gitlab_repos,
    jira_connections,
    jira_projects,
    meeting_tags,
    meetings,
    pauses,
    projects,
    settings,
    tags,
    time_entries,
    time_entry_tags,
    todo_attachments,
    todo_checklist_items,
    todo_statuses,
    todo_tags,
    todos,
);
