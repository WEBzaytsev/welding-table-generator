export type SheetViewPosition = { index: number; x: number; y: number }
export type SheetViewLabel = { fontSize: number; offset: number; band: number }
export type SheetViewLayout = { bounds: { width: number; height: number }; gap: number; columns: number; positions: SheetViewPosition[]; label: SheetViewLabel }

type SheetSize = { width: number; height: number }
type SearchPhaseProgress = { completed: number; required: number }

export const nestingProgressPercent = (done: boolean, phases?: Record<string, SearchPhaseProgress>) => {
  if (done) return 100
  if (!phases) return 0
  const required = Object.values(phases).reduce((sum, phase) => sum + phase.required, 0)
  if (required <= 0) return 0
  const completed = Object.values(phases).reduce((sum, phase) => sum + Math.min(phase.completed, phase.required), 0)
  return Math.min(99, Math.max(0, Math.round(completed / required * 100)))
}

export const sheetViewLabel = (sheet: SheetSize): SheetViewLabel => {
  const fontSize = Math.max(14, Math.min(sheet.width, sheet.height) * 0.035)
  const offset = Math.max(10, fontSize * 0.5)
  return { fontSize, offset, band: offset + fontSize * 1.2 }
}

export const layoutSheetViews = (count: number, sheet: SheetSize): SheetViewLayout => {
  const safeCount = Math.max(0, Math.floor(count))
  const label = sheetViewLabel(sheet)
  const gap = Math.max(20, Math.min(sheet.width, sheet.height) * 0.08, label.band + label.offset)
  if (!safeCount) return { bounds: { ...sheet }, gap, columns: 1, positions: [], label }

  const targetAspect = 1.5
  const columns = Math.max(1, Math.min(safeCount, Math.round(Math.sqrt(targetAspect * safeCount * sheet.height / sheet.width))))
  const rows = Math.ceil(safeCount / columns)
  const positions = Array.from({ length: safeCount }, (_, index) => ({
    index,
    x: index % columns * (sheet.width + gap),
    y: Math.floor(index / columns) * (sheet.height + gap),
  }))
  return {
    bounds: {
      width: columns * sheet.width + (columns - 1) * gap,
      height: rows * sheet.height + (rows - 1) * gap + label.band,
    },
    gap,
    columns,
    positions,
    label,
  }
}

const counted = (count: number, one: string, few: string, many: string) => {
  const absolute = Math.abs(count) % 100
  const last = absolute % 10
  const noun = absolute >= 11 && absolute <= 19 ? many : last === 1 ? one : last >= 2 && last <= 4 ? few : many
  return `${count} ${noun}`
}

export const sheetCountLabel = (count: number) => counted(count, 'лист', 'листа', 'листов')
export const partCountLabel = (count: number) => counted(count, 'деталь', 'детали', 'деталей')

export const nestingFitSummary = (sheetCount: number, partCount: number, sheetSize: string) => sheetCount > 1
  ? `На один лист ${sheetSize} не помещается. Нужно ${sheetCountLabel(sheetCount)}. Всего ${partCountLabel(partCount)}.`
  : `Все ${partCountLabel(partCount)} помещаются на один лист ${sheetSize}.`
