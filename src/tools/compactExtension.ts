import { EndType, inflatePathsD, JoinType } from 'clipper2-ts'
import { FabricationError, fixtureGridPoints, signedContourArea, type Contour, type FabricationPart, type Hole, type Point } from '../geometry'
import { jointOutline, polygonContour, roundedConvexPolygon, type EdgeJoint } from '../fabricationProfiles'
import { validateToolPart } from './fabrication'

export type CompactExtensionConfig = {
  length: number; width: number; height: number
  holeDiameter: number; holePitch: number; holeInset: number
}
export const compactExtensionDefaults: CompactExtensionConfig = {
  length: 500, width: 100, height: 100,
  holeDiameter: 16, holePitch: 50, holeInset: 25,
}
export const compactExtensionLimits: Record<keyof CompactExtensionConfig, { min: number; max: number; step: number }> = {
  length: { min: 350, max: 800, step: 50 }, width: { min: 80, max: 200, step: 10 },
  height: { min: 80, max: 200, step: 10 },
  holeDiameter: { min: 10, max: 28, step: 1 }, holePitch: { min: 40, max: 100, step: 5 }, holeInset: { min: 20, max: 50, step: 1 },
}
export type CompactExtensionPartName = 'compactTop' | 'compactSpine' | 'compactMount'
type Part = FabricationPart<CompactExtensionPartName>
type Vector3 = [number, number, number]
type Placement = { part: CompactExtensionPartName; instance: number; origin: Vector3; axes: [Vector3, Vector3, Vector3] }
const holeWeb = 8
const generatedTaperRun = 120
const generatedWindowRadius = 3
const generatedTabWidth = 20
const generatedClearance = (thickness: number) => thickness >= 9 ? 0 : 0.2
const point = (x: number, y: number): Point => ({ x, y })
const rectangle = (x: number, y: number, width: number, height: number) => polygonContour([
  point(x, y), point(x + width, y), point(x + width, y + height), point(x, y + height),
])
const joints = (centres: number[], width: number, depth: number): EdgeJoint[] => centres.map(centre => ({ centre, width, depth }))

type CompactExtensionDimensions = {
  spineY: number; spineStart: number; bodyTop: number; taperStart: number; tipBottom: number
  topJoints: number[]; endJoints: number[]; mountTopJoints: number[]
  tipHeight: number; taperRun: number; windowInset: number; windowRadius: number
  tabWidth: number; clearance: number; holeOrigin: number
}

const profileDimensions = (config: CompactExtensionConfig, thickness: number, windowInset: number): CompactExtensionDimensions => {
  const tipHeight = Math.max(50, config.height / 2)
  const clearance = generatedClearance(thickness)
  return {
    spineY: config.width / 2,
    spineStart: thickness + clearance / 2,
    bodyTop: config.height - thickness,
    taperStart: config.length - generatedTaperRun,
    tipBottom: config.height - tipHeight,
    topJoints: [config.length / 3, config.length * 2 / 3],
    endJoints: [(config.height - thickness) / 3, (config.height - thickness) * 2 / 3],
    mountTopJoints: [config.width / 4, config.width * 3 / 4],
    tipHeight, taperRun: generatedTaperRun, windowInset, windowRadius: generatedWindowRadius,
    tabWidth: generatedTabWidth, clearance, holeOrigin: config.holeInset,
  }
}

const windowContours = (config: CompactExtensionConfig, dimensions: CompactExtensionDimensions): Contour[] => {
  const { length } = config
  const { spineStart, bodyTop, taperStart, tipBottom, windowInset, windowRadius } = dimensions
  const station = (fraction: number) => spineStart + (taperStart - spineStart) * fraction
  const bottomNear = point(station(.1), 0), topNear = point(station(.3), bodyTop)
  const bottomMiddle = point(station(.5), 0), topFar = point(station(.7), bodyTop), bottomFar = point(station(.9), 0)
  const cells: Point[][] = [
    [point(spineStart, 0), bottomNear, topNear, point(spineStart, bodyTop)],
    [bottomNear, bottomMiddle, topNear],
    [topNear, bottomMiddle, topFar],
    [bottomMiddle, bottomFar, topFar],
    [bottomFar, point(taperStart, 0), point(length, tipBottom), point(length, bodyTop), topFar],
  ]
  return cells.map((cell, index) => {
    const paths = inflatePathsD([cell], -windowInset, JoinType.Miter, EndType.Polygon, 8, 6)
    if (paths.length !== 1 || paths[0].length < 3)
      throw new FabricationError('cut-clearance', 'При этих размерах окно центрального ребра вырождается', { window: index })
    const vertices = signedContourArea(polygonContour(paths[0])) > 0 ? paths[0] : paths[0].slice().reverse()
    return roundedConvexPolygon(vertices, windowRadius)
  })
}

const generatedGeometry = (config: CompactExtensionConfig, thickness: number) => {
  for (let windowInset = 16; windowInset >= 6; windowInset--) {
    const dimensions = profileDimensions(config, thickness, windowInset)
    try { return { dimensions, windows: windowContours(config, dimensions) } }
    catch (error) { if (!(error instanceof FabricationError) || error.code !== 'cut-clearance') throw error }
  }
  throw new FabricationError('cut-clearance', 'При этих размерах окна центрального ребра не помещаются')
}

