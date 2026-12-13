import { CoverageReport } from 'monocart-coverage-reports'

export function createCoverageReport() {
  return new CoverageReport({
    name: 'YATT Frontend E2E Coverage',
    outputDir: './coverage/e2e',
    reports: [
      ['console-summary', { metrics: ['bytes', 'statements', 'branches', 'functions', 'lines'] }],
      ['v8'],
      ['json', { file: 'coverage-final.json' }],
      ['json-summary', { file: 'coverage-summary.json' }],
    ],
    entryFilter: (entry) => entry.url.includes('/src/') && !entry.url.endsWith('.css') && !entry.url.includes('type=style'),
    sourceFilter: (sourcePath) => {
      const norm = sourcePath.replace(/\\/g, '/')
      return (
        !norm.includes('node_modules') &&
        !norm.includes('devMock') &&
        !norm.endsWith('.css') &&
        !norm.includes('type=style')
      )
    },
  })
}
