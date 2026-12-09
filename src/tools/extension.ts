import { FabricationError, fixtureGridPoints, pointInContour as inside, type Contour, type FabricationPart, type Hole, type Point } from '../geometry'
import { jointOutline, polygonContour as polygon, roundedConvexPolygon, type EdgeJoint } from '../fabricationProfiles'
import { nativePointContourDistance } from '../contourGeometry'
import type { Config } from '../model'
import { validateToolPart } from './fabrication'

export type ExtensionConfig = { length: number; width: number; height: number }
export const extensionDefaults: ExtensionConfig = { length: 500, width: 200, height: 200 }
export type ExtensionPartName = 'top' | 'longSide' | 'nearEnd' | 'farEnd' | 'crossRib'
type ExtensionPart = FabricationPart<ExtensionPartName>
type Vector3 = [number, number, number]
export type ExtensionPlacement = { part: ExtensionPartName; instance: number; origin: Vector3; axes: [Vector3, Vector3, Vector3] }

export type ExtensionToolingSystem = Pick<Config, 'holeDiameter' | 'pitch' | 'margin' | 'grid'>
export const extensionToolingDefaults: ExtensionToolingSystem = { holeDiameter: 16, pitch: 50, margin: 25, grid: 'square' }
const holeWeb = 8
export const extensionLimits: Record<keyof ExtensionConfig, { min: number; max: number; step: number }> = {
  length: { min: 400, max: 800, step: 50 }, width: { min: 200, max: 400, step: 50 },
  height: { min: 150, max: 300, step: 50 },
}
const jointClearance = 0.2
const tabWidth = 20
const ribDepth = 30
const ribEndTab = 18
const epsilon = 1e-6
const point = (x: number, y: number): Point => ({ x, y })
const line = (from: Point, to: Point): Contour[number] => ({ type: 'line', from, to })
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const arcPoint = (center: Point, radius: number, degrees: number): Point => {
  const angle = degrees * Math.PI / 180
  return point(center.x + radius * Math.cos(angle), center.y + radius * Math.sin(angle))
}
const rect = (x: number, y: number, width: number, height: number) => polygon([
  point(x, y), point(x + width, y), point(x + width, y + height), point(x, y + height),
])

const teeth = (centres: number[], width: number, depth: number): EdgeJoint[] => centres.map(centre => ({ centre, width, depth }))
const stations = (span: number, pitch: number) => Array.from({ length: Math.floor((span - pitch) / pitch) }, (_, index) => (index + 1) * pitch)

const verticalSlot = (x: number, y: number, length: number, diameter: number): Contour => {
  const radius = diameter / 2, travel = (length - diameter) / 2
  return [
    line(point(x + radius, y - travel), point(x + radius, y + travel)),
    { type: 'arc', center: point(x, y + travel), radius, start: 0, end: 180 },
    line(point(x - radius, y + travel), point(x - radius, y - travel)),
    { type: 'arc', center: point(x, y - travel), radius, start: 180, end: 360 },
  ]
}
const radialSlot = (center: Point, radius: number, diameter: number): Contour => {
  const half = diameter / 2, start = 200, end = 340
  return [
    { type: 'arc', center, radius: radius + half, start, end },
    { type: 'arc', center: arcPoint(center, radius, end), radius: half, start: end, end: end + 180 },
    { type: 'arc', center, radius: radius - half, start: end, end: start, clockwise: true },
    { type: 'arc', center: arcPoint(center, radius, start), radius: half, start: start + 180, end: start + 360 },
  ]
}

const grid = (part: ExtensionPart, tooling: ExtensionToolingSystem, initial: Hole[] = []): Hole[] => {
  const { holeDiameter: diameter, pitch, margin } = tooling
  const holes = [...initial], [outer, ...cuts] = part.contours
  for (const position of fixtureGridPoints(part.width, part.height, tooling)) {
    const candidate = point(position.x, part.name === 'top' ? position.y : part.height - position.y), radius = diameter / 2
    if (inside(candidate, outer) && nativePointContourDistance(candidate, outer) >= radius + holeWeb - epsilon
      && cuts.every(cut => !inside(candidate, cut) && nativePointContourDistance(candidate, cut) >= radius + holeWeb - epsilon)
      && holes.every(hole => distance(candidate, hole) >= radius + hole.d / 2 + holeWeb - epsilon))
      holes.push({ ...candidate, id: `grid:${diameter}:${pitch}:${margin}:${candidate.x}:${candidate.y}`, d: diameter, kind: 'grid' })
  }
  return holes
}

