-- Core domains: Projects, Activities, Tags
CREATE TABLE projects (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    icon TEXT
);

CREATE TABLE activities (
    id TEXT PRIMARY KEY NOT NULL,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    color TEXT,
    icon TEXT
);

CREATE TABLE activity_custom_fields (
    id TEXT PRIMARY KEY NOT NULL,
    activity_id TEXT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
    field_name TEXT NOT NULL,
    field_value TEXT NOT NULL
);

CREATE TABLE tags (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    color TEXT
);

CREATE TABLE activity_tags (
    activity_id TEXT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
    tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (activity_id, tag_id)
);

-- App settings & daily work-hour adjustments
CREATE TABLE settings (
    key TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
);

CREATE TABLE day_adjustments (
    id TEXT PRIMARY KEY NOT NULL,
    date TEXT NOT NULL UNIQUE,
    target_minutes INTEGER NOT NULL,
    note TEXT
);

-- Recurring meetings
CREATE TABLE meetings (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    days_of_week TEXT NOT NULL,
    start_time TEXT NOT NULL,
    estimated_duration INTEGER,
    auto_stop BOOLEAN NOT NULL DEFAULT 0,
    activity_id TEXT REFERENCES activities(id) ON DELETE SET NULL
);

CREATE TABLE meeting_tags (
    meeting_id TEXT NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
    tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (meeting_id, tag_id)
);

-- External integrations: GitLab & Jira
CREATE TABLE gitlab_connections (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    base_url TEXT NOT NULL,
    username TEXT,
    gitlab_user_id INTEGER,
    created_at TIMESTAMP NOT NULL
);

CREATE TABLE gitlab_repos (
    id TEXT PRIMARY KEY NOT NULL,
    connection_id TEXT NOT NULL REFERENCES gitlab_connections(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    default_activity_id TEXT REFERENCES activities(id) ON DELETE SET NULL,
    gitlab_project_id INTEGER NOT NULL,
    path_with_namespace TEXT NOT NULL,
    name TEXT NOT NULL,
    sync_scope TEXT NOT NULL DEFAULT 'assigned_to_me',
    label_filter TEXT,
    last_synced_at TIMESTAMP,
    exclude_label_filter TEXT,
    sync_merge_requests BOOLEAN NOT NULL DEFAULT 0,
    mr_sync_scope TEXT NOT NULL DEFAULT 'assigned_to_me,reviewer'
);

CREATE TABLE jira_connections (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    base_url TEXT NOT NULL,
    auth_type TEXT NOT NULL DEFAULT 'cloud',
    email TEXT,
    account_id TEXT,
    display_name TEXT,
    created_at TIMESTAMP NOT NULL
);

CREATE TABLE jira_projects (
    id TEXT PRIMARY KEY NOT NULL,
    connection_id TEXT NOT NULL REFERENCES jira_connections(id) ON DELETE CASCADE,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    default_activity_id TEXT REFERENCES activities(id) ON DELETE SET NULL,
    jira_project_key TEXT NOT NULL,
    name TEXT NOT NULL,
    sync_scope TEXT NOT NULL DEFAULT 'assigned_to_me',
    jql_filter TEXT,
    last_synced_at TIMESTAMP
);

-- Todo board & statuses
CREATE TABLE todo_statuses (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    color TEXT,
    sort_order INTEGER NOT NULL,
    system_role TEXT,
    gitlab_labels_json TEXT,
    jira_statuses_json TEXT
);

INSERT OR IGNORE INTO todo_statuses (id, name, color, sort_order, system_role) VALUES
    ('status-todo', 'Todo', '#64748b', 0, 'todo'),
    ('status-in-progress', 'In Arbeit', '#3b82f6', 1, 'in_progress'),
    ('status-done', 'Erledigt', '#22c55e', 2, 'done');

CREATE TABLE todos (
    id TEXT PRIMARY KEY NOT NULL,
    project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
    activity_id TEXT REFERENCES activities(id) ON DELETE SET NULL,
    status_id TEXT NOT NULL REFERENCES todo_statuses(id),
    title TEXT NOT NULL,
    description TEXT,
    priority TEXT,
    due_date TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    gitlab_repo_id TEXT REFERENCES gitlab_repos(id) ON DELETE SET NULL,
    gitlab_issue_id INTEGER,
    gitlab_iid INTEGER,
    gitlab_url TEXT,
    gitlab_state TEXT,
    gitlab_labels_json TEXT,
    local_completed_while_gitlab_open BOOLEAN NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    gitlab_item_type TEXT,
    jira_project_id TEXT REFERENCES jira_projects(id) ON DELETE SET NULL,
    jira_issue_id TEXT,
    jira_issue_key TEXT,
    jira_url TEXT,
    jira_state TEXT,
    jira_status_category TEXT,
    jira_labels_json TEXT,
    external_assigned_to_me BOOLEAN NOT NULL DEFAULT 1,
    external_assignee_name TEXT,
    estimated_seconds INTEGER,
    external_logged_seconds INTEGER NOT NULL DEFAULT 0
);

CREATE UNIQUE INDEX idx_todos_jira_unique
    ON todos(jira_project_id, jira_issue_id)
    WHERE jira_project_id IS NOT NULL AND jira_issue_id IS NOT NULL;

CREATE TABLE todo_checklist_items (
    id TEXT PRIMARY KEY NOT NULL,
    todo_id TEXT NOT NULL REFERENCES todos(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    is_checked BOOLEAN NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE todo_tags (
    todo_id TEXT NOT NULL REFERENCES todos(id) ON DELETE CASCADE,
    tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (todo_id, tag_id)
);

-- Time tracking
CREATE TABLE time_entries (
    id TEXT PRIMARY KEY NOT NULL,
    activity_id TEXT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP,
    note TEXT,
    todo_id TEXT REFERENCES todos(id) ON DELETE SET NULL,
    meeting_id TEXT
);

CREATE TABLE time_entry_tags (
    time_entry_id TEXT NOT NULL REFERENCES time_entries(id) ON DELETE CASCADE,
    tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (time_entry_id, tag_id)
);

CREATE TABLE pauses (
    id TEXT PRIMARY KEY NOT NULL,
    time_entry_id TEXT NOT NULL REFERENCES time_entries(id) ON DELETE CASCADE,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP,
    counts_as_work BOOLEAN NOT NULL DEFAULT 0
);
