import { fixtureGridPoints, type FabricationPart } from '../geometry'
import type { Config } from '../model'
import type { NestingResult } from '../nesting'
import { validNestingInventory } from '../nestingJob'
import { automaticNestingOptions } from '../nestingSettings'
import { extensionAssembly, extensionDefaults, extensionParts, extensionToolingDefaults, type ExtensionConfig, type ExtensionToolingSystem } from './extension'
import { compactExtensionAssembly, compactExtensionDefaults, compactExtensionParts, type CompactExtensionConfig } from './compactExtension'
import { viseModuleAssembly, viseModuleDefaults, viseModuleParts, type ViseModuleConfig } from './viseModule'
import { squareDefaults, squareParts, type SquareConfig } from './square'
import { cornerBracketAssembly, cornerBracketDefaults, cornerBracketParts, type CornerBracketConfig } from './cornerBracket'

export const toolIds = ['extension', 'compactExtension', 'square', 'cornerBracket', 'viseModule'] as const
export type ToolId = typeof toolIds[number]
export const isToolId = (value: unknown): value is ToolId => toolIds.some(id => id === value)
export type ToolSheet = { length: number; width: number; edgeGap: number; partGap: number }
type ProjectBase = { sheet: ToolSheet; copies: number }
export type ToolProject = ProjectBase & ({ version: 6; tool: 'extension'; size: ExtensionConfig } | { version: 3; tool: 'compactExtension'; size: CompactExtensionConfig } | { version: 4; tool: 'square'; size: SquareConfig } | { version: 6; tool: 'cornerBracket'; size: CornerBracketConfig } | { version: 3; tool: 'viseModule'; size: ViseModuleConfig })
type Vector3 = [number, number, number]
export type ToolSelection = { id: string; project: ToolProject }
export type ToolPlacement = { part: string; instance: number; origin: Vector3; axes: [Vector3, Vector3, Vector3] }

export const toolLabels: Record<ToolId, string> = { extension: 'Клиновое расширение стола', compactExtension: 'Компактное расширение стола', square: 'Плоский сварочный угольник', cornerBracket: 'Внутренний угловой кронштейн', viseModule: 'Модуль крепления тисков' }
export const setToolSelectionCopies = (selections: ToolSelection[], id: string, copies: number): ToolSelection[] => {
  if (!Number.isFinite(copies)) return selections
  const next = Math.min(10, Math.floor(copies))
  return next < 1 ? selections.filter(row => row.id !== id) : selections.map(row => row.id === id ? { ...row, project: { ...row.project, copies: next } } : row)
}
export const defaultToolProject: ToolProject & { tool: 'extension' } = {
  version: 6, tool: 'extension', size: { ...extensionDefaults },
  sheet: { length: 3000, width: 1500, edgeGap: 10, partGap: 5 }, copies: 1,
}
export const defaultSquareProject: ToolProject & { tool: 'square' } = {
  version: 4, tool: 'square', size: { ...squareDefaults },
  sheet: { ...defaultToolProject.sheet }, copies: 1,
}
export const defaultCornerBracketProject: ToolProject & { tool: 'cornerBracket' } = {
  version: 6, tool: 'cornerBracket', size: { ...cornerBracketDefaults },
  sheet: { ...defaultToolProject.sheet }, copies: 1,
}
export const defaultCompactExtensionProject: ToolProject & { tool: 'compactExtension' } = {
  version: 3, tool: 'compactExtension', size: { ...compactExtensionDefaults },
  sheet: { ...defaultToolProject.sheet }, copies: 1,
}
export const defaultViseModuleProject: ToolProject & { tool: 'viseModule' } = {
  version: 3, tool: 'viseModule', size: { ...viseModuleDefaults },
  sheet: { ...defaultToolProject.sheet }, copies: 1,
}
export const toolDefaults = { extension: defaultToolProject, compactExtension: defaultCompactExtensionProject, square: defaultSquareProject, cornerBracket: defaultCornerBracketProject, viseModule: defaultViseModuleProject } satisfies Record<ToolId, ToolProject>

