import type { TodoDto } from '../../../todo/api'

export type TolerancePercent = 0 | 10 | 15 | 25
export type EstimationTendency = 'under' | 'accurate' | 'over'
export type SizeBucketKey = 'short' | 'medium' | 'long'
export type InsightTone = 'success' | 'warning' | 'info'
export type InsightIconKind = 'check' | 'up' | 'down' | 'bulb'

export interface AnalyzedTask {
  id: string
  title: string
  projectId: string
  projectName: string
  estimatedSeconds: number
  actualSeconds: number
  deviationPercent: number
  ratio: number
  tendency: EstimationTendency
  sizeBucket: SizeBucketKey
  statusRole: TodoDto['status_system_role']
}

export interface SizeBucketStat {
  key: SizeBucketKey
  label: string
  shortLabel: string
  count: number
  estimatedHours: number
  actualHours: number
  medianDeviationPercent: number
}

export interface ProjectEstimationStat {
  projectId: string
  projectName: string
  count: number
  withinPercent: number
  medianDeviationPercent: number
  tendency: EstimationTendency
}

export interface EstimationInsight {
  id: string
  tone: InsightTone
  icon: InsightIconKind
  title: string
  description: string
  metric?: string
}

export interface EstimationSummary {
  totalCount: number
  withinEstimatePercent: number
  medianDeviationPercent: number
  recommendedMultiplier: number
  underestimatedCount: number
  onTargetCount: number
  overestimatedCount: number
}

export interface ProjectFilterOption {
  value: string
  label: string
}
