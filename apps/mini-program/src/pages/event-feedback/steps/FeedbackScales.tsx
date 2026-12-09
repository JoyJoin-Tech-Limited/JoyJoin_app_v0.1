import { View, Text } from '@tarojs/components'
import { haptics } from '../../../lib/utils/haptics'
import { ATMOSPHERE_LABELS } from '../feedbackOptions'

// ─── Balanced layer primitives (均衡反馈) ──────────────────────────────────
// The thermometer and the connection radar share ONE 1-5 dot language (灯格):
// the same ScaleDots primitive, only the dot size differs.
// Extracted from the page shell on 2026-12-09 to keep the page under the
// 1800-line harness ceiling; class names stay in `../index.scss`.

export interface ScaleDotsProps {
  value: number
  onChange: (value: number) => void
  labels?: readonly string[]
  ariaGroupLabel: string
  compact?: boolean
  /**
   * Batch C item 4 (2026-10-16): radar rows show scale copy ONLY once a value
   * is selected — the row mounts on first selection and non-active anchors
   * stay invisible (opacity only) so the active word keeps its dot position.
   * The thermometer leaves this off: its anchors are always visible.
   */
  selectedOnlyLabels?: boolean
}

export function ScaleDots({ value, onChange, labels, ariaGroupLabel, compact = false, selectedOnlyLabels = false }: ScaleDotsProps) {
  return (
    <View
      className={`event-feedback__scale ${compact ? 'event-feedback__scale--compact' : ''}`}
      role='radiogroup'
      aria-label={ariaGroupLabel}
    >
      <View className='event-feedback__scale-dots'>
        {Array.from({ length: 5 }, (_, index) => {
          const dotValue = index + 1
          const isLit = value >= dotValue
          return (
            <View
              key={index}
              className={`event-feedback__scale-dot ${isLit ? 'event-feedback__scale-dot--lit' : ''}`}
              hoverClass='event-feedback__scale-dot--pressed'
              role='radio'
              aria-checked={value === dotValue}
              aria-label={`${labels?.[index] ?? `${dotValue} 分`}`}
              onClick={() => {
                haptics('light')
                onChange(dotValue)
              }}
            />
          )
        })}
      </View>
      {labels && (!selectedOnlyLabels || value > 0) ? (
        <View className='event-feedback__scale-labels'>
          {labels.map((label, index) => (
            <Text
              key={label}
              className={`event-feedback__scale-label ${value === index + 1 ? 'event-feedback__scale-label--active' : ''} ${selectedOnlyLabels && value !== index + 1 ? 'event-feedback__scale-label--hidden' : ''}`}
            >
              {label}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  )
}

/** 氛围温度计 — horizontal 1-5 scale with an animated fill track. */
export function Thermometer({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  return (
    <View className='event-feedback__thermo'>
      <ScaleDots
        value={value}
        onChange={onChange}
        labels={ATMOSPHERE_LABELS}
        ariaGroupLabel='氛围温度计，1 到 5 分'
      />
      <View className='event-feedback__thermo-track' aria-hidden='true'>
        <View
          className='event-feedback__thermo-fill'
          // G13 (2026-08-07 audit): fill ends at the CENTER of the selected dot
          // (dot centers sit at 10/30/50/70/90% of the row), not at the column edge.
          style={{ transform: `scaleX(${value > 0 ? (value - 0.5) / 5 : 0})` }}
        />
      </View>
    </View>
  )
}

/** One radar dimension — label + hint above a compact 5-dot scale. */
export function RadarScale({
  label,
  hint,
  value,
  onChange,
}: {
  label: string
  hint: string
  value: number
  onChange: (value: number) => void
}) {
  return (
    <View className='event-feedback__radar-row'>
      <View className='event-feedback__radar-head'>
        <Text className='event-feedback__radar-label'>{label}</Text>
        <Text className='event-feedback__radar-hint'>{hint}</Text>
      </View>
      <ScaleDots
        value={value}
        onChange={onChange}
        ariaGroupLabel={`${label}，1 到 5 分`}
        compact
        // Batch C item 4: same shared 灯格 anchors as the thermometer, shown
        // only once a value is selected (quiet confirmation, no label noise).
        labels={ATMOSPHERE_LABELS}
        selectedOnlyLabels
      />
    </View>
  )
}

/** Selectable pill — venue style + connection status share this surface. */
export function SelectPill({
  label,
  selected,
  onClick,
}: {
  label: string
  selected: boolean
  onClick: () => void
}) {
  return (
    <View
      className={`event-feedback__select-pill ${selected ? 'event-feedback__select-pill--selected' : ''}`}
      hoverClass='event-feedback__select-pill--pressed'
      role='radio'
      aria-checked={selected}
      onClick={onClick}
    >
      <Text className='event-feedback__select-pill-label'>{label}</Text>
      {selected && <Text className='event-feedback__select-pill-check' />}
    </View>
  )
}
