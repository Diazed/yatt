import { computed, onUnmounted, ref, type Ref } from 'vue'
import type { ReportHeader, ReportRow } from './reportingHelpers'
import {
  buildCsvContent,
  buildTsvRow,
  buildTsvTable,
  formatCellValue,
} from './reportingExportHelpers'

interface UseReportingExportOptions {
  timeFormat: Ref<string>
  numberFormat: Ref<string>
}

const fallbackCopyText = (text: string): boolean => {
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  try {
    return document.execCommand('copy')
  } finally {
    document.body.removeChild(textarea)
  }
}

const writeToClipboard = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fallback to execCommand below for restricted WebView contexts
  }
  return fallbackCopyText(text)
}

const triggerCsvDownload = (csv: string, filename: string): void => {
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const useToastNotification = () => {
  const toastMessage = ref<string | null>(null)
  let toastTimer: ReturnType<typeof setTimeout> | null = null

  const showToast = (message: string): void => {
    if (toastTimer) clearTimeout(toastTimer)
    toastMessage.value = message
    toastTimer = setTimeout(() => {
      toastMessage.value = null
      toastTimer = null
    }, 2500)
  }

  onUnmounted(() => {
    if (toastTimer) clearTimeout(toastTimer)
  })

  return { toastMessage, showToast }
}

export function useReportingExport(options: UseReportingExportOptions) {
  const { toastMessage, showToast } = useToastNotification()

  const exportOptions = computed(() => ({
    timeFormat: options.timeFormat.value,
    numberFormat: options.numberFormat.value,
  }))

  const copyText = async (text: string, successMsg: string): Promise<void> => {
    const ok = await writeToClipboard(text)
    showToast(ok ? successMsg : 'Kopieren fehlgeschlagen')
  }

  const copyCell = async (row: ReportRow, colKey: string): Promise<void> => {
    const val = formatCellValue(row, colKey, { ...exportOptions.value, forSpreadsheet: false })
    if (!val) {
      showToast('Zelle ist leer')
      return
    }
    await copyText(val, 'Zellenwert kopiert')
  }

  const copySingleRow = async (row: ReportRow, headers: ReportHeader[]): Promise<void> => {
    if (headers.length === 0) return
    const tsv = buildTsvRow(row, headers.map((h) => h.key), exportOptions.value)
    await copyText(tsv, 'Zeile für Excel kopiert')
  }

  const copyAllRowsForExcel = async (rows: ReportRow[], headers: ReportHeader[]): Promise<void> => {
    if (rows.length === 0 || headers.length === 0) {
      showToast('Keine Einträge zum Kopieren')
      return
    }
    const tsv = buildTsvTable(rows, headers, exportOptions.value)
    await copyText(tsv, `${rows.length} Zeilen für Excel kopiert`)
  }

  const downloadCsv = (
    rows: ReportRow[],
    headers: ReportHeader[],
    startDate: string,
    endDate: string
  ): void => {
    if (rows.length === 0 || headers.length === 0) {
      showToast('Keine Einträge zum Exportieren')
      return
    }
    const csv = buildCsvContent(rows, headers, exportOptions.value)
    triggerCsvDownload(csv, `yatt-report_${startDate}_${endDate}.csv`)
    showToast('CSV-Datei heruntergeladen')
  }

  return { toastMessage, copyText, copyCell, copySingleRow, copyAllRowsForExcel, downloadCsv }
}
