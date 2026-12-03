import { Text, View } from '@tarojs/components'

interface PoolRegistrationStepperProps {
  step: number
  labels: string[]
}

/**
 * G15 (2026-12-02): the two-pill stepper named both steps at equal weight and
 * competed with the coach card's own "Step 1 · 预算" eyebrow. One counter
 * carries the same orientation at a fraction of the visual weight.
 */
export default function PoolRegistrationStepper({ step, labels }: PoolRegistrationStepperProps) {
  return (
    <View className='pool-reg__stepper' aria-label='报名步骤'>
      <Text className='pool-reg__stepper-count'>
        第 {step}/{labels.length} 步
      </Text>
    </View>
  )
}