export const extensionDimensions = ({ length, width, height }: ExtensionConfig, thickness: number, tooling: ExtensionToolingSystem = extensionToolingDefaults) => ({
  tipHeight: Math.max(50, height / 4),
  sideTop: height - thickness,
  sideTabs: stations(length, tooling.pitch),
  endTabs: stations(width, tooling.pitch),
  rootJoints: [height * .2, height * .5, height * .8],
  // Keep ties between hole columns so clamps can pass through the working surface.
  ribStations: [Math.round(length / (3 * tooling.pitch)) * tooling.pitch, length - Math.round(length / (3 * tooling.pitch)) * tooling.pitch],
  ribDepth, ribEndTab, tabWidth, clearance: jointClearance,
})
const assertConfig = (config: ExtensionConfig, thickness: number, tooling: ExtensionToolingSystem) => {
  for (const name of Object.keys(extensionLimits) as (keyof ExtensionConfig)[]) {
    const value = config[name], { min, max } = extensionLimits[name]
    if (!Number.isFinite(value) || value < min || value > max) throw new FabricationError('invalid-dimensions', `Параметр расширения ${name} должен быть конечным числом от ${min} до ${max} мм.`, { field: name, min, max })
  }
  const { holeDiameter, pitch, margin } = tooling
  if (![holeDiameter, pitch, margin].every(Number.isFinite) || holeDiameter <= 0 || pitch <= holeDiameter || margin < holeDiameter / 2)
    throw new FabricationError('invalid-dimensions', 'Система оснастки должна задавать положительные диаметр, шаг и начало сетки.', { field: 'tooling' })
  if (!Number.isFinite(thickness) || thickness < 4 || thickness > margin - holeDiameter / 2 - holeWeb) throw new FabricationError('invalid-dimensions', 'Расширение не подходит для текущих параметров стола. Измените параметры стола или удалите расширение из раскроя.', { field: 'thickness' })
  const { sideTabs, endTabs, ribStations } = extensionDimensions(config, thickness, tooling)
  if (sideTabs.length === 0 || endTabs.length === 0 || ribStations[0] >= ribStations[1])
    throw new FabricationError('invalid-dimensions', 'Шаг системы оснастки не оставляет места для установочных соединений расширения.', { field: 'pitch' })
}

