import type { FabricationPart } from './geometry'
import { searchNesting, validateNesting, type NestingOptions, type NestingResult } from './nesting'

export type NestingJob = {
  parts: FabricationPart[]
  options: NestingOptions
}
export type NestingStock = { kind: 'new-sheets' }
export type NestingRun = { phase: 'nesting'; result: NestingResult; stock: NestingStock }
export type NestingFinishReason = 'converged' | 'time-limit' | 'exhausted'
const stablePasses = 8
const maximumComputeMs = 60_000

export const automaticNestingFinish = (run: NestingRun, unchangedPasses: number, phaseElapsedMs: number): NestingFinishReason | undefined => {
  if (phaseElapsedMs >= maximumComputeMs) return 'time-limit'
  const { result } = run
  const phasesComplete = Object.values(result.stats.phases).every(phase => phase.completed >= phase.required)
  if (result.validation.valid && result.placements.length > 0 && result.unplaced.length === 0
    && result.sheets.length === result.metrics.sheetLowerBound && phasesComplete && unchangedPasses >= stablePasses) return 'converged'
}

/** Inventory, native geometry, instance identity and both representations of the sheet plan must agree. */
export const validNestingInventory = (parts: readonly FabricationPart[], result: NestingResult, options: NestingOptions): boolean => {
  if (!result?.validation?.valid || !result.placements?.length || result.unplaced?.length !== 0
    || result.placements.length !== parts.reduce((sum, part) => sum + part.count, 0)) return false
  const canonical = new Map(parts.map(part => [part.name, part]))
  if (canonical.size !== parts.length) return false
  const seen = new Set<string>()
  for (const placement of result.placements) {
    const part = canonical.get(placement.part.name), key = JSON.stringify([placement.part.name, placement.instance])
    if (!part || JSON.stringify(part) !== JSON.stringify(placement.part) || !Number.isInteger(placement.instance)
      || placement.instance < 0 || placement.instance >= part.count || seen.has(key)) return false
    seen.add(key)
  }
  const sheets = [...new Set(result.placements.map(placement => placement.sheet))].sort((a, b) => a - b)
  if (sheets.some((sheet, i) => sheet !== i) || result.sheets.length !== sheets.length) return false
  for (const [index, sheet] of result.sheets.entries()) {
    if (sheet.index !== index || JSON.stringify(sheet.placements) !== JSON.stringify(result.placements.filter(placement => placement.sheet === index))) return false
  }
  return validateNesting(result.placements, options).valid
}

/** Table and Tool parts share one inventory, one sheet count and one placement search. */
export function* searchNestingJob(job: NestingJob): Generator<NestingRun> {
  const stock: NestingStock = { kind: 'new-sheets' }
  for (const result of searchNesting(job.parts, job.options)) yield { phase: 'nesting', result, stock }
}
