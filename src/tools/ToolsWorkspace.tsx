import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { GeneratorShell, NumberField, ParameterGroup, ProductionEstimate, ProjectActions, VisualizationSettings, type ViewMode, type VisualSettings } from '../GeneratorWorkspace'
import { PartsLayout } from '../PartsLayout'
import { display, mmPerInch, projectConfig, readDisplay, type Config } from '../model'
import { ToolingSystemFields } from '../ToolingSystemFields'

import { Icon } from '../Icon'

import { extensionLimits, type ExtensionConfig } from './extension'
import { squareLimits, type SquareConfig } from './square'
import { compactExtensionLimits, type CompactExtensionConfig } from './compactExtension'
import { viseModuleLimits, type ViseModuleConfig } from './viseModule'
import { cornerBracketLimits, type CornerBracketConfig } from './cornerBracket'
import { defaultToolProject, toolDefaults, toolIds, isToolId, parseToolProject, projectJson, projectKey, projectAtTable, resetToolProject, toolLabels, type ToolId, type ToolProject } from './project'
import { previewTool } from '../serverApi'
import { downloadFile, shareProjectLink } from '../projectIO'
import { tableProjectQuery } from '../tableProject'
import type { ToolPreviewDto } from '../apiContracts'

const ToolAssembly3d = lazy(() => import('./ToolAssembly3d').then(module => ({ default: module.ToolAssembly3d })))
export type ToolsWorkspaceProps = {
  dark: boolean; onTheme: () => void; onBack: () => void
  view: ViewMode; onView: (view: ViewMode) => void
  notice: string; onDismissNotice: () => void
  units: Config['units']; onUnits: (units: Config['units']) => void
  visual: VisualSettings; onVisual: (changes: Partial<VisualSettings>) => void
  tableConfig: Config; onTableConfig: (config: Config) => void; onAddToTable: (project: ToolProject) => void
}
const storageKey = 'weldingToolsProject'

type ToolDimension = keyof ExtensionConfig | keyof SquareConfig | keyof CornerBracketConfig | keyof CompactExtensionConfig | Exclude<keyof ViseModuleConfig, 'grid'>
const sizeLabels: Record<ToolDimension, string> = {
  length: 'Длина', width: 'Ширина', height: 'Высота монтажного торца',
  armWidth: 'Ширина плеча', holeDiameter: 'Диаметр отверстия Ø', endOffset: 'Отступ отверстия от свободных концов',
  holePitch: 'Шаг отверстий', slotLength: 'Длина паза для струбцины', cornerCut: 'Внутренний угловой вырез',
  tipWidth: 'Ширина свободного конца', tabWidth: 'Ширина установочного шипа', clearance: 'Общий зазор в соединении',
  holeInset: 'Начало сетки от краёв', tipHeight: 'Глубина свободного конца',
  slotWidth: 'Ширина радиального паза', slotInnerRadius: 'Радиус внутреннего конца паза от центра',
}

