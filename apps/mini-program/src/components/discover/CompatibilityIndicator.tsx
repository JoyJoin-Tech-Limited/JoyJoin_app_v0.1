import { View, Text } from '@tarojs/components'
import { ARCHETYPE_FAMILY_COLORS } from '@shared/archetypeColors'

interface CompatibilityIndicatorProps {
  score: number
  family: 'warm' | 'cool' | 'fire' | 'calm'
}

export default function CompatibilityIndicator({
  score,
  family,
}: CompatibilityIndicatorProps) {
  const color = ARCHETYPE_FAMILY_COLORS[family] || '#A86BFF'

  return (
    <View className='compatibility-indicator'>
      <Text className='compatibility-indicator__score' style={{ color }}>
        高默契占比 {score}%
      </Text>
    </View>
  )
}