/** Reference topology; unmeasured joint, window and mounting dimensions are proposed, not vendor drawings. */
export const extensionParts = (config: ExtensionConfig, thickness: number, tooling: ExtensionToolingSystem = extensionToolingDefaults): ExtensionPart[] => {
  assertConfig(config, thickness, tooling)
  const { length, width, height } = config
  const { holeDiameter: diameter, pitch, margin } = tooling
  const { tipHeight, sideTop, sideTabs, endTabs, rootJoints, ribStations } = extensionDimensions(config, thickness, tooling)
  const clearance = jointClearance, notchDepth = thickness + clearance / 2
  const slope = (height - tipHeight) / length
  const windowTop = sideTop - 45, rootRail = 55, lowerRail = 30 * Math.hypot(1, slope)
  const windowTip = Math.min(length - 55, (windowTop - lowerRail) / slope)
  const window = roundedConvexPolygon([point(rootRail, slope * rootRail + lowerRail), point(windowTip, windowTop), point(rootRail, windowTop)], 6)
  const tipJoint = tipHeight * .45
  const ribSlot = (x: number) => rect(x - (thickness + clearance) / 2, sideTop - ribDepth / 2 - (ribEndTab + clearance) / 2, thickness + clearance, ribEndTab + clearance)
  const top = jointOutline([point(0, 0), point(length, 0), point(length, width), point(0, width)], [
    teeth(sideTabs, tabWidth + clearance, -notchDepth), teeth(endTabs, tabWidth + clearance, -notchDepth),
    teeth(sideTabs.map(x => length - x), tabWidth + clearance, -notchDepth), teeth(endTabs.map(y => width - y), tabWidth + clearance, -notchDepth),
  ])
  const side = jointOutline([point(0, 0), point(length, height - tipHeight), point(length, sideTop), point(0, sideTop)], [
    [], teeth([tipJoint], tabWidth + clearance, -notchDepth), teeth(sideTabs.map(x => length - x), tabWidth, thickness),
    teeth(rootJoints.map(z => sideTop - z), tabWidth + clearance, -notchDepth),
  ])
  const endOutline = (depth: number, joints: number[]) => {
    const left = thickness + clearance / 2, right = width - left, top = depth - thickness
    return jointOutline([point(left, 0), point(right, 0), point(right, top), point(left, top)], [
      [], teeth(joints, tabWidth, left), teeth(endTabs.map(y => right - y), tabWidth, thickness), teeth(joints.map(z => top - z), tabWidth, left),
    ])
  }
  const inset = thickness + 20
  const pivot = { id: 'mount-pivot', x: width / 2, y: height / 2, d: diameter, kind: 'mount' as const }
  const mountingCuts = [
    ...[inset, width - inset].flatMap(x => [height * .25, height * .75].map(y => verticalSlot(x, y, height * .2, diameter))),
    radialSlot(pivot, pitch, diameter),
  ]
  const ribLeft = thickness + clearance / 2, ribRight = width - ribLeft
  const rib = jointOutline([point(ribLeft, 0), point(ribRight, 0), point(ribRight, ribDepth), point(ribLeft, ribDepth)], [
    [], teeth([ribDepth / 2], ribEndTab, ribLeft), teeth([ribRight - width / 2], tabWidth, thickness), teeth([ribDepth / 2], ribEndTab, ribLeft),
  ])
  const part = (name: ExtensionPartName, label: string, width: number, height: number, count: number, contours: Contour[]): ExtensionPart => ({ name, label, width, height, count, thickness, contours, holes: [], slots: [] })
  const parts = [
    part('top', 'Рабочая поверхность', length, width, 1, [top, ...ribStations.map(x => rect(x - (thickness + clearance) / 2, width / 2 - (tabWidth + clearance) / 2, thickness + clearance, tabWidth + clearance))]),
    part('longSide', 'Наклонная боковина', length, height, 2, [side, window, ...ribStations.map(ribSlot)]),
    part('nearEnd', 'Монтажный торец', width, height, 1, [endOutline(height, rootJoints), ...mountingCuts]),
    part('farEnd', 'Свободный торец', width, tipHeight, 1, [endOutline(tipHeight, [tipJoint])]),
    part('crossRib', 'Поперечная перемычка', width, ribDepth + thickness, 2, [rib]),
  ]
  for (const part of parts) {
    if (part.name !== 'crossRib') part.holes = grid(part, tooling, part.name === 'nearEnd' ? [pivot] : [])
    if (part.name !== 'crossRib' && part.name !== 'top' && !part.holes.some(hole => hole.kind === 'grid' && Math.abs(hole.y - (part.height - margin)) < epsilon))
      throw new FabricationError('missing-grid-row', 'Крайний ряд отверстий не помещается. Измените размеры расширения.', { part: part.name })
    validateToolPart(part, { holeWeb, cutWeb: 3 })
  }
  return parts
}

/** X points away from the host table; the working top is horizontal and Z is up. */
export const extensionAssembly = (config: ExtensionConfig, thickness: number, tooling: ExtensionToolingSystem = extensionToolingDefaults): ExtensionPlacement[] => {
  assertConfig(config, thickness, tooling)
  const { length, width, height } = config
  const { tipHeight, ribStations } = extensionDimensions(config, thickness, tooling)
  const top: ExtensionPlacement['axes'] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]
  const side: ExtensionPlacement['axes'] = [[1, 0, 0], [0, 0, 1], [0, -1, 0]]
  const end: ExtensionPlacement['axes'] = [[0, 1, 0], [0, 0, 1], [1, 0, 0]]
  return [
    { part: 'top', instance: 0, origin: [0, 0, height - thickness / 2], axes: top },
    { part: 'longSide', instance: 0, origin: [0, thickness / 2, 0], axes: side },
    { part: 'longSide', instance: 1, origin: [0, width - thickness / 2, 0], axes: side },
    { part: 'nearEnd', instance: 0, origin: [thickness / 2, 0, 0], axes: end },
    { part: 'farEnd', instance: 0, origin: [length - thickness / 2, 0, height - tipHeight], axes: end },
    ...ribStations.map((x, instance): ExtensionPlacement => ({ part: 'crossRib', instance, origin: [x, 0, height - thickness - ribDepth], axes: end })),
  ]
}
