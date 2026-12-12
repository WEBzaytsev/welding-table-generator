import {
  lazy,
  Suspense,
  useEffect,
  useState,
} from 'react'
import {
  defaults,
  mmPerInch,
  maxTabWidth,
  partLabels,
  projectConfig,
  readPart,
  readDisplay,
  type Config,
  type CustomHole,
  type PartName,
} from './model'
import { ribAccessHoleSpec, type Hole } from './geometry'
import { TableSheetNesting } from './SheetNesting'
import { Icon } from './Icon'
import { NumberInput } from './NumberInput'
import { Checkbox, GeneratorShell, NumberField, ParameterGroup, ProductionEstimate, ProjectActions, SliderField, VisualizationSettings } from './GeneratorWorkspace'
import { PartsLayout } from './PartsLayout'
import { useWorkspaceNavigation } from './viewNavigation'
import { TableTools } from './tools/TableTools'
import { ToolingSystemFields } from './ToolingSystemFields'
import type { ToolProject } from './tools/project'
import { clampNumeric, numericBounds, parseTableProject, recoverZeroQuantityToolSelections, tableProjectFromQuery, tableProjectQuery, type BooleanKey, type NumericKey } from './tableProject'
import { previewTable } from './serverApi'
import { downloadFile, shareProjectLink } from './projectIO'
import type { TablePreviewDto } from './apiContracts'

const ThreeAssembly = lazy(() => import('./ThreeAssembly').then(module => ({ default: module.ThreeAssembly })))
const ToolsWorkspace = lazy(() => import('./tools/ToolsWorkspace').then(module => ({ default: module.ToolsWorkspace })))

const inchRanges: Partial<Record<NumericKey, { min: number; max: number; step: number }>> = {
  length: { min: 20, max: 200, step: 1 }, width: { min: 16, max: 200, step: 1 },
  height: { min: 2, max: 20, step: 0.5 }, ribSpacing: { min: 8, max: 24, step: 1 },
}
const partNames = Object.keys(partLabels) as PartName[]
const isPart = (value: unknown): value is PartName => typeof value === 'string' && Object.hasOwn(partLabels, value)

const readStorage = (key: string): Record<string, unknown> => {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '{}')
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {}
  } catch { return {} }
}

const preserveView = (next: Config, current: Config): Config => ({ ...next, units: current.units, exploded: current.exploded, showDimensions: current.showDimensions, renderHoles: current.renderHoles, highlighting: current.highlighting })
export const replaceStoredTableProject = (storage: Pick<Storage, 'setItem'>, config: Config) => storage.setItem('tableGenParams', JSON.stringify(projectConfig(config)))
export const loadedTable = (): { config: Config; error: string; rejectedStorage: boolean; autosaveBlocked: boolean } => {
  const ui = readStorage('tableGenUI')
  const config: Config = {
    ...defaults, units: ui.units === 'in' ? 'inch' : 'mm',
    exploded: typeof ui.explodeFactor === 'number' && Number.isFinite(ui.explodeFactor) ? clampNumeric('exploded', ui.explodeFactor) : defaults.exploded,
    showDimensions: typeof ui.showDims === 'boolean' ? ui.showDims : defaults.showDimensions,
    renderHoles: typeof ui.renderHoles3D === 'boolean' ? ui.renderHoles3D : defaults.renderHoles,
    highlighting: typeof ui.enableHoverEffect === 'boolean' ? ui.enableHoverEffect : defaults.highlighting,
  }
  let shared: string | undefined
  try {
    shared = tableProjectFromQuery(new URLSearchParams(location.search))
  } catch {
    return { config, error: 'Параметры проекта в ссылке недействительны.', rejectedStorage: false, autosaveBlocked: true }
  }
  if (shared) try {
    return { config: preserveView(parseTableProject(shared).config, config), error: '', rejectedStorage: false, autosaveBlocked: false }
  } catch {
    return { config, error: 'Параметры проекта в ссылке недействительны.', rejectedStorage: false, autosaveBlocked: true }
  }
  const saved = localStorage.getItem('tableGenParams')
  if (!saved) return { config, error: '', rejectedStorage: false, autosaveBlocked: false }
  try {
    return { config: preserveView(parseTableProject(saved).config, config), error: '', rejectedStorage: false, autosaveBlocked: false }
  } catch {
    try {
      const recovered = recoverZeroQuantityToolSelections(saved)
      if (recovered) {
        replaceStoredTableProject(localStorage, recovered.config)
        return { config: preserveView(recovered.config, config), error: '', rejectedStorage: false, autosaveBlocked: false }
      }
    } catch { /* preserve every other invalid project for explicit recovery */ }
    return { config, error: 'Сохранённый проект недействителен и не был перезаписан.', rejectedStorage: true, autosaveBlocked: true }
  }
}

