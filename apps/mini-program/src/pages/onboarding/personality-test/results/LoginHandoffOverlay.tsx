import { Image, Text, View } from '@tarojs/components'
import { useEffect, useState } from 'react'
import Button from '../../../../components/ui/Button'
import { localAsset } from '../../../../lib/utils/cdnAssets'
import { getXiaoyueExpressionAsset, PERSONALITY_TEST_XIAOYUE_EXPRESSION } from '../visuals'
import {
  getHandoffErrorTitle,
  getHandoffFailureCopy,
  type LoginHandoffErrorStage,
  type LoginHandoffFailureReason,
} from './handoffCopy'
import type { LoginHandoffPhase } from './hooks/useResultsLoginHandoff'

const XIAOYUE_FALLBACK = localAsset('/assets/xiaoyue-expressions/xiaoyue-coach-guide.webp')

interface LoginHandoffOverlayProps {
  archetypeName: string
  archetypeAsset: string
  /** Archetype hairline used by the archive card. */
  accentBorder: string
  /** Archetype bloom used by the archive card. */
  accentGlow: string
  /** Deep ink reserved for the stamp (WCAG AA at 24rpx bold). */
  stampInk: string
  phase: LoginHandoffPhase
  errorReason: LoginHandoffFailureReason | null
  errorStage: LoginHandoffErrorStage
  isExiting: boolean
  /** True once the wait crosses the perceived-latency threshold. */
  isSlow: boolean
  /** Delay that lets the card and mascot settle before the stamp lands. */
  stampDelayMs: number
  /** Formatted archive serial (e.g. `#12345`); rendered as `No.12345`. */
  serialNumber?: string
  /** Server-resolved destination line; empty until nextStep is known. */
  nextStepNote?: string
  onRetry: () => void
  onDismiss: () => void
}

/**
 * Opaque login-handoff takeover.
 *
 * The archive card is the hero: the archetype art is already loaded, so the
 * handoff adds ceremony without a new asset or a new request. The two-step
 * rail describes the two real legs of the handshake (answer import/auth, then
 * nextStep). The surface never becomes translucent; only its content fades
 * before root navigation takes over.
 */
