import { Text, View } from '@tarojs/components'
import type { ReactNode } from 'react'

interface PoolRegistrationStepZeroDetailsProps {
  visible: boolean
  reduceMotion: boolean
  expanded: boolean
  onToggle: () => void
  children: ReactNode
}

/**
 * Step 0 三拍化 — the third and last beat.
 *
 * Wave 3A (2026-12-04): 费用包含, 氛围画像 and 双人成行 used to be three sibling
 * disclosures, so Step 0 read as five propositions before the user had decided
 * anything. They now sit behind one quiet row. The outer row is the only
 * toggle; each child keeps its own semantics and still defaults to collapsed,
 * so mount/unmount here never changes a child's rules.
 *
 * NOTE: no `import './PoolRegistrationStepZeroDetails.scss'` — the page SCSS
 * @use's it so the rules compile into the pool-registration page WXSS.
 */
export default function PoolRegistrationStepZeroDetails({
  visible,
  reduceMotion,
  expanded,
  onToggle,
  children,
}: PoolRegistrationStepZeroDetailsProps) {
  const rootClasses = [
    'pool-reg-step-zero-details',
    visible ? 'pool-reg-step-zero-details--enter' : 'pool-reg-step-zero-details--hidden',
    reduceMotion ? 'pool-reg-step-zero-details--static' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <View className={rootClasses}>
      <View
        className='pool-reg-step-zero-details__toggle'
        onClick={onToggle}
        hoverClass='pool-reg-step-zero-details__toggle--active'
        role='button'
        aria-label={expanded ? '收起这场局的细节' : '看看这场局的细节'}
        aria-expanded={expanded}
      >
        <Text className='pool-reg-step-zero-details__label'>这场局的细节</Text>
        <Text className='pool-reg-step-zero-details__meta'>费用包含 · 氛围 · 双人</Text>
        <Text
          className={[
            'pool-reg-step-zero-details__chevron',
            expanded ? 'pool-reg-step-zero-details__chevron--open' : '',
          ].join(' ')}
          aria-hidden='true'
        >
          ›
        </Text>
      </View>
      {expanded ? (
        <View className='pool-reg-step-zero-details__content'>{children}</View>
      ) : null}
    </View>
  )
}