export default function App() {
  const [initial] = useState(loadedTable)
  const [notice, setNotice] = useState(initial.error)
  const [config, setConfig] = useState<Config>(initial.config)
  const [rejectedTableStorage, setRejectedTableStorage] = useState(initial.rejectedStorage)
  const [tableAutosaveBlocked, setTableAutosaveBlocked] = useState(initial.autosaveBlocked)
  const navigation = useWorkspaceNavigation()
  const { workspace, view, selectWorkspace, selectView: setView } = navigation
  const [dark, setDark] = useState(() => readStorage('tableGenUI').theme === 'dark')

  const [previewState, setPreviewState] = useState<{ key: string; value: TablePreviewDto } | null>(null)
  const [previewError, setPreviewError] = useState<{ code: string; message: string } | null>(null)
  const previewKey = JSON.stringify(projectConfig(config))
  const preview = previewState?.key === previewKey ? previewState.value : null
  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      void previewTable(projectConfig(config), controller.signal).then(value => {
        setPreviewState({ key: previewKey, value }); setPreviewError(null)
        if (JSON.stringify(projectConfig(value.config)) !== previewKey) setConfig(current => preserveView(value.config, current))
      }).catch(error => {
        if (controller.signal.aborted) return
        setPreviewError({ code: error && typeof error === 'object' && 'code' in error ? String(error.code) : 'server-preview', message: error instanceof Error ? error.message : 'Не удалось подготовить проект' })
      })
    }, 120)
    return () => { clearTimeout(timer); controller.abort() }
  }, [previewKey])

  const layout = preview?.layout
  const cornerPlate = preview?.cornerPlate
  const ribAccess = preview?.ribAccess
  const geometryError = previewError ?? preview?.error
  const unitLabel = config.units === 'mm' ? 'мм' : 'дюйм'

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }, [dark])

  useEffect(() => {
    try {
      if (!tableAutosaveBlocked) localStorage.setItem('tableGenParams', JSON.stringify(projectConfig(config)))
      localStorage.setItem('tableGenUI', JSON.stringify({ viewMode: workspace === 'table' ? view : readStorage('tableGenUI').viewMode ?? '2d', renderHoles3D: config.renderHoles, enableHoverEffect: config.highlighting, explodeFactor: config.exploded, showDims: config.showDimensions, units: config.units === 'inch' ? 'in' : 'mm', theme: dark ? 'dark' : 'light' }))
    } catch { setNotice('Автосохранение в браузере недоступно.') }
  }, [config, dark, tableAutosaveBlocked, view, workspace])

  useEffect(() => {
    const url = new URL(location.href)
    if (!['length', 'schemaVersion'].some(key => url.searchParams.has(key))) return
    const selectedWorkspace = url.searchParams.get('workspace')
    const selectedView = url.searchParams.get('view')
    const originalTool = url.searchParams.get('toolProject')
    url.search = tableProjectQuery(config).toString()
    if (originalTool !== null) url.searchParams.set('toolProject', originalTool)
    if (selectedWorkspace) url.searchParams.set('workspace', selectedWorkspace)
    if (selectedView) url.searchParams.set('view', selectedView)
    history.replaceState(history.state, '', url)
  }, [config])

  const applyTableConfig = (next: Config) => {
    setConfig(next)
    return true
  }
  const resetRejectedTable = () => {
    const next = preserveView(defaults, config)
    try { replaceStoredTableProject(localStorage, next) }
    catch { setNotice('Не удалось заменить сохранённый проект.'); return }
    setConfig(next)
    setRejectedTableStorage(false)
    setTableAutosaveBlocked(false)
    setNotice('Сохранённый проект заменён начальными параметрами.')
  }
  const patch = <K extends keyof Config>(key: K, value: Config[K]) => applyTableConfig({ ...config, [key]: value })
  const setNumeric = (key: NumericKey, value: number) => {
    if (!Number.isFinite(value)) return false
    const next = { ...config, [key]: clampNumeric(key, value) }
    if (['length', 'width', 'height', 'thickness', 'tabWidth'].includes(key) && maxTabWidth(next) < numericBounds.tabWidth.min) {
      setNotice('Высота стола и толщина металла не оставляют места для установочных шипов. Увеличьте высоту или уменьшите толщину.')
      return false
    }
    if (['length', 'width', 'height', 'thickness', 'tabWidth'].includes(key)) next.tabWidth = Math.min(next.tabWidth, maxTabWidth(next))
    if (key === 'legBoltDiameter' || key === 'legPatternX' || key === 'legPatternY') {
      next.legPatternX = Math.max(next.legPatternX, next.legBoltDiameter * 1.5)
      next.legPatternY = Math.max(next.legPatternY, next.legBoltDiameter * 1.5)
    }
    if (key === 'holeDiameter' || key === 'pitch' || key === 'margin') next.preset = 'Custom'
    return applyTableConfig(next)
  }
  const numberLabel = (millimetres: number, precision = 2) => String(Number((millimetres / (config.units === 'mm' ? 1 : mmPerInch)).toFixed(config.units === 'mm' ? 4 : precision)))
  const numericInput = (key: NumericKey, label: string, min: number, max: number, step: number, precision = 0) => {
    const factor = config.units === 'mm' ? 1 : mmPerInch
    const inputStep = config.units === 'mm' ? step : key === 'holeDiameter' ? 0.05 : key === 'thickness' ? 0.01 : key === 'clearance' ? 0.002 : 0.25
    return <NumberField label={label} value={numberLabel(config[key], precision ? precision + 2 : 3)} min={min / factor} max={max / factor} step={inputStep} onValue={value => setNumeric(key, readDisplay(value, config.units))} />
  }
  const slider = (key: NumericKey, label: string, min: number, max: number, step: number, percentage = false) => {
    const imperial = config.units === 'inch' ? inchRanges[key] : undefined
    const range = imperial ?? { min, max, step }
    return <SliderField label={label} output={draft => percentage ? `${draft}%` : numberLabel(draft * (imperial ? mmPerInch : 1), 2)} icon={percentage ? 'explode' : undefined} min={range.min} max={range.max} step={range.step} value={imperial ? config[key] / mmPerInch : config[key]} onValue={value => setNumeric(key, value * (imperial ? mmPerInch : 1))} />
  }
  const toggle = (key: BooleanKey, label: string) => <Checkbox label={label} checked={config[key]} onChange={value => patch(key, value)} />

  const removeHole = (hole: Hole, part?: PartName) => {
    part ??= readPart(hole.id.split(':')[0])
    if (!part) return
    patch('removedHoles', [...config.removedHoles, { id: crypto.randomUUID(), part, x: hole.x, y: hole.y, r: hole.d / 2 }])
    setNotice('Отверстие удалено. Его можно восстановить в списке удалённых отверстий.')
  }
  const addHole = () => {
    patch('customHoles', [...config.customHoles, { id: crypto.randomUUID(), part: 'top', x: 0, y: 0, d: 10 }])
  }
  const updateHole = (id: CustomHole['id'], key: keyof Omit<CustomHole, 'id'>, value: string) => {
    patch('customHoles', config.customHoles.map(hole => {
      if (hole.id !== id) return hole
      if (key === 'part') return isPart(value) ? { ...hole, part: value } : hole
      const number = Number(value)
      return Number.isFinite(number) && (key !== 'd' || number > 0) ? { ...hole, [key]: readDisplay(number, config.units) } : hole
    }))
  }
  const reportError = (error: unknown) => setNotice(error instanceof Error ? error.message : 'Не удалось выполнить действие. Попробуйте ещё раз.')
  const openTableProject = async (file: File) => {
    try {
      const raw: unknown = JSON.parse(await file.text())
      const accepted = await previewTable(raw)
      setConfig(preserveView(accepted.config, config))
      if (!rejectedTableStorage) setTableAutosaveBlocked(false)
      setNotice('Проект стола открыт.')
    } catch (error) { reportError(error) }
  }
  const saveTableProject = () => downloadFile(JSON.stringify(projectConfig(config), null, 2), `сварочный-стол-${config.length}x${config.width}.wtable`)
  const shareTableProject = async () => {
    const url = new URL(location.href)
    url.search = tableProjectQuery(config).toString()
    url.searchParams.set('workspace', 'table')
    url.searchParams.set('view', view)
    try {
      const result = await shareProjectLink('Проект сварочного стола', url.toString())
      setNotice(result === 'shared' ? 'Ссылка отправлена.' : 'Ссылка на проект скопирована.')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return
      reportError(error)
    }
  }
  const addToTable = async (project: ToolProject) => {
    try {
      const candidate = { ...config, nestingTools: [...config.nestingTools, { id: crypto.randomUUID(), project }] }
      const accepted = await previewTable(projectConfig(candidate))
      if (accepted.error) throw Object.assign(new Error(accepted.error.message), { code: accepted.error.code })
      setConfig(preserveView(accepted.config, config)); navigation.navigate({ workspace: 'table', view: 'sheet' })
      setNotice('Оснастка добавлена. Подготавливаем общую раскладку.')
    } catch (error) { reportError(error) }
  }

  if (workspace === 'tools') return <Suspense fallback={<div className="three-loading">Загрузка инструментов…</div>}><ToolsWorkspace view={view} onView={next => next === 'sheet' ? navigation.navigate({ workspace: 'table', view: 'sheet' }) : setView(next)} notice={notice} onDismissNotice={() => setNotice('')} tableConfig={config} onTableConfig={applyTableConfig} onAddToTable={project => void addToTable(project)} dark={dark} onTheme={() => setDark(value => !value)} onBack={() => selectWorkspace('table')} units={config.units} onUnits={units => patch('units', units)} visual={config} onVisual={changes => setConfig(current => ({ ...current, ...changes }))} /></Suspense>
  return <GeneratorShell workspace="table" onWorkspace={selectWorkspace} dark={dark} onTheme={() => setDark(value => !value)} units={config.units} onUnits={units => patch('units', units)} view={view} onView={setView} notice={notice} onDismissNotice={() => setNotice('')}
    project={<>
      <ProjectActions subject="стола" onOpen={file => void openTableProject(file)} onSave={saveTableProject} onShare={() => void shareTableProject()} />
      <ProductionEstimate summary={preview?.summary} units={config.units} error={geometryError?.message} caption={<>Столов: {config.nestingCopies}{config.nestingTools.length > 0 && <> · Оснастки: {config.nestingTools.reduce((total, item) => total + item.project.copies, 0)}</>} · Лист: {numberLabel(config.sheetLength, 2)} × {numberLabel(config.sheetWidth, 2)} {unitLabel}</>} />
      <section className="project-section"><h3>Раскрой</h3><button className="project-nesting" disabled={Boolean(geometryError)} onClick={() => setView('sheet')}><Icon name="layers" /><span><strong>Открыть раскрой</strong><small>Проверить листы и скачать DXF</small></span></button></section>
    </>}
    settings={<>
          {rejectedTableStorage && <div className="tool-recovery socket-error" role="alert"><p>Сохранённый проект стола недействителен. Исходная запись не изменена.</p><button className="secondary" onClick={resetRejectedTable}>Сбросить сохранённый проект</button></div>}
          <fieldset className="table-settings">
          <ParameterGroup title={<>Размеры ({unitLabel})</>} defaultOpen>
            {slider('length', 'Длина (L)', 500, 5000, 50)}
            {slider('width', 'Ширина (W)', 400, 5000, 50)}
            {slider('height', 'Высота стола (H)', 50, 500, 10)}
          </ParameterGroup>
          <ParameterGroup title={<>Лист раскроя ({unitLabel})</>} defaultOpen>
            <div className="fields">
              {numericInput('sheetLength', 'Длина листа', 100, 12000, 50)}
              {numericInput('sheetWidth', 'Ширина листа', 100, 12000, 50)}
            </div>
          </ParameterGroup>
          <ParameterGroup title={<>Система оснастки</>} defaultOpen>
            <ToolingSystemFields config={config} onChange={applyTableConfig} />
            <div className="fixture-options">{toggle('skirtHoles', 'Отверстия в юбках')}

              {toggle('engraving', 'Гравировка сетки')}
              {config.engraving && <div className="engraving-options"><span>Схема гравировки</span><div className="grid-buttons"><button title="Линии проходят через центры отверстий" className={config.engravingMode === 'through' ? 'active' : ''} onClick={() => patch('engravingMode', 'through')}>По центрам отверстий</button><button title="Линии проходят между отверстиями и образуют ячейки" className={config.engravingMode === 'between' ? 'active' : ''} onClick={() => patch('engravingMode', 'between')}>Между отверстиями</button></div></div>}
              {toggle('nameMarking', 'Маркировка деталей')}
            </div>
          </ParameterGroup>
          <ParameterGroup title={<>Внутренняя рама</>}>{toggle('ribs', 'Создать опорные рёбра')}
            {config.ribs && <div className="indented">
              {slider('ribSpacing', `Шаг рёбер (${unitLabel})`, 200, 600, 50)}
              {toggle('ribAccessHoles', 'Отверстия доступа в рёбрах')}
              {config.ribAccessHoles && <>
                <div className="grid-buttons"><button className={config.ribAccessHoleShape === 'circle' ? 'active' : ''} onClick={() => patch('ribAccessHoleShape', 'circle')}>Круглые</button><button className={config.ribAccessHoleShape === 'roundedTriangle' ? 'active' : ''} onClick={() => {
                  const next = { ...config, ribAccessHoleShape: 'roundedTriangle' as const }
                  applyTableConfig({ ...next, ribAccessHoleDiameter: Math.min(next.ribAccessHoleDiameter, ribAccessHoleSpec(next)?.maxSize ?? next.ribAccessHoleDiameter) })
                }}>Скруглённые треугольные</button></div>
                <div className="fields">{numericInput('ribAccessHoleDiameter', `${config.ribAccessHoleShape === 'circle' ? 'Диаметр' : 'Ширина'} отверстия доступа (${unitLabel})`, 1, 1000, 5)}<label className="field"><span>Максимум для этой рамы</span><output>{numberLabel(ribAccess?.maxSize ?? 0, 2)} {unitLabel}</output></label></div>
                <p>{config.ribAccessHoleShape === 'circle' ? 'По одному круглому отверстию' : 'По три треугольных отверстия'} в каждом пролёте. Для треугольников сохраняется не менее 75% высоты сечения в ослабленном месте. Расчёт не определяет допустимую нагрузку.</p>
              </>}
            </div>}
          </ParameterGroup>
          <ParameterGroup title={<>Шипы и пазы</>}>
            <div className="joint-fields">
              {numericInput('thickness', `Толщина металла (${unitLabel})`, numericBounds.thickness.min, numericBounds.thickness.max, 1)}
              {numericInput('tabWidth', `Ширина шипа (${unitLabel})`, numericBounds.tabWidth.min, maxTabWidth(config), 5)}
              <div className="joint-clearance">{numericInput('clearance', `Зазор в соединении (${unitLabel})`, 0, 2.5, 0.05, 2)}<p className="clearance-note">Макс. {numberLabel(2.5, 4)} {unitLabel}</p></div>
              <div className="relief-options">{toggle('dogBones', 'Угловые разгрузки')}
                {config.dogBones && <div className="indented relief-control">{slider('dogBoneDiameter', `Диаметр (${unitLabel})`, 0.5, 5, 0.5)}</div>}
              </div>
            </div>
          </ParameterGroup>
          <ParameterGroup title={<>Конструкция ножек</>}>
            {toggle('legMounts', 'Крепления ножек')}
            {config.legMounts && <div className="leg-options">
              <div className="grid-buttons leg-style"><button className={config.legMountStyle === 'boltPattern' ? 'active' : ''} onClick={() => patch('legMountStyle', 'boltPattern')}>Схема болтов</button><button className={config.legMountStyle === 'cornerPlate' ? 'active' : ''} onClick={() => patch('legMountStyle', 'cornerPlate')}>Угловые пластины</button></div>
              {config.legMountStyle === 'boltPattern' ? <>
                <div className="fields"><label className="field"><span>Размер болта (M)</span><NumberInput value={numberLabel(config.legBoltDiameter, 2)} min={1 / (config.units === 'mm' ? 1 : mmPerInch)} max={100 / (config.units === 'mm' ? 1 : mmPerInch)} step={config.units === 'mm' ? 1 : 0.0625} onValue={value => setNumeric('legBoltDiameter', readDisplay(value, config.units))} /></label><label className="field"><span>Диаметр отверстия Ø (авто)</span><output>{numberLabel(config.legBoltDiameter + 1.5, 3)} {unitLabel}</output></label></div>
                <div className="fields">{numericInput('legPatternX', 'Шаг по X', config.legBoltDiameter * 1.5, 1000, 5)}{numericInput('legPatternY', 'Шаг по Y', config.legBoltDiameter * 1.5, 1000, 5)}</div>
                <div className="fields">{(['legCols', 'legRows'] as const).map((key, index) => <label className="field" key={key}><span>{index ? 'Ряды' : 'Отверстий в ряду'}</span><select value={config[key]} onChange={event => setNumeric(key, Number(event.target.value))}>{[1, 2, 3, 4].map(value => <option key={value} value={value}>{value}</option>)}</select></label>)}</div>
                <div className="fields">{numericInput('legEdgeOffset', 'От края', 0, 1000, 5)}{numericInput('legBottomOffset', 'От низа', 0, 1000, 5)}</div>
                <p>Отверстий на угол: {config.legCols * config.legRows}, на обоих концах каждой юбки. Минимальный шаг для M{config.legBoltDiameter}: {numberLabel(config.legBoltDiameter * 1.5, 2)} {unitLabel}.</p>
              </> : <>
                <div className="fields">{numericInput('legPlateSize', 'Размер пластины', 80, 400, 5)}</div>
                <div className="fields"><label className="field"><span>Длина перемычки (авто)</span><output>{numberLabel(config.height - config.thickness, 2)} {unitLabel}</output></label><label className="field"><span>Ширина перемычки (авто)</span><output>{numberLabel(config.height * 0.3, 2)} {unitLabel}</output></label></div>
                <div className="fields">{numericInput('legPlateHoleDiameter', 'Монтажное отверстие Ø', 1, 40, 1)}{numericInput('legPlateHoleSpacing', 'Шаг отверстий', 20, 350, 5)}</div>
                <div className="fields">{numericInput('legProfileSize', 'Квадратная труба', 20, 200, 5)}{numericInput('legLength', 'Длина ножки ниже рамы', 100, 1500, 25)}</div>
                {cornerPlate ? <div className="fields"><label className="field"><span>Длина заготовки трубы</span><output>{numberLabel(cornerPlate.legTubeLength, 2)} {unitLabel}</output></label></div> : <p className="socket-error">Крепление не помещается в раме. Увеличьте стол или пластину либо уменьшите конфликтующие размеры.</p>}
              </>}
            </div>}
            {toggle('liftingHoles', 'Отверстия для подъёма')}
          </ParameterGroup>
          <ParameterGroup title={<>Пользовательские отверстия</>}><p>X и Y отсчитываются от центра детали — это же начало координат используется в экспортируемом DXF. Отверстие добавляется в каждую копию выбранной детали.</p>
            {config.customHoles.map(hole => <div className="hole-row" key={hole.id}>
              <div className="hole-part"><select aria-label="Деталь" value={hole.part} onChange={event => updateHole(hole.id, 'part', event.target.value)}>{partNames.map(name => <option key={name} value={name}>{partLabels[name]}</option>)}</select><button title="Удалить это отверстие" aria-label="Удалить отверстие" onClick={() => patch('customHoles', config.customHoles.filter(item => item.id !== hole.id))}><Icon name="trash" size={12} /></button></div>
              <div className="fields three">{(['x', 'y', 'd'] as const).map(key => <label className="field" key={key}><span>{key === 'd' ? 'Ø' : key.toUpperCase()}</span><NumberInput aria-label={key === 'd' ? 'Диаметр' : key.toUpperCase()} step={(key === 'd' ? 1 : 5) / (config.units === 'mm' ? 1 : mmPerInch)} min={key === 'd' ? 0.1 / (config.units === 'mm' ? 1 : mmPerInch) : undefined} value={numberLabel(hole[key], 3)} onValue={value => updateHole(hole.id, key, String(value))} /></label>)}</div>
            </div>)}
            <button className="secondary full" onClick={addHole}><Icon name="plus" size={14} />Добавить отверстие</button>{config.customHoles.length > 0 && <p>Проверьте положение отверстий инструментом «Измерить» в 2D.</p>}
          </ParameterGroup>
          <ParameterGroup title={<>Удалённые отверстия{config.removedHoles.length > 0 && <small>{config.removedHoles.length}</small>}</>}>
            {config.removedHoles.length ? <><ul className="removed">{config.removedHoles.map((hole, index) => <li key={typeof hole === 'string' ? hole : hole.id}>
              {typeof hole === 'string' ? <span>Отверстие {index + 1}</span> : <><span>{partLabels[hole.part]}</span><code>{numberLabel(hole.x, 2)} : {numberLabel(hole.y, 2)}</code></>}
              <button title="Восстановить это отверстие" aria-label="Восстановить отверстие" onClick={() => patch('removedHoles', config.removedHoles.filter((_, item) => item !== index))}><Icon name="plus" size={12} /></button>
            </li>)}</ul><button className="secondary full" onClick={() => patch('removedHoles', [])}>Восстановить все</button><p>Удалённое отверстие исчезает из каждой копии этой детали. Координаты отсчитываются от центра детали.</p></> : <p>В 2D включите «Отверстия» и нажмите на отверстие, чтобы удалить его.</p>}
          </ParameterGroup>
          <TableTools config={config} onChange={nestingTools => patch('nestingTools', nestingTools)} onChoose={() => selectWorkspace('tools')} />
          </fieldset>
    </>}
    visualization={<VisualizationSettings value={config} onChange={changes => setConfig(current => ({ ...current, ...changes }))} />}
    >
    {geometryError ? <div className="three-loading socket-error" role="alert" data-error-code={geometryError.code}>{geometryError.message}</div> : view === 'sheet' ? <TableSheetNesting config={config} onChange={changes => setConfig(current => ({ ...current, ...changes }))} onNotice={setNotice} />
      : !preview || !layout ? <div className="three-loading" role="status">Подготавливаем чертёж…</div> : view === '2d' ? <PartsLayout layout={layout} units={config.units} label="Интерактивный 2D-чертёж сварочного стола" resetToken={0} getEngravings={part => preview.engravings[part.name] ?? []} onRemoveHole={(hole, part) => removeHole(hole, readPart(part.name))} />
      : <><div className="drawing-frame"><Suspense fallback={<div className="three-loading">Загрузка 3D…</div>}><ThreeAssembly config={config} parts={preview.parts} assembly={preview.assembly} resetToken={0} dark={dark} /></Suspense></div></>}
  </GeneratorShell>
}
