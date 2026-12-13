import { createCoverageReport } from './coverage.config'

export default async function globalTeardown() {
  if (process.env.COLLECT_COVERAGE === '1') {
    await createCoverageReport().generate()
  }
}