const finite = (value: unknown, min: number, max: number) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
const exactKeys = (value: Record<string, unknown>, keys: string[]) => Object.keys(value).length === keys.length && keys.every(key => key in value)
const object = (value: unknown): Record<string, unknown> | undefined => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined
export class ToolProjectError extends Error {
  readonly name = 'ToolProjectError'
  constructor(readonly code: 'invalid-json' | 'invalid-field' | 'unsupported-version' | 'invalid-layout' | 'mounting-grid-mismatch', message: string) { super(message) }
}
const number = (value: unknown) => { if (typeof value !== 'number') throw new ToolProjectError('invalid-field', 'Числовые поля проекта должны содержать числа'); return value }
const grid = (value: unknown): Config['grid'] => { if (value !== 'square' && value !== 'staggered') throw new ToolProjectError('invalid-field', 'Схема сетки стола не поддерживается'); return value }

/** Only the current thickness-free schema can reach the editor or fabrication exports. */
export const parseToolProject = (text: string): ToolProject => {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw new ToolProjectError('invalid-json', 'Некорректный JSON проекта') }
  const root = object(raw)
  if (!root || !exactKeys(root, ['version', 'tool', 'size', 'sheet', 'copies'])) throw new ToolProjectError('invalid-field', 'В проекте есть неизвестные поля или отсутствуют обязательные')
  if (!isToolId(root.tool)) throw new ToolProjectError('unsupported-version', 'Версия проекта или тип оснастки не поддерживается')
  const legacyCompactExtension = root.tool === 'compactExtension' && root.version === 2
  if (root.version !== toolDefaults[root.tool].version && !legacyCompactExtension) throw new ToolProjectError('unsupported-version', 'Версия проекта или тип оснастки не поддерживается')
  const size = object(root.size), sheet = object(root.sheet)
  const sizeKeys = legacyCompactExtension
    ? [...Object.keys(compactExtensionDefaults), 'tipHeight', 'taperRun', 'windowInset', 'windowRadius', 'tabWidth', 'clearance']
    : Object.keys(toolDefaults[root.tool].size)
  if (!size || !exactKeys(size, sizeKeys) || !sheet || !exactKeys(sheet, ['length', 'width', 'edgeGap', 'partGap'])) throw new ToolProjectError('invalid-field', 'Размеры проекта заданы некорректно')
  const base: ProjectBase = {
    sheet: { length: number(sheet.length), width: number(sheet.width), edgeGap: number(sheet.edgeGap), partGap: number(sheet.partGap) }, copies: number(root.copies),
  }
  if (!finite(base.sheet.length, 100, 6000) || !finite(base.sheet.width, 100, 6000) || !finite(base.sheet.edgeGap, 0, 100) || !finite(base.sheet.partGap, 0, 100) || !Number.isInteger(base.copies) || base.copies < 1 || base.copies > 10) throw new ToolProjectError('invalid-field', 'Размер листа или количество копий выходит за поддерживаемые пределы')
  const common = { length: number(size.length), width: number(size.width) }
  if (legacyCompactExtension) for (const key of ['tipHeight', 'taperRun', 'windowInset', 'windowRadius', 'tabWidth', 'clearance']) number(size[key])
  switch (root.tool) {
    case 'extension': return { ...base, version: 6, tool: 'extension', size: { ...common, height: number(size.height) } }
    case 'compactExtension': return { ...base, version: 3, tool: 'compactExtension', size: { ...common, height: number(size.height), holeDiameter: number(size.holeDiameter), holePitch: number(size.holePitch), holeInset: number(size.holeInset) } }
    case 'viseModule': return { ...base, version: 3, tool: 'viseModule', size: { ...common, height: number(size.height), holeDiameter: number(size.holeDiameter), holePitch: number(size.holePitch), holeInset: number(size.holeInset), grid: grid(size.grid), slotWidth: number(size.slotWidth), slotInnerRadius: number(size.slotInnerRadius), tipHeight: number(size.tipHeight), tabWidth: number(size.tabWidth), clearance: number(size.clearance) } }
    case 'square': return { ...base, version: 4, tool: 'square', size: { ...common, armWidth: number(size.armWidth), holeDiameter: number(size.holeDiameter), endOffset: number(size.endOffset) } }
    case 'cornerBracket': return { ...base, version: 6, tool: 'cornerBracket', size: { ...common, height: number(size.height), holeDiameter: number(size.holeDiameter), holePitch: number(size.holePitch), slotLength: number(size.slotLength), cornerCut: number(size.cornerCut), tipWidth: number(size.tipWidth), tabWidth: number(size.tabWidth), clearance: number(size.clearance) } }
  }
}