export default function LoginHandoffOverlay({
  archetypeName,
  archetypeAsset,
  accentBorder,
  accentGlow,
  stampInk,
  phase,
  errorReason,
  errorStage,
  isExiting,
  isSlow,
  stampDelayMs,
  serialNumber,
  nextStepNote,
  onRetry,
  onDismiss,
}: LoginHandoffOverlayProps) {
  const isError = Boolean(errorReason)
  const stampLanded = !isError && phase === 'routing'
  const mascotSource = getXiaoyueExpressionAsset(
    isError
      ? PERSONALITY_TEST_XIAOYUE_EXPRESSION.errorState
      : PERSONALITY_TEST_XIAOYUE_EXPRESSION.resultsCelebrate,
  )
  const [mascotSrc, setMascotSrc] = useState(mascotSource)

  useEffect(() => {
    setMascotSrc(mascotSource)
  }, [mascotSource])

  const serialDigits = serialNumber?.replace(/^#/, '').trim() ?? ''
  const hasSerial = serialDigits.length > 0
  // A failed save must not display an accession number as if the archive
  // existed; the label names the object, the error names the state.
  const cardLabel = hasSerial && !isError ? `气场档案 · No.${serialDigits}` : '气场档案'
  const cardStyle = isError
    ? {
        borderColor: 'rgba(45, 49, 66, 0.14)',
        boxShadow:
          '0 0 0 1rpx rgba(45, 49, 66, 0.06), 0 4rpx 12rpx rgba(45, 49, 66, 0.05)',
      }
    : {
        borderColor: accentBorder,
        boxShadow: `0 0 0 1rpx rgba(45, 49, 66, 0.06), 0 4rpx 12rpx rgba(45, 49, 66, 0.05), 0 24rpx 64rpx ${accentGlow}`,
      }

  const phaseCopy =
    phase === 'saving' && isSlow
      ? '网络慢一点也没关系，档案不会丢。'
      : phase === 'routing'
        ? '答案收好了，正在找到你的下一步…'
        : '悦仔正在收好你的答案…'

  const rootClass = [
    'personality-results__handoff',
    isError ? 'personality-results__handoff--error' : '',
    isExiting ? 'personality-results__handoff--exiting' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <View
      className={rootClass}
      role='status'
      aria-live='polite'
      aria-busy={isError ? 'false' : 'true'}
    >
      <View className='personality-results__handoff-content'>
        <View className='personality-results__handoff-bloom' aria-hidden />
        <View className='personality-results__handoff-stack'>
          <View className='personality-results__handoff-card' style={cardStyle}>
            <Text className='personality-results__handoff-card-label'>{cardLabel}</Text>
            <View className='personality-results__handoff-mount'>
              <Image
                className='personality-results__handoff-card-art'
                mode='aspectFit'
                src={archetypeAsset}
                aria-hidden='true'
              />
            </View>
            {stampLanded ? (
              <View
                className='personality-results__handoff-stamp personality-results__handoff-stamp--landed'
                style={{ color: stampInk, animationDelay: `${stampDelayMs}ms` }}
                aria-hidden='true'
              >
                <Text className='personality-results__handoff-stamp-text'>已收好</Text>
              </View>
            ) : null}
          </View>
          <Image
            className='personality-results__handoff-xiaoyue'
            mode='scaleToFill'
            src={mascotSrc}
            onError={() =>
              setMascotSrc(current => (current === XIAOYUE_FALLBACK ? current : XIAOYUE_FALLBACK))
            }
            aria-hidden='true'
          />
        </View>

        {isError ? (
          <View className='personality-results__handoff-error' role='alert'>
            <Text className='personality-results__handoff-error-title'>
              {getHandoffErrorTitle(errorStage)}
            </Text>
            <Text className='personality-results__handoff-error-copy'>
              {getHandoffFailureCopy(errorReason as LoginHandoffFailureReason)}
            </Text>
            <Button className='personality-results__handoff-retry' variant='primary' onClick={onRetry}>
              再试一次
            </Button>
            <View
              className='personality-results__handoff-dismiss'
              hoverClass='personality-results__handoff-dismiss--pressed'
              onClick={onDismiss}
            >
              先回结果页
            </View>
          </View>
        ) : (
          <View className='personality-results__handoff-status'>
            <Text className='personality-results__handoff-title'>
              「{archetypeName}」已被悦仔接住
            </Text>
            <View className='personality-results__handoff-progress' aria-hidden>
              <View className='personality-results__handoff-track'>
                <View
                  className={`personality-results__handoff-seg ${
                    phase === 'routing'
                      ? 'personality-results__handoff-seg--done'
                      : 'personality-results__handoff-seg--active'
                  }`}
                >
                  {phase === 'saving' ? (
                    <View className='personality-results__handoff-sweep' />
                  ) : null}
                </View>
                <View
                  className={`personality-results__handoff-seg ${
                    phase === 'routing' ? 'personality-results__handoff-seg--active' : ''
                  }`}
                >
                  {phase === 'routing' ? (
                    <View className='personality-results__handoff-sweep' />
                  ) : null}
                </View>
              </View>
              <View className='personality-results__handoff-phase-labels'>
                <Text
                  className={`personality-results__handoff-phase-label ${
                    phase === 'routing'
                      ? 'personality-results__handoff-phase-label--done'
                      : 'personality-results__handoff-phase-label--active'
                  }`}
                >
                  收好答案
                </Text>
                <Text
                  className={`personality-results__handoff-phase-label ${
                    phase === 'routing' ? 'personality-results__handoff-phase-label--active' : ''
                  }`}
                >
                  找到下一步
                </Text>
              </View>
            </View>
            <Text
              key={`${phase}-${isSlow ? 'slow' : 'normal'}`}
              className='personality-results__handoff-copy'
            >
              {phaseCopy}
            </Text>
            <View className='personality-results__handoff-footnote-slot'>
              {nextStepNote ? (
                <Text key={nextStepNote} className='personality-results__handoff-footnote'>
                  {nextStepNote}
                </Text>
              ) : null}
            </View>
          </View>
        )}
      </View>
    </View>
  )
}
