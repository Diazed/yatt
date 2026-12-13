import type { MockHandler, MockState } from './types'
import { asStr, genId } from './helpers'

export const createGitLabHandlers = (state: MockState): Record<string, MockHandler> => ({
  get_gitlab_connections: () => [...state.gitlabConnections],
  test_gitlab_connection: () => ({ gitlab_user_id: 101, username: 'maik', name: 'Maik (Dev Mock)' }),
  create_gitlab_connection: (args) => {
    const conn = {
      id: genId('conn'),
      name: asStr(args.name),
      base_url: asStr(args.baseUrl),
      username: 'maik',
      gitlab_user_id: 101,
      has_token: true,
      created_at: new Date().toISOString(),
    }
    state.gitlabConnections.push(conn)
    return conn
  },
  update_gitlab_connection: (args) =>
    state.gitlabConnections.find((c) => c.id === args.id) ?? state.gitlabConnections[0],
  delete_gitlab_connection: (args) => {
    state.gitlabConnections = state.gitlabConnections.filter((c) => c.id !== args.id)
  },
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
})
