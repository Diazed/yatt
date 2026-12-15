import type { ActivityCustomField } from '../../activity/api'
import type { Tag } from '../../tag/api'

export interface TimeEntry {
  id: string
  activity_id: string
  start_time: string
  end_time: string | null
  note: string | null
  todo_id: string | null
  meeting_id?: string | null
}

export interface Pause {
  id: string
  time_entry_id: string
  start_time: string
  end_time: string | null
  counts_as_work?: boolean
}

export interface TimelineEntryDto {
  id: string
  activity_id: string
  activity_name: string
  project_name: string | null
  project_icon: string | null
  activity_color: string | null
  activity_icon: string | null
  todo_id: string | null
  todo_title: string | null
  todo_gitlab_iid: number | null
  meeting_id?: string | null
  meeting_name?: string | null
  start_time: string
  end_time: string | null
  note: string | null
  activity_custom_fields: ActivityCustomField[]
  tags: Tag[]
  pauses: Pause[]
}

type GapActionType = 'work' | 'pause' | 'activity' | 'keep'

export interface GapAction {
  gap_index: number
  action: GapActionType
  activity_id: string | null
}

interface SplitSegmentPause {
  start_time: string
  end_time: string | null
  counts_as_work?: boolean
}

export interface SplitSegment {
  activity_id: string
  todo_id?: string | null
  meeting_id?: string | null
  start_time: string
  end_time: string
  tag_ids: string[]
  pauses: SplitSegmentPause[]
}

export interface DayAdjustment {
  id: string
  date: string
  target_minutes: number
  note: string | null
}

export interface AdjacentTimeEntriesDto {
  previous: TimelineEntryDto | null
  next: TimelineEntryDto | null
}
