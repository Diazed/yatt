import * as TE from 'fp-ts/TaskEither'
import { invokeTask, type AppError } from '../../../core/api'

export interface Setting {
  key: string
  value: string
}

export const getSettings = (): TE.TaskEither<AppError, Setting[]> => {
  return invokeTask<Setting[]>('get_settings')
}

export const setSetting = (key: string, value: string): TE.TaskEither<AppError, Setting> => {
  return invokeTask<Setting>('set_setting', { key, value })
}
