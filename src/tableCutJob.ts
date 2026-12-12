import { fabricationEstimate } from './fabricationLayout'
import { engravingLines, type FabricationPart, type Part } from './geometry'
import { readPart, type Config } from './model'
import { nestingOptions, nestingParts } from './nestingSettings'
import { validNestingInventory, type NestingJob, type NestingStock } from './nestingJob'
import type { NestingResult } from './nesting'
import { parseToolSelections, projectModelParts, toolSelectionsAtTable, toolLabels, type ToolId } from './tools/project'

export class TableCutJobError extends Error {
  readonly name = 'TableCutJobError'
  constructor(readonly code: 'part-limit' | 'invalid-layout', message: string, readonly selectionId?: string) { super(message) }
}
export type CutPartSource = { kind: 'table'; part: string; perCopy: number }
  | { kind: 'tool'; selectionId: string; tool: ToolId; part: string; perCopy: number }
/** Namespaces distinguish equal tool families and tool 'top' from table 'top'. Geometry is never rewritten. */
export const tableCutInventory = (config: Config, preparedParts?: Part[]) => {
  const tableParts = nestingParts(config, preparedParts)
  const sources: Record<string, CutPartSource> = Object.fromEntries(tableParts.map(part => [part.name, { kind: 'table', part: part.name, perCopy: part.count / config.nestingCopies }]))
  const parts: FabricationPart[] = [...tableParts]
  const selections = toolSelectionsAtTable(parseToolSelections(config.nestingTools), config)
  selections.forEach(({ id, project }, index) => {
    for (const source of projectModelParts(project, config)) {
      const name = `tool:${id}:${source.name}`
      parts.push({ ...source, name, label: `${toolLabels[project.tool]} № ${index + 1} — ${source.label}`, count: source.count * project.copies })
      sources[name] = { kind: 'tool', selectionId: id, tool: project.tool, part: source.name, perCopy: source.count }
    }
  })
  if (parts.reduce((count, part) => count + part.count, 0) > 256) throw new TableCutJobError('part-limit', 'Слишком много деталей для одной раскладки. Уменьшите количество столов или оснастки.')
  return { tableParts, parts, sources, selections, stock: { material: 'steel' as const, thickness: config.thickness } }
}

export const tableNestingJob = (config: Config): NestingJob => ({ parts: tableCutInventory(config).parts, options: nestingOptions(config) })

export const tableCutEngravings = (part: FabricationPart, config: Config) => {
  const name = readPart(part.name)
  return name ? engravingLines({ ...part, name }, config) : []
}

export const tableFabricationSummary = (config: Config, preparedParts?: Part[]) => {
  const inventory = tableCutInventory(config, preparedParts)
  return {
    ...fabricationEstimate(inventory.parts, { length: config.sheetLength, width: config.sheetWidth }),
    engraving: inventory.parts.reduce((total, part) => total + tableCutEngravings(part, config).reduce((length, line) => length + Math.hypot(line.to.x - line.from.x, line.to.y - line.from.y), 0) * part.count, 0) / 1000,
  }
}

export const validateTableCut = (config: Config, result: NestingResult, stock: NestingStock): boolean => {
  try {
    return stock.kind === 'new-sheets' && validNestingInventory(tableCutInventory(config).parts, result, nestingOptions(config))
  } catch { return false }
}
