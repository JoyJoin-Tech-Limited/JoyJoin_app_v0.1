import { Text, View } from '@tarojs/components'
import Button from '../../../components/ui/Button'

interface PoolRegistrationFooterBarProps {
  step: number
  eventType: string
  advanceLabel: string
  advanceDisabled: boolean
  isRegistering: boolean
  /**
   * Wave 2 (2026-12-03): price / time / area, already fetched by the page.
   * Rendered from step 1 onward so the decision facts and the refund promise
   * are visible while the user is still choosing, not only on the modal.
   */
  decisionFacts: string[]
  refundNote?: string
  onAdvance: () => void
  onBack: () => void
  onRegister: () => void
}

export default function PoolRegistrationFooterBar({
  step,
  eventType,
  advanceLabel,
  advanceDisabled,
  isRegistering,
  decisionFacts,
  refundNote,
  onAdvance,
  onBack,
  onRegister,
}: PoolRegistrationFooterBarProps) {
  const hasFacts = decisionFacts.length > 0
  const hasRefundNote = typeof refundNote === 'string' && refundNote.trim() !== ''

  return (
    <View className='pool-reg__footer'>
      {step === 0 ? (
        <Button
          variant='brand'
          className='pool-reg__submit pool-reg__submit--ceremony'
          onClick={onAdvance}
          hoverClass='pool-reg__submit--active'
        >
          {eventType ? `入座这场${eventType}` : '开始我的报名'}
        </Button>
      ) : (
        <>
          {hasFacts || hasRefundNote ? (
            <View className='pool-reg__footer-facts'>
              {hasFacts ? (
                <Text className='pool-reg__footer-facts-line'>{decisionFacts.join(' · ')}</Text>
              ) : null}
              {hasRefundNote ? (
                <Text className='pool-reg__footer-refund'>{refundNote}</Text>
              ) : null}
            </View>
          ) : null}
          <View className='pool-reg__footer-actions'>
            <Button variant='secondary' className='pool-reg__footer-btn' onClick={onBack}>
              上一步
            </Button>
            <Button
              variant='primary'
              className='pool-reg__footer-btn pool-reg__footer-btn--primary'
              onClick={step === 2 ? onRegister : onAdvance}
              disabled={advanceDisabled}
              loading={step === 2 && isRegistering}
            >
              {advanceLabel}
            </Button>
          </View>
        </>
      )}
    </View>
  )
}
