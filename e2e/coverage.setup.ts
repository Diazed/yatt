import { createCoverageReport } from './coverage.config'

export default async function globalSetup() {
  if (process.env.COLLECT_COVERAGE === '1') {
    createCoverageReport().cleanCache()
  }
}
