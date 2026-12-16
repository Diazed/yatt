import type { MockHandler, MockState } from './types'
import { asStr, genId, validateInsecureUrl } from './helpers'

const ONE_PX_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2dIAAAAASUVORK5CYII='

const createGitLabConnectionHandlers = (state: MockState): Record<string, MockHandler> => ({
  get_gitlab_connections: () => [...state.gitlabConnections],
  test_gitlab_connection: (args) => {
    validateInsecureUrl(args.baseUrl, args.allowInsecure)
    return { gitlab_user_id: 101, username: 'maik', name: 'Maik (Dev Mock)' }
  },
  create_gitlab_connection: (args) => {
    validateInsecureUrl(args.baseUrl, args.allowInsecure)
    const conn = {
      id: genId('conn'),
      name: asStr(args.name),
      base_url: asStr(args.baseUrl),
      username: 'maik',
      gitlab_user_id: 101,
      has_token: true,
      allow_insecure: args.allowInsecure === true,
      created_at: new Date().toISOString(),
    }
    state.gitlabConnections.push(conn)
    return conn
  },
  update_gitlab_connection: (args) => {
    validateInsecureUrl(args.baseUrl, args.allowInsecure)
    const conn = state.gitlabConnections.find((c) => c.id === args.id) ?? state.gitlabConnections[0]
    if (conn) {
      conn.name = asStr(args.name, conn.name)
      conn.base_url = asStr(args.baseUrl, conn.base_url)
      conn.allow_insecure = args.allowInsecure === true
    }
    return conn
  },
  delete_gitlab_connection: (args) => {
    state.gitlabConnections = state.gitlabConnections.filter((c) => c.id !== args.id)
  },
})

const createGitLabRepoAndSyncHandlers = (state: MockState): Record<string, MockHandler> => ({
  search_gitlab_remote_projects: () => [
    {
      id: 9002,
      name: 'web-portal',
      path_with_namespace: 'company/web-portal',
      web_url: 'https://gitlab.example.com/company/web-portal',
    },
  ],
  get_gitlab_repos: (args) =>
    args.projectId ? state.gitlabRepos.filter((r) => r.project_id === args.projectId) : [...state.gitlabRepos],
  link_gitlab_repo: () => state.gitlabRepos[0],
  update_gitlab_repo: () => state.gitlabRepos[0],
  unlink_gitlab_repo: (args) => {
    state.gitlabRepos = state.gitlabRepos.filter((r) => r.id !== args.id)
  },
  sync_gitlab_repo: () => ({
    synced_repos: 1, created_todos: 0, updated_todos: 1, closed_todos: 0, reopened_todos: 0, errors: [],
  }),
  sync_all_gitlab_repos: () => ({
    synced_repos: state.gitlabRepos.length, created_todos: 0, updated_todos: 1, closed_todos: 0, reopened_todos: 0, errors: [],
  }),
  fetch_gitlab_image: () => ONE_PX_PNG_DATA_URL,
  get_external_commits: (args) => {
    const todo = state.todos.find((t) => t.id === args.todoId)
    if (!todo || todo.gitlab_issue_id === null) return []
    const baseUrl = todo.gitlab_repo_path
      ? `https://gitlab.example.com/${todo.gitlab_repo_path}`
      : 'https://gitlab.example.com/yatt/desktop-app'
    return [
      {
        id: 'a1b2c3d4e5f60001a1b2c3d4e5f60001a1b2c3d4',
        short_id: 'a1b2c3d4',
        title: `feat: ${todo.title}`,
        author_name: 'Maik',
        committed_date: new Date(Date.now() - 3600_000).toISOString(),
        web_url: `${baseUrl}/-/commit/a1b2c3d4e5f60001a1b2c3d4e5f60001a1b2c3d4`,
        mr_iid: todo.gitlab_item_type === 'merge_request' ? todo.gitlab_iid : 18,
      },
      {
        id: 'f6e5d4c3b2a10002f6e5d4c3b2a10002f6e5d4c3',
        short_id: 'f6e5d4c3',
        title: 'test: add batch query benchmark coverage',
        author_name: 'Maik',
        committed_date: new Date(Date.now() - 7200_000).toISOString(),
        web_url: `${baseUrl}/-/commit/f6e5d4c3b2a10002f6e5d4c3b2a10002f6e5d4c3`,
        mr_iid: todo.gitlab_item_type === 'merge_request' ? todo.gitlab_iid : null,
      },
    ]
  },
})

export const createGitLabHandlers = (state: MockState): Record<string, MockHandler> => ({
  ...createGitLabConnectionHandlers(state),
  ...createGitLabRepoAndSyncHandlers(state),
})
