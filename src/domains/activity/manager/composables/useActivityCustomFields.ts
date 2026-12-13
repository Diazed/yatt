import { ref } from 'vue'
import * as E from 'fp-ts/Either'
import {
  createActivity,
  updateActivity,
  addActivityCustomField,
  updateActivityCustomField,
  removeActivityCustomField,
  type Activity,
  type ActivityCustomField,
} from '../../api'
import { normalizeIconName } from '../../../../shared/ui/iconPickerCatalog'

interface UIField {
  id?: string
  field_name: string
  field_value: string
  deleted?: boolean
}

const persistSingleField = async (
  activityId: string,
  cf: UIField
): Promise<void> => {
  if (cf.deleted && cf.id) {
    await removeActivityCustomField(cf.id)()
    return
  }
  if (cf.deleted) return

  if (cf.id) {
    await updateActivityCustomField(cf.id, cf.field_name, cf.field_value)()
    return
  }
  await addActivityCustomField(activityId, cf.field_name, cf.field_value)()
}

const saveActivityRecord = async (
  item: Partial<Activity>,
  defaultTags: string[]
): Promise<string | undefined> => {
  if (!item.project_id) return undefined

  const payload = {
    projectId: item.project_id,
    name: item.name || '',
    color: item.color || null,
    icon: normalizeIconName(item.icon),
    defaultTags,
  }

  if (item.id) {
    await updateActivity({ id: item.id, ...payload })()
    return item.id
  }

  const result = await createActivity(payload)()
  return E.isRight(result) ? result.right.id : undefined
}

export function useActivityCustomFields() {
  const customFields = ref<UIField[]>([])

  const setCustomFields = (fields: ActivityCustomField[] = []): void => {
    customFields.value = fields.map((cf) => ({ ...cf }))
  }

  const addCustomField = (): void => {
    customFields.value.push({ field_name: 'Neues Feld', field_value: 'Wert' })
  }

  const removeField = (index: number): void => {
    const cf = customFields.value[index]
    if (cf.id) {
      cf.deleted = true
      return
    }
    customFields.value.splice(index, 1)
  }

  const saveActivityWithFields = async (
    item: Partial<Activity>,
    defaultTags: string[]
  ): Promise<boolean> => {
    const targetActivityId = await saveActivityRecord(item, defaultTags)
    if (!targetActivityId) return false

    for (const cf of customFields.value) {
      await persistSingleField(targetActivityId, cf)
    }
    return true
  }

  return {
    customFields,
    setCustomFields,
    addCustomField,
    removeField,
    saveActivityWithFields,
  }
}
