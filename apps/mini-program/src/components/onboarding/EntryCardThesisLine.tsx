import { View, Text } from '@tarojs/components'
import {
  ENTRY_CARD_FACT_SEPARATOR,
  type EntryCardThesis,
} from '../../lib/onboarding/entryCardThesis'

export interface EntryCardThesisLineProps {
  /** Straight from `buildEntryCardThesis` — this component never rewrites it. */
  thesis: EntryCardThesis
  className?: string
}

/**
 * EntryCardThesisLine — the entry card's one claim line (spec §9):
 *
 *   投行(IBD) · 靠谱大象 · 电影必聊
 *   三件事都能直接拿来开场
 *
 * Renders nothing at all when there is nothing to claim. The card's empty
 * state belongs to the page's chapters (职业待补充 / 兴趣还没标), so a bare row
 * here would be a second, quieter empty state.
 *
 * No hooks, so the early return is safe.
 * Styling note (subpackage trap): no SCSS side-effect import — the page SCSS
 * `@use`s `EntryCardThesisLine.scss` so the rules compile into the page WXSS.
 */
export default function EntryCardThesisLine({
  thesis,
  className = '',
}: EntryCardThesisLineProps) {
  const { facts, usageLine } = thesis

  if (facts.length === 0) {
    return null
  }

  const separator = ENTRY_CARD_FACT_SEPARATOR.trim()

  return (
    <View
      className={['entry-card-thesis', className].filter(Boolean).join(' ')}
      role='group'
      aria-label='入场卡要点'
    >
      <View className='entry-card-thesis__facts'>
        {facts.map((fact, index) => (
          // Separator and fact share one group so a line wrap can never strand
          // a `·` at the end of a row (V2: no dangling separator).
          <View key={fact} className='entry-card-thesis__group'>
            {index > 0 ? (
              <Text className='entry-card-thesis__separator' aria-hidden='true'>
                {separator}
              </Text>
            ) : null}
            <Text className='entry-card-thesis__fact'>{fact}</Text>
          </View>
        ))}
      </View>
      {usageLine ? <Text className='entry-card-thesis__usage'>{usageLine}</Text> : null}
    </View>
  )
}
