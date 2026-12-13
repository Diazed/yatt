import { invokeTask, type AppError } from '../../../core/api'
import * as TE from 'fp-ts/TaskEither'

export interface Project {
  id: string
  name: string
  icon: string | null
}

export const getProjects = (): TE.TaskEither<AppError, Project[]> => {
  return invokeTask<Project[]>('get_projects')
}

export const createProject = (
  name: string,
  icon: string | null
): TE.TaskEither<AppError, Project> => {
  return invokeTask<Project>('create_project', { name, icon })
}

export const updateProject = (
  id: string,
  name: string,
  icon: string | null
): TE.TaskEither<AppError, Project> => {
  return invokeTask<Project>('update_project', { id, name, icon })
}

export const deleteProject = (id: string): TE.TaskEither<AppError, void> => {
  return invokeTask<void>('delete_project', { id })
}