export const compactExtensionDimensions = (config: CompactExtensionConfig, thickness: number) => generatedGeometry(config, thickness).dimensions

const assertConfig = (config: CompactExtensionConfig, thickness: number) => {
  for (const key of Object.keys(compactExtensionLimits) as Array<keyof CompactExtensionConfig>) {
    const value = config[key], { min, max } = compactExtensionLimits[key]
    if (!Number.isFinite(value) || value < min || value > max)
      throw new FabricationError('invalid-dimensions', `Параметр компактного расширения ${key} должен быть от ${min} до ${max} мм`, { field: key, min, max })
  }
  if (!Number.isFinite(thickness) || thickness < 4 || thickness > 9) throw new FabricationError('invalid-dimensions', 'Компактное расширение не подходит для текущих параметров стола. Измените параметры стола или удалите расширение из раскроя.', { field: 'thickness' })
}

/** Three cut plates observed across the references; exact window and joint dimensions are proposed. */
export const compactExtensionParts = (config: CompactExtensionConfig, thickness: number, gridPattern: 'square' | 'staggered' = 'square'): Part[] => {
  assertConfig(config, thickness)
  const { length, width, height, holeDiameter, holePitch, holeInset } = config
  const { dimensions, windows } = generatedGeometry(config, thickness)
  const { spineY, spineStart, bodyTop, taperStart, tipBottom, topJoints, endJoints, mountTopJoints, tabWidth, clearance } = dimensions
  const top = jointOutline([point(0, 0), point(length, 0), point(length, width), point(0, width)], [
    [], [], [], joints(mountTopJoints.map(y => width - y), tabWidth + clearance, -spineStart),
  ])
  const spine = jointOutline([point(spineStart, 0), point(taperStart, 0), point(length, tipBottom), point(length, bodyTop), point(spineStart, bodyTop)], [
    [], [], [], joints(topJoints.map(x => length - x), tabWidth, thickness), joints(endJoints.map(z => bodyTop - z), tabWidth, spineStart),
  ])
  const mount = jointOutline([point(0, 0), point(width, 0), point(width, bodyTop), point(0, bodyTop)], [
    [], [], joints(mountTopJoints.map(y => width - y), tabWidth, thickness), [],
  ])

  const grid = (span: number, depth: number): Hole[] => fixtureGridPoints(span, depth, { pitch: holePitch, margin: holeInset, grid: gridPattern })
    .map(({ x, y }) => ({ id: `grid:${x}:${y}`, x, y, d: holeDiameter, kind: 'grid' }))
  const topHoles = grid(length, width)
  const mountHoles = grid(width, height).map(hole => ({ ...hole, y: height - hole.y }))
  if (!topHoles.length || !mountHoles.length)
    throw new FabricationError('missing-grid-row', 'На рабочей и монтажной пластинах должна помещаться сетка с фиксированным началом')
  // Keep the full hole inventory: incompatible stock/grid combinations fail rather than losing holes.
  if (topHoles.some(hole => Math.abs(hole.y - spineY) < (holeDiameter + thickness) / 2 + holeWeb)
    || mountHoles.some(hole => Math.abs(hole.x - spineY) < (holeDiameter + thickness) / 2 + holeWeb))
    throw new FabricationError('hole-clearance', 'Сетка отверстий пересекает центральное ребро. Измените ширину, шаг или начало сетки.')
  const part = (name: CompactExtensionPartName, label: string, width: number, height: number, contours: Contour[], holes: Hole[]): Part => ({
    name, label, width, height, thickness, count: 1, contours, holes, slots: [],
  })
  const parts = [
    part('compactTop', 'Рабочая поверхность компактного расширения', length, width, [top, ...topJoints.map(x => rectangle(x - (tabWidth + clearance) / 2, spineY - (thickness + clearance) / 2, tabWidth + clearance, thickness + clearance))], topHoles),
    part('compactSpine', 'Центральное ребро с окнами', length, height, [spine, ...windows], []),
    part('compactMount', 'Монтажный торец компактного расширения', width, height, [mount, ...endJoints.map(z => rectangle(spineY - (thickness + clearance) / 2, z - (tabWidth + clearance) / 2, thickness + clearance, tabWidth + clearance))], mountHoles),
  ]
  for (const part of parts) validateToolPart(part, { holeWeb, cutWeb: 3 })
  return parts
}

/** X away from the host table, central spine at Y=width/2, working face Z=height. */
export const compactExtensionAssembly = (config: CompactExtensionConfig, thickness: number): Placement[] => {
  assertConfig(config, thickness)
  return [
    { part: 'compactTop', instance: 0, origin: [0, 0, config.height - thickness / 2], axes: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] },
    { part: 'compactSpine', instance: 0, origin: [0, config.width / 2, 0], axes: [[1, 0, 0], [0, 0, 1], [0, -1, 0]] },
    { part: 'compactMount', instance: 0, origin: [thickness / 2, 0, 0], axes: [[0, 1, 0], [0, 0, 1], [1, 0, 0]] },
  ]
}