type ToolTableSettings = Pick<Config, 'length' | 'width' | 'height' | 'thickness' | 'holeDiameter' | 'pitch' | 'margin' | 'grid'>
type ToolRuntimeSettings = Pick<Config, 'thickness'> & Partial<ExtensionToolingSystem>

const projectWithTooling = (project: ToolProject, tooling: ExtensionToolingSystem): ToolProject => {
  switch (project.tool) {
    case 'extension': return project
    case 'compactExtension': return { ...project, size: { ...project.size, holeDiameter: tooling.holeDiameter, holePitch: tooling.pitch, holeInset: tooling.margin } }
    case 'viseModule': return { ...project, size: { ...project.size, holeDiameter: tooling.holeDiameter, holePitch: tooling.pitch, holeInset: tooling.margin, grid: tooling.grid } }
    case 'square': return { ...project, size: { ...project.size, holeDiameter: tooling.holeDiameter } }
    case 'cornerBracket': return { ...project, size: { ...project.size, holeDiameter: tooling.holeDiameter, holePitch: tooling.pitch } }
  }
}
const runtimeTooling = (project: ToolProject, table: ToolRuntimeSettings): ExtensionToolingSystem => ({
  holeDiameter: table.holeDiameter ?? ('holeDiameter' in project.size ? project.size.holeDiameter : extensionToolingDefaults.holeDiameter),
  pitch: table.pitch ?? ('holePitch' in project.size ? project.size.holePitch : extensionToolingDefaults.pitch),
  margin: table.margin ?? ('holeInset' in project.size ? project.size.holeInset : extensionToolingDefaults.margin),
  grid: table.grid ?? ('grid' in project.size ? project.size.grid : extensionToolingDefaults.grid),
})

/** The table owns stock and the shared tooling system used by every Tool. */
export const projectAtTable = (project: ToolProject, table: ToolTableSettings): ToolProject => projectWithTooling(project, table)

/** Explicitly discards one Tool's saved geometry while retaining its sheet settings. */
export const resetToolProject = (project: ToolProject, table: ToolTableSettings): ToolProject => {
  const defaults = toolDefaults[project.tool]
  return projectAtTable({ ...defaults, size: { ...defaults.size }, sheet: { ...project.sheet } } as ToolProject, table)
}

export const toolSelectionsAtTable = (selections: ToolSelection[], table: ToolTableSettings): ToolSelection[] => selections.map(row => {
  const project = projectAtTable(row.project, table)
  projectModelParts(project, table)
  if (project.tool === 'viseModule') {
    const hostGrid = new Set(fixtureGridPoints(Math.max(table.length, table.width), table.height, table).map(p => `${p.x}:${p.y}`))
    const mountingGrid = fixtureGridPoints(project.size.width, project.size.height, table)
    if (mountingGrid.some(p => !hostGrid.has(`${p.x}:${p.y}`)))
      throw new ToolProjectError('mounting-grid-mismatch', 'Полная монтажная сетка тисков должна помещаться на боковой стороне стола; увеличьте длину или глубину стола либо уменьшите модуль')
  }
  return { ...row, project }
})