const sizeLimits = { extension: extensionLimits, compactExtension: compactExtensionLimits, square: squareLimits, cornerBracket: cornerBracketLimits, viseModule: viseModuleLimits }
const extraDimensions: Partial<Record<ToolId, ToolDimension[]>> = {
  viseModule: ['slotWidth', 'slotInnerRadius', 'tipHeight', 'tabWidth', 'clearance'],
  square: ['endOffset'],
  cornerBracket: ['slotLength', 'cornerCut', 'tipWidth', 'tabWidth', 'clearance'],
}
export const replaceStoredToolProject = (storage: Pick<Storage, 'setItem'>, key: string, project: ToolProject) => storage.setItem(key, projectJson(project))
export const releaseToolStorageBlock = (blockedKey: string | null, rootKey: string) => blockedKey === rootKey ? rootKey : null
export const toolAutosaveKeys = (rootKey: string, tool: ToolId, suppressedKey: string | null) => {
  const toolKey = `${rootKey}.${tool}`
  return toolKey === suppressedKey ? [rootKey] : [rootKey, toolKey]
}
export const loadToolWorkspaceProject = (shared: string | null, saved: string | null, tableConfig: Config) => {
  const text = shared ?? saved
  if (!text) return { project: projectAtTable(defaultToolProject, tableConfig), notice: '', rejectedStorage: false, rejectedTool: undefined as ToolId | undefined }
  try {
    return { project: projectAtTable(parseToolProject(text), tableConfig), notice: '', rejectedStorage: false, rejectedTool: undefined as ToolId | undefined }
  } catch {
    let rejectedTool: ToolId | undefined
    try { const raw: unknown = JSON.parse(text); if (raw && typeof raw === 'object' && 'tool' in raw && isToolId(raw.tool)) rejectedTool = raw.tool }
    catch { /* The strict parser supplies the user-facing failure. */ }
    return {
      project: projectAtTable(defaultToolProject, tableConfig),
      notice: shared === null ? 'Сохранённый проект инструмента недействителен и не был перезаписан.' : 'Параметры инструмента в ссылке недействительны.',
      rejectedStorage: shared === null,
      rejectedTool,
    }
  }
}
export function ToolsWorkspace({ dark, onTheme, onBack, view, onView, notice, onDismissNotice, units, onUnits, visual, onVisual, tableConfig, onTableConfig, onAddToTable }: ToolsWorkspaceProps) {
  const [initial] = useState(() => {
    const shared = new URLSearchParams(location.search).get('toolProject')
    return loadToolWorkspaceProject(shared, shared === null ? localStorage.getItem(storageKey) : null, tableConfig)
  })
  const [storedProject, setProject] = useState<ToolProject>(initial.project)
  const project = useMemo(() => projectAtTable(storedProject, tableConfig), [storedProject, tableConfig.thickness, tableConfig.holeDiameter, tableConfig.pitch, tableConfig.margin, tableConfig.grid])
  const [message, setMessage] = useState(initial.notice)
  const [blockedStorageKey, setBlockedStorageKey] = useState<string | null>(initial.rejectedStorage ? storageKey : null)
  const [rejectedTool, setRejectedTool] = useState<ToolId | undefined>(initial.rejectedTool)
  const suppressedAutosaveKey = useRef<string | null>(null)
  const [reset, setReset] = useState(0)
  const key = projectKey(project, tableConfig)
  const [previewState, setPreviewState] = useState<{ key: string; value: ToolPreviewDto } | null>(null)
  const preview = previewState?.key === key ? previewState.value : null
  const [previewError, setPreviewError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void previewTool(JSON.parse(projectJson(project)), projectConfig(tableConfig), controller.signal).then(value => {
        setPreviewState({ key, value }); setPreviewError('')
        if (projectKey(value.project, tableConfig) !== key) setProject(value.project)
      }).catch(error => { if (!controller.signal.aborted) setPreviewError(error instanceof Error ? error.message : 'Не удалось подготовить инструмент') })
    }, 120)
    return () => { clearTimeout(timer); controller.abort() }
  }, [key, tableConfig.thickness, tableConfig.holeDiameter, tableConfig.pitch, tableConfig.margin, tableConfig.grid])
  useEffect(() => {
    if (previewError || blockedStorageKey) return
    try {
      const value = projectJson(project)
      for (const storage of toolAutosaveKeys(storageKey, project.tool, suppressedAutosaveKey.current)) localStorage.setItem(storage, value)
      suppressedAutosaveKey.current = null
    }
    catch { setMessage('Автосохранение в браузере недоступно.') }
  }, [blockedStorageKey, key, previewError])
  const layout = preview?.layout
  const admissionMessage = previewError || preview?.admissionError?.message || ''
  const admissionError = Boolean(admissionMessage)
  const factor = units === 'mm' ? 1 : mmPerInch, unitLabel = units === 'mm' ? 'мм' : 'дюйм'

  const apply = (candidate: ToolProject) => {
    const next = projectAtTable(candidate, tableConfig)
    if (projectKey(next, tableConfig) === key) return true
    const url = new URL(location.href)
    if (url.searchParams.has('toolProject')) { url.searchParams.set('toolProject', projectJson(next)); history.replaceState(history.state, '', url) }
    setProject(next)
    return true
  }
  const selectTool = (id: ToolId) => {
    if (id === project.tool) return
    const savedKey = `${storageKey}.${id}`
    const saved = localStorage.getItem(savedKey)
    if (!saved) {
      if (apply({ ...toolDefaults[id], sheet: { ...project.sheet } } as ToolProject)) setReset(value => value + 1)
      return
    }
    try {
      const next = projectAtTable(parseToolProject(saved), tableConfig)
      if (next.tool !== id) throw new Error('Тип сохранённой оснастки не совпадает с выбранным изделием')
      const retainedBlock = releaseToolStorageBlock(blockedStorageKey, storageKey)
      setBlockedStorageKey(retainedBlock)
      if (!retainedBlock) setRejectedTool(undefined)
      if (apply(next)) setReset(value => value + 1)
    } catch {
      setBlockedStorageKey(savedKey)
      setRejectedTool(id)
      setMessage(`Сохранённый проект «${toolLabels[id]}» недействителен и не был перезаписан.`)
    }
  }
  const applySize = (name: ToolDimension, value: number) => {
    const next = readDisplay(value, units)
    switch (project.tool) {
      case 'extension': return apply({ ...project, size: { ...project.size, [name]: next } })
      case 'compactExtension': return apply({ ...project, size: { ...project.size, [name]: next } })
      case 'viseModule': return apply({ ...project, size: { ...project.size, [name]: next } })
      case 'square': return apply({ ...project, size: { ...project.size, [name]: next } })
      case 'cornerBracket': return apply({ ...project, size: { ...project.size, [name]: next } })
    }
  }
  const resetRejectedTool = () => {
    if (!blockedStorageKey) return
    const id = rejectedTool ?? project.tool
    const next = projectAtTable({ ...toolDefaults[id], sheet: { ...project.sheet } } as ToolProject, tableConfig)
    try { replaceStoredToolProject(localStorage, blockedStorageKey, next) }
    catch { setMessage('Не удалось заменить сохранённый проект инструмента.'); return }
    if (blockedStorageKey === storageKey) suppressedAutosaveKey.current = `${storageKey}.${next.tool}`
    setBlockedStorageKey(null)
    setRejectedTool(undefined)
    apply(next)
    setReset(value => value + 1)
    setMessage(`Сохранённый проект «${toolLabels[id]}» заменён начальными параметрами.`)
  }
  const resetCurrentTool = () => {
    const next = resetToolProject(project, tableConfig)
    setPreviewState(null)
    setPreviewError('')
    if (apply(next)) {
      setReset(value => value + 1)
      setMessage(`Параметры «${toolLabels[next.tool]}» сброшены.`)
    }
  }
  const openToolProject = async (file: File) => {
    try {
      const raw: unknown = JSON.parse(await file.text())
      const accepted = await previewTool(raw, projectConfig(tableConfig))
      apply(accepted.project)
      setReset(value => value + 1)
      setMessage('Проект инструмента открыт.')
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Не удалось открыть проект инструмента.') }
  }
  const saveToolProject = () => downloadFile(JSON.stringify(JSON.parse(projectJson(project)), null, 2), `инструмент-${project.tool}.wtool`)
  const shareToolProject = async () => {
    const url = new URL(location.href)
    url.search = tableProjectQuery(tableConfig).toString()
    url.searchParams.set('toolProject', projectJson(project))
    url.searchParams.set('workspace', 'tools')
    url.searchParams.set('view', view)
    try {
      const result = await shareProjectLink(`Проект инструмента «${toolLabels[project.tool]}»`, url.toString())
      setMessage(result === 'shared' ? 'Ссылка отправлена.' : 'Ссылка на проект скопирована.')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setMessage(error instanceof Error ? error.message : 'Не удалось поделиться проектом.')
    }
  }
  const sizeField = (name: ToolDimension) => {
    const limits = sizeLimits[project.tool]
    if (!(name in project.size) || !(name in limits)) return null
    const value = project.size[name as keyof typeof project.size]
    const range = limits[name as keyof typeof limits]
    const label = name === 'height' && project.tool !== 'extension' ? 'Высота' : sizeLabels[name]
    return <NumberField key={`${project.tool}:${name}`} label={label} value={String(Number(display(value, units, 3)))} min={range.min / factor} max={range.max / factor} step={range.step / factor}
      onValue={value => applySize(name, value)} />
  }
  return <GeneratorShell workspace="tools" onWorkspace={value => { if (value === 'table') onBack() }} dark={dark} onTheme={onTheme} units={units} onUnits={onUnits} view={view}
    onView={onView} notice={message || notice} onDismissNotice={() => { setMessage(''); onDismissNotice() }}
    project={<>
      <ProjectActions subject="инструмента" onOpen={file => void openToolProject(file)} onSave={saveToolProject} onShare={() => void shareToolProject()} />
      <ProductionEstimate summary={preview?.summary} units={units} error={previewError || undefined} caption={<>Изделий: {project.copies} · Лист: {display(project.sheet.length, units, 2)} × {display(project.sheet.width, units, 2)} {unitLabel}</>} />
      <section className="project-section"><h3>Раскрой</h3><button className="project-nesting" disabled={admissionError || !preview} onClick={() => preview && onAddToTable(preview.project)}><Icon name="layers" /><span><strong>Добавить в общий раскрой</strong><small>Стол и оснастка на общих листах</small></span></button>{preview?.admissionError && <p className="project-error" role="alert">{preview.admissionError.message}</p>}</section>
    </>}
    settings={<>
      {blockedStorageKey && <div className="tool-recovery socket-error" role="alert"><p>Сохранённый проект инструмента недействителен. Исходная запись не изменена.</p><button className="secondary" onClick={resetRejectedTool}>Сбросить сохранённый проект</button></div>}
      <>
        <section className="fixture-card"><h3>Инструмент</h3><label className="field"><span>Выберите изделие</span><select aria-label="Выбрать изделие" value={project.tool} onChange={event => { const value = event.target.value; if (isToolId(value)) selectTool(value) }}>{toolIds.map(id => <option key={id} value={id}>{toolLabels[id]}</option>)}</select></label></section>
        <ParameterGroup title={<>Размеры ({unitLabel})</>} defaultOpen><div className="fields">{sizeField('length')}{sizeField('width')}{project.tool === 'square' ? sizeField('armWidth') : sizeField('height')}</div></ParameterGroup>
        <ParameterGroup title="Система оснастки" defaultOpen><p>Это текущая система оснастки стола.</p><ToolingSystemFields config={tableConfig} onChange={onTableConfig} /></ParameterGroup>
        {(extraDimensions[project.tool]?.length ?? 0) > 0 && <ParameterGroup title={<>Дополнительные параметры ({unitLabel})</>}><div className="fields">{extraDimensions[project.tool]?.map(sizeField)}</div></ParameterGroup>}

      </>
    </>}
    settingsFooter={<div className="tool-add-action"><NumberField label="Количество" value={project.copies} min={1} max={10} step={1} onValue={copies => apply({ ...project, copies })} /><button disabled={admissionError || !preview} onClick={() => preview && onAddToTable(preview.project)}><Icon name="plus" size={14} />Добавить в раскрой</button>{admissionError && <p role="alert" className="socket-error">Параметры не подходят друг другу. Измените размеры стола или инструмента.</p>}</div>}
    visualization={<VisualizationSettings value={visual} onChange={onVisual} />}
    >
    {previewError ? <div className="three-loading socket-error" role="alert"><div className="tool-recovery"><p>Параметры не подходят друг другу. Измените размеры стола или инструмента либо сбросьте инструмент.</p><button className="secondary" onClick={resetCurrentTool}>Сбросить параметры инструмента</button></div></div>
      : !preview || !layout ? <div className="three-loading" role="status">Подготавливаем чертёж…</div>
      : view === '2d' ? <PartsLayout layout={layout} units={units} label={`Интерактивная 2D-раскладка деталей: ${toolLabels[project.tool]}`} resetToken={reset} />
      : <><div className="drawing-frame"><Suspense fallback={<div className="three-loading">Загрузка 3D…</div>}><ToolAssembly3d project={preview.project} parts={preview.parts} placements={preview.assembly} envelope={preview.envelope} weights={preview.weights} dark={dark} units={units} resetToken={reset} {...visual} /></Suspense></div></>}
  </GeneratorShell>
}
