import { NumberField } from './GeneratorWorkspace'
import { Icon } from './Icon'
import { mmPerInch, presetValues, readDisplay, type Config } from './model'
import { clampNumeric, numericBounds } from './tableProject'

type Props = { config: Config; onChange: (config: Config) => void }

export function ToolingSystemFields({ config, onChange }: Props) {
  const factor = config.units === 'mm' ? 1 : mmPerInch
  const value = (millimetres: number) => String(Number((millimetres / factor).toFixed(config.units === 'mm' ? 4 : 3)))
  const setPreset = (preset: Config['preset']) => onChange({ ...config, ...(preset === 'Custom' ? {} : presetValues[preset]), preset })
  const field = (key: 'holeDiameter' | 'pitch' | 'margin', label: string, min: number, max: number, step: number) =>
    <NumberField label={label} value={value(config[key])} min={min / factor} max={max / factor} step={(config.units === 'mm' ? step : key === 'holeDiameter' ? 0.05 : 0.25)}
      onValue={input => onChange({ ...config, [key]: clampNumeric(key, readDisplay(input, config.units)), preset: 'Custom' })} />

  return <>
    <div className="preset">{(['D16', 'D28', 'Custom'] as const).map(preset => <button key={preset} className={config.preset === preset ? 'active' : ''} onClick={() => setPreset(preset)}>{preset === 'Custom' && <Icon name="target" size={12} />}{preset === 'Custom' ? 'Своя' : preset}</button>)}</div>
    <div className="fields three">
      {field('holeDiameter', 'Диаметр отверстия Ø', numericBounds.holeDiameter.min, numericBounds.holeDiameter.max, 1)}
      {field('pitch', 'Шаг', config.holeDiameter + 10, numericBounds.pitch.max, 5)}
      {field('margin', 'Начало сетки', config.holeDiameter / 2 + 5, Math.min(config.length, config.width) / 2 - 10, 5)}
    </div>
    <details className="field-help"><summary>Начало сетки</summary>
      <p>Отступ задаётся от краёв столешницы и от рабочей поверхности юбок. При изменении размеров крайний остаток может измениться.</p>
      <p>Режим дюймов меняет отображение размеров, но не добавляет сетку 5/8″.</p>
    </details>
    <div className="hole-pattern"><span>Схема отверстий</span><div className="grid-buttons"><button className={config.grid === 'square' ? 'active' : ''} onClick={() => onChange({ ...config, grid: 'square' })}>Квадратная сетка</button><button className={config.grid === 'staggered' ? 'active' : ''} onClick={() => onChange({ ...config, grid: 'staggered' })}>Диагональная сетка</button></div>{config.grid === 'staggered' && <p>Добавляет отверстия в центрах ячеек квадратной сетки.</p>}</div>
  </>
}