/** Tool dimensions and quantities are snapshots; stock belongs only to the table. */
export const readToolSelections = (value: unknown, table?: ToolTableSettings): ToolSelection[] => {
  if (!Array.isArray(value) || value.length > 32) throw new ToolProjectError('invalid-field', 'В одно задание на резку стола можно выбрать не более 32 настроенных изделий')
  const ids = new Set<string>()
  return value.map(item => {
    const row = object(item)
    if (!row || !exactKeys(row, ['id', 'project']) || typeof row.id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(row.id) || ids.has(row.id))
      throw new ToolProjectError('invalid-field', 'Для каждого выбранного изделия нужны уникальный безопасный идентификатор и проект')
    ids.add(row.id)
    const project = table ? readToolProjectAtTable(JSON.stringify(row.project), table) : parseToolProject(JSON.stringify(row.project))
    return { id: row.id, project }
  })
}

export const parseToolSelections = readToolSelections

export const readToolProjectAtTable = (text: string, table: ToolTableSettings): ToolProject => {
  const project = projectAtTable(parseToolProject(text), table)
  projectModelParts(project, table)
  return project
}

export const projectJson = (project: ToolProject) => JSON.stringify(project)
export const projectKey = (project: ToolProject, table: ToolRuntimeSettings) => {
  const tooling = runtimeTooling(project, table), resolved = projectWithTooling(project, tooling)
  return JSON.stringify([resolved.version, resolved.tool, Object.entries(resolved.size).sort(([a], [b]) => a.localeCompare(b)), table.thickness, tooling, resolved.sheet.length, resolved.sheet.width, resolved.sheet.edgeGap, resolved.sheet.partGap, resolved.copies])
}
export const projectModelParts = (project: ToolProject, table: ToolRuntimeSettings): FabricationPart[] => {
  const tooling = runtimeTooling(project, table), resolved = projectWithTooling(project, tooling)
  switch (resolved.tool) {
    case 'extension': return extensionParts(resolved.size, table.thickness, tooling)
    case 'compactExtension': return compactExtensionParts(resolved.size, table.thickness, tooling.grid)
    case 'viseModule': return viseModuleParts(resolved.size, table.thickness)
    case 'square': return squareParts(resolved.size, table.thickness)
    case 'cornerBracket': return cornerBracketParts(resolved.size, table.thickness)
  }
}
export const projectParts = (project: ToolProject, table: ToolRuntimeSettings): FabricationPart[] => projectModelParts(project, table).map(part => ({ ...part, count: part.count * project.copies }))
export const projectEnvelope = (project: ToolProject, table: Pick<Config, 'thickness'>) => ({ length: project.size.length, width: project.size.width, height: project.tool === 'square' ? table.thickness : project.size.height })
export const projectAssembly = (project: ToolProject, table: ToolRuntimeSettings): ToolPlacement[] => {
  const tooling = runtimeTooling(project, table)
  switch (project.tool) {
    case 'extension': return extensionAssembly(project.size, table.thickness, tooling)
    case 'compactExtension': return compactExtensionAssembly(project.size, table.thickness)
    case 'viseModule': return viseModuleAssembly(project.size, table.thickness)
    case 'square': return [{ part: 'square', instance: 0, origin: [0, 0, table.thickness / 2], axes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] }]
    case 'cornerBracket': return cornerBracketAssembly(table.thickness)
  }
}
export const projectNestingOptions = (project: ToolProject) => ({ ...automaticNestingOptions(project.sheet), attempts: 60 })

/** Rejects a result whose parts, instances, sheets, stock or geometry no longer match this project. */
export function validProjectLayout(project: ToolProject, table: ToolRuntimeSettings, result: NestingResult | undefined, key: string | undefined): boolean {
  return Boolean(result && key === projectKey(project, table) && validNestingInventory(projectParts(project, table), result, projectNestingOptions(project)))
}
