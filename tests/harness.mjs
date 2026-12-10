import { createServer } from 'vite'

export const createHarness = async paths => {
  const server = await createServer({ appType: 'custom', logLevel: 'silent', server: { middlewareMode: true } })
  const modules = await Promise.all(paths.map(path => server.ssrLoadModule(path)))
  return { modules, close: () => server.close() }
}

export const finiteGeometry = part => {
  const values = [part.width, part.height, part.thickness, part.count]
  for (const hole of part.holes) values.push(hole.x, hole.y, hole.d)
  for (const contour of part.contours) for (const segment of contour) {
    if (segment.type === 'line') values.push(segment.from.x, segment.from.y, segment.to.x, segment.to.y)
    else values.push(segment.center.x, segment.center.y, segment.radius, segment.start, segment.end)
  }
  return values.every(Number.isFinite)
}

const arcPoint = (segment, angle) => ({
  x: segment.center.x + segment.radius * Math.cos(angle * Math.PI / 180),
  y: segment.center.y + segment.radius * Math.sin(angle * Math.PI / 180),
})
const segmentStart = segment => segment.type === 'line' ? segment.from : arcPoint(segment, segment.start)
const segmentEnd = segment => segment.type === 'line' ? segment.to : arcPoint(segment, segment.end)

export const closedContours = (part, epsilon = 1e-6) => part.contours.every(contour => contour.length >= 3 && contour.every((segment, index) => {
  const end = segmentEnd(segment)
  const start = segmentStart(contour[(index + 1) % contour.length])
  return Math.hypot(end.x - start.x, end.y - start.y) <= epsilon
}))

export const rectanglePart = (name, width, height, count = 1) => ({
  name, label: name, width, height, thickness: 8, count, holes: [], slots: [],
  contours: [[
    { type: 'line', from: { x: -width / 2, y: -height / 2 }, to: { x: width / 2, y: -height / 2 } },
    { type: 'line', from: { x: width / 2, y: -height / 2 }, to: { x: width / 2, y: height / 2 } },
    { type: 'line', from: { x: width / 2, y: height / 2 }, to: { x: -width / 2, y: height / 2 } },
    { type: 'line', from: { x: -width / 2, y: height / 2 }, to: { x: -width / 2, y: -height / 2 } },
  ]],
})
