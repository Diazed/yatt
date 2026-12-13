import {
  formatDecimalHours,
  formatReportDuration,
  type ReportHeader,
  type ReportRow,
} from './reportingHelpers'

export interface FormatCellOptions {
  timeFormat?: string
  numberFormat?: string
  forSpreadsheet?: boolean
}

export const formatCellValue = (
  row: ReportRow,
  colKey: string,
  options: FormatCellOptions = {}
): string => {
  if (colKey === 'duration') {
    if (options.forSpreadsheet && options.timeFormat === 'decimal') {
      return formatDecimalHours(row.durationSeconds, options.numberFormat)
    }
    return formatReportDuration(
      row.durationSeconds,
      options.timeFormat,
      options.numberFormat
    )
  }
  if (colKey === 'tags') {
    return row.tags.map((t) => t.name).join(', ')
  }
  return String(row[colKey] ?? '')
}

const sanitizeTsvCell = (value: string): string =>
  value.replace(/[\t\r\n]+/g, ' ')

export const buildTsvRow = (
  row: ReportRow,
  colKeys: string[],
  options: FormatCellOptions = {}
): string =>
  colKeys
    .map((key) =>
      sanitizeTsvCell(
        formatCellValue(row, key, { ...options, forSpreadsheet: true })
      )
    )
    .join('\t')

export const buildTsvTable = (
  rows: ReportRow[],
  headers: ReportHeader[],
  options: FormatCellOptions = {}
): string => {
  const colKeys = headers.map((h) => h.key)
  const headerLine = headers.map((h) => sanitizeTsvCell(h.title)).join('\t')
  const dataLines = rows.map((row) => buildTsvRow(row, colKeys, options))
  return [headerLine, ...dataLines].join('\r\n')
}

const escapeCsvCell = (value: string, delimiter: string): string => {
  if (
    value.includes('"') ||
    value.includes(delimiter) ||
    value.includes('\r') ||
    value.includes('\n')
  ) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

export const buildCsvContent = (
  rows: ReportRow[],
  headers: ReportHeader[],
  options: FormatCellOptions = {}
): string => {
  const delimiter = options.numberFormat === 'us' ? ',' : ';'
  const headerLine = headers
    .map((h) => escapeCsvCell(h.title, delimiter))
    .join(delimiter)
  const dataLines = rows.map((row) =>
    headers
      .map((h) =>
        escapeCsvCell(
          formatCellValue(row, h.key, { ...options, forSpreadsheet: true }),
          delimiter
        )
      )
      .join(delimiter)
  )
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`
}
