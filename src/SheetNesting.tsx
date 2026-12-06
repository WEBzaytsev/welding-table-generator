import { useEffect, useMemo, useState } from 'react'
import { svgContourPath } from './geometry'
import { display, projectConfig, readDisplay, type Config } from './model'
import { NumberField, useWideWorkspace, WorkspaceDialog } from './GeneratorWorkspace'
import { Icon } from './Icon'
import { DrawingViewport } from './DrawingViewport'
import { drawingFeatures } from './drawingInteraction'
import { deleteServerNesting, downloadNesting, pauseServerNesting, readNestingJob, resumeServerNesting, startNestingJob } from './serverApi'
import type { NestingJobStatusDto } from './apiContracts'
import { toolLabels } from './tools/project'
import { layoutSheetViews, nestingFitSummary, partCountLabel, sheetCountLabel } from './sheetView'

type SheetSettings = { length: number; width: number; edgeGap: number; partGap: number; copies: number }
type Props = { config: Config; onChange: (patch: Partial<Config>) => void; onNotice: (message: string) => void }

export function TableSheetNesting({ config, onChange, onNotice }: Props) {
  const [job, setJob] = useState<NestingJobStatusDto | null>(null)
  const [startError, setStartError] = useState<{ code: string; message: string } | null>(null)
  const [retry, setRetry] = useState(0)
  const [inspectorOpen, setInspectorOpen] = useState(false)
  const wide = useWideWorkspace()
  const settings: SheetSettings = { length: config.sheetLength, width: config.sheetWidth, edgeGap: config.sheetEdgeGap, partGap: config.sheetPartGap, copies: config.nestingCopies }
  const key = JSON.stringify(projectConfig(config))

  useEffect(() => setInspectorOpen(false), [wide])
  useEffect(() => {
    let active = true
    let id = ''
    let poll = 0
    const controller = new AbortController()
    setJob(null); setStartError(null)
    const schedule = () => {
      if (!active || !id) return
      poll = window.setTimeout(() => {
        void readNestingJob(id, controller.signal).then(next => {
          if (!active) return
          setJob(next)
          if (next.status === 'running' || next.status === 'pausing') schedule()
        }).catch(error => {
          if (!active || controller.signal.aborted) return
          setStartError({ code: error && typeof error === 'object' && 'code' in error ? String(error.code) : 'server-job', message: error instanceof Error ? error.message : 'Не удалось подготовить раскладку. Попробуйте ещё раз.' })
        })
      }, 400)
    }
    const timer = window.setTimeout(() => {
      void startNestingJob(projectConfig(config), controller.signal).then(created => {
        id = created.id
        if (!active) { void deleteServerNesting(id).catch(() => undefined); return }
        setJob(created)
        schedule()
      }).catch(error => {
        if (!active || controller.signal.aborted) return
        setStartError({ code: error && typeof error === 'object' && 'code' in error ? String(error.code) : 'server-job', message: error instanceof Error ? error.message : 'Не удалось подготовить раскладку. Попробуйте ещё раз.' })
      })
    }, 250)
    return () => {
      active = false
      controller.abort()
      clearTimeout(timer); clearTimeout(poll)
      if (id) void deleteServerNesting(id).catch(() => undefined)
    }
  }, [key, retry])

  const run = job?.run
  const result = run?.result
  const units = config.units === 'mm' ? 'мм' : 'дюйм'
  const sheetSizeText = `${display(config.sheetLength, config.units, 2)} × ${display(config.sheetWidth, config.units, 2)} ${units}`
  const viewLayout = useMemo(() => layoutSheetViews(result?.sheets.length ?? 0, { width: settings.length, height: settings.width }), [result?.sheets.length, settings.length, settings.width])
  const sheetViews = useMemo(() => (result?.sheets ?? []).flatMap((sheet, index) => {
    const position = viewLayout.positions[index]
    return position ? [{ sheet, position, metric: result?.metrics.sheets.find(item => item.index === sheet.index) }] : []
  }), [result, viewLayout])
  const features = useMemo(() => sheetViews.flatMap(({ sheet, position }) => sheet.placements.map(item => drawingFeatures([{
    part: item.part,
    position: { x: item.translation.x + position.x, y: item.translation.y + position.y },
    rotation: item.rotation,
  }]))), [sheetViews])
  const error = startError ?? job?.error
  const complete = !error && run?.phase === 'nesting' && result?.validation.valid && !result.unplaced.length && result.placements.length > 0
  const running = job?.status === 'running' || job?.status === 'pausing'
  const multipleSheets = (result?.sheets.length ?? 0) > 1
  const statusLabel = job?.status === 'running' ? 'Подбираем раскладку' : job?.status === 'pausing' ? 'Приостанавливаем' : job?.status === 'paused' ? 'Приостановлено' : job?.status === 'error' || error ? 'Не удалось подготовить' : job?.status === 'done' && complete ? multipleSheets ? `Нужно ${sheetCountLabel(result!.sheets.length)}` : 'Помещается на один лист' : job ? 'Не всё поместилось' : 'Подготавливаем'
  const resultSummary = error ? 'Повторите расчёт. Если ошибка сохраняется, измените параметры.' : result?.unplaced.length ? `Не поместилось деталей: ${result.unplaced.length}. Увеличьте лист или уменьшите количество.` : complete && result ? nestingFitSummary(result.sheets.length, result.placements.length, sheetSizeText) : 'Подбираем расположение деталей…'
  const change = (patch: Partial<Config>) => { setJob(null); onChange(patch) }
  const sheetDimension = (field: 'sheetLength' | 'sheetWidth', label: string) => <NumberField label={`${label} (${units})`} value={display(config[field], config.units, 2)} min={Number(display(100, config.units, 2))} max={Number(display(12000, config.units, 2))} step={config.units === 'mm' ? 50 : 1} onValue={value => change({ [field]: readDisplay(value, config.units) })} />
  const spacing = (field: 'sheetEdgeGap' | 'sheetPartGap', label: string) => <NumberField label={`${label} (${units})`} value={display(config[field], config.units, 2)} min={0} max={Number(display(1000, config.units, 2))} step={config.units === 'mm' ? 0.5 : 0.01} onValue={value => change({ [field]: Math.max(0, Math.min(1000, readDisplay(value, config.units))) })} />
  const pause = async () => { if (job) try { setJob(await pauseServerNesting(job.id)) } catch (error) { onNotice(error instanceof Error ? error.message : 'Не удалось приостановить. Попробуйте ещё раз.') } }
  const resume = async () => { if (job) try { setJob(await resumeServerNesting(job.id)) } catch (error) { onNotice(error instanceof Error ? error.message : 'Не удалось продолжить. Попробуйте ещё раз.') } }
  const restart = async () => {
    if (job) try { await deleteServerNesting(job.id, true) } catch (error) {
      if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 'job-not-found') { onNotice(error instanceof Error ? error.message : 'Не удалось начать новый расчёт. Попробуйте ещё раз.'); return }
    }
    setRetry(value => value + 1)
  }
  const removeTool = (id: string) => change({ nestingTools: config.nestingTools.filter(item => item.id !== id) })
  const quantity = (id: string, copies: number) => change({ nestingTools: config.nestingTools.map(item => item.id === id ? { ...item, project: { ...item.project, copies } } : item) })

  const inspector = <>
    <header>{wide && <h3 id="nesting-title">Раскладка на листах</h3>}<span className="nesting-status">{statusLabel}</span></header>
    <p className="nesting-summary" data-multiple={complete && multipleSheets || undefined} role="status">{resultSummary}</p>
    {error && <p role="alert" className="nesting-error" data-error-code={error.code}>{error.message}</p>}
    <section className="nesting-sheet-size"><h4>Лист раскроя</h4><div className="fields">{sheetDimension('sheetLength', 'Длина')}{sheetDimension('sheetWidth', 'Ширина')}</div></section>
    {config.nestingTools.length > 0 && <section className="nesting-tools"><h4>Инструменты в раскрое</h4><ul>{config.nestingTools.map(({ id, project }, index) => <li key={id}><div><strong>{toolLabels[project.tool]} № {index + 1}</strong><small>{display(project.size.length, config.units, 2)} × {display(project.size.width, config.units, 2)} {units}</small></div><NumberField label="Количество" value={project.copies} min={1} max={10} step={1} onValue={copies => quantity(id, copies)} /><button className="icon" aria-label={`Удалить ${toolLabels[project.tool]} № ${index + 1} из раскроя`} title="Удалить из раскроя" onClick={() => removeTool(id)}><Icon name="trash" size={16} /></button></li>)}</ul></section>}
    <div className="nesting-export-actions">
      <button className="nesting-export" disabled={!complete || !job || !result} onClick={() => job && result && void downloadNesting(job.id, result.sheets.length === 1 ? 0 : undefined).catch(error => onNotice(error instanceof Error ? error.message : 'Не удалось скачать DXF листов'))}><Icon name="download" size={16} />{result?.sheets.length === 1 ? 'Скачать DXF листа' : 'Все DXF · ZIP'}</button>
    </div>
    <div className="nesting-search"><div className="nesting-actions">{running ? <button disabled={job?.status === 'pausing'} onClick={() => void pause()}>Приостановить</button> : job?.status === 'paused' ? <button onClick={() => void resume()}>Продолжить</button> : null}<button onClick={() => void restart()}>Рассчитать заново</button></div></div>
    <details><summary>Зазоры и партия</summary><div className="fields">{spacing('sheetEdgeGap', 'Зазор от края листа')}{spacing('sheetPartGap', 'Зазор между деталями')}</div><NumberField label="Столов в партии" min={1} max={10} step={1} value={config.nestingCopies} onValue={copies => change({ nestingCopies: Math.max(1, Math.min(10, Math.floor(copies))) })} /></details>
  </>

  return <div className="sheet-workspace"><div className="sheet-canvas">
    {sheetViews.length > 0 ? <DrawingViewport bounds={viewLayout.bounds} parts={features} geometryKey={JSON.stringify(features)} units={config.units} label={`Раскладка резки на ${sheetCountLabel(sheetViews.length)}`} sizeLabel={multipleSheets ? `${sheetCountLabel(sheetViews.length)} · ${sheetSizeText} каждый` : sheetSizeText}><g>{sheetViews.map(({ sheet, position, metric }, viewIndex) => {
      const labelSize = Math.max(14, Math.min(settings.length, settings.width) * 0.035)
      const labelInset = Math.max(12, settings.edgeGap + labelSize * 1.2)
      return <g key={sheet.index} data-sheet={viewIndex + 1} transform={`translate(${position.x} ${position.y})`}><rect className="stock-outline" x={0} y={0} width={settings.length} height={settings.width} /><rect className="stock-margin" x={settings.edgeGap} y={settings.edgeGap} width={Math.max(0, settings.length - 2 * settings.edgeGap)} height={Math.max(0, settings.width - 2 * settings.edgeGap)} />{metric && metric.remnant.width > 0 && metric.remnant.height > 0 && <rect className="stock-remnant" {...metric.remnant} />}<text className="stock-label" x={labelInset} y={-(settings.width - labelInset)} fontSize={labelSize} transform="scale(1 -1)">Лист {viewIndex + 1} · {partCountLabel(sheet.placements.length)}</text>{sheet.placements.map(item => <g key={`${sheet.index}:${item.part.name}:${item.instance}`} className="nested-part" transform={`translate(${item.translation.x} ${item.translation.y}) rotate(${item.rotation})`}><title>{item.part.label} · {item.instance + 1} · {item.rotation}°</title><path d={item.part.contours.map(svgContourPath).join(' ')} fillRule="evenodd" />{item.part.holes.map(hole => <circle key={hole.id} cx={hole.x} cy={hole.y} r={hole.d / 2} />)}{(job?.engravings[item.part.name] ?? []).map((line, index) => <line key={index} className="nested-engraving" x1={line.from.x} y1={line.from.y} x2={line.to.x} y2={line.to.y} />)}</g>)}</g>
    })}</g></DrawingViewport>
      : <div className="three-loading" role="status">{error ? 'Не удалось подготовить раскладку' : 'Подбираем раскладку…'}</div>}
  </div>{wide ? <section className="sheet-panel" aria-labelledby="nesting-title">{inspector}</section> : <><button className="sheet-mobile-summary" aria-haspopup="dialog" aria-controls="sheet-dialog" onClick={() => setInspectorOpen(true)}><span><strong>{complete && result ? `${partCountLabel(result.placements.length)} · ${sheetCountLabel(result.sheets.length)}` : 'Раскладка на листах'}</strong><small>{complete && multipleSheets ? 'На один лист не помещается' : statusLabel}</small></span><Icon name="chevron" /></button><WorkspaceDialog id="sheet-dialog" title="Раскладка на листах" className="sheet-dialog" open={inspectorOpen} onClose={() => setInspectorOpen(false)}><div className="sheet-inspector">{inspector}</div></WorkspaceDialog></>}</div>
}
