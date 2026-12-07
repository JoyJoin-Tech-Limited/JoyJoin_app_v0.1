import { ScrollView, Text, View } from '@tarojs/components'
import Taro, { useRouter } from '@tarojs/taro'
import { useQuery } from '@tanstack/react-query'
import { getEventRecap } from '@shared/api'
import { apiRequest } from '../../../lib/api/api'
import { MINI_PROGRAM_ROUTES } from '../../../lib/onboarding/onboardingRoutes'
import LoadingScreen from '../../../components/loading/LoadingScreen'
import './index.scss'

/**
 * 这场回顾 — the durable record of one finished table (2026-12-07).
 *
 * Why this page exists: `翻翻这场回顾` on the footprint card used to point at the
 * event record, which contains no recap, because the only recap the product ever
 * produced lived inside the live icebreaker session and was tombstoned at T+6h
 * while feedback opened at T+3h. The server now snapshots the recap at that
 * tombstone (`captureEventRecapSnapshotsForExpiringSessions`) and this page reads
 * the snapshot. Without it the card would keep promising an artifact no screen
 * could show.
 *
 * Contract: `GET /api/pool-groups/:groupId/recap` answers `{ recap: null }` for
 * most tables, because most tables never reached the recap phase. Null is a
 * SUCCESS — the page renders the honest empty state and offers the table instead.
 * It must never look like an error, and it must never invent a recap to avoid
 * looking empty.
 */
export default function EventRecapPage() {
  const router = useRouter()
  const groupId = router.params.groupId ?? ''

  const recapQuery = useQuery({
    queryKey: ['mini-program', 'event-recap', groupId],
    queryFn: () => getEventRecap(apiRequest, groupId),
    enabled: Boolean(groupId),
    staleTime: 5 * 60_000,
    retry: 1,
  })

  const recap = recapQuery.data?.recap ?? null

  const handleTableTap = () => {
    void Taro.redirectTo({
      url: `${MINI_PROGRAM_ROUTES.poolGroupDetail}?groupId=${encodeURIComponent(groupId)}`,
    })
  }

  if (!groupId) {
    return (
      <View className='event-recap event-recap--static'>
        <View className='event-recap__notice'>
          <Text className='event-recap__notice-title'>这场回顾找不到了</Text>
          <Text className='event-recap__notice-body'>回到足迹里，从那场局重新进</Text>
        </View>
      </View>
    )
  }

  if (recapQuery.isPending) {
    return <LoadingScreen message='正在翻开这场' />
  }

  if (recapQuery.isError) {
    return (
      <View className='event-recap event-recap--static'>
        <View className='event-recap__notice'>
          <Text className='event-recap__notice-title'>回顾没打开</Text>
          <Text className='event-recap__notice-body'>网络好像不太稳，再试一次</Text>
          <Text className='event-recap__notice-action' onClick={() => recapQuery.refetch()}>
            重新加载
          </Text>
        </View>
      </View>
    )
  }

  if (!recap) {
    // Absence is the supported state, not a failure. A table that never reached
    // the recap phase has nothing to show, so the page hands the reader the one
    // thing that does exist: the table itself.
    return (
      <View className='event-recap event-recap--static'>
        <View className='event-recap__notice'>
          <Text className='event-recap__notice-title'>这场没有留下回顾</Text>
          <Text className='event-recap__notice-body'>桌上的人都还在，回去看看他们</Text>
          <Text className='event-recap__notice-action' onClick={handleTableTap}>
            看看这桌
          </Text>
        </View>
      </View>
    )
  }

  return (
    <View className='event-recap event-recap--static'>
      <ScrollView className='event-recap__scroll' scrollY>
        <View className='event-recap__inner'>
          {/* L1 这场回顾 — same raised warm hero as the ended detail page, so the
              card, the record and this page read as one continuous object. */}
          <View className='event-recap__hero'>
            <Text className='event-recap__eyebrow'>这场回顾</Text>
            <Text className='event-recap__headline'>{recap.headline}</Text>
            {recap.aigc?.aiGenerated ? (
              <Text className='event-recap__aigc'>内容由 AI 生成</Text>
            ) : null}
          </View>

          {recap.moments.length > 0 ? (
            <View className='event-recap__moments'>
              {recap.moments.slice(0, 3).map((moment, index) => (
                <View className='event-recap__moment' key={`moment-${index}`}>
                  <Text className='event-recap__moment-index'>{index + 1}</Text>
                  <Text className='event-recap__moment-text'>{moment}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {recap.closingLine ? (
            <Text className='event-recap__closing'>{recap.closingLine}</Text>
          ) : null}

          {recap.highlights ? (
            <Text className='event-recap__highlights'>{recap.highlights}</Text>
          ) : null}

          <Text className='event-recap__link' onClick={handleTableTap}>
            看看这桌
          </Text>
        </View>
      </ScrollView>
    </View>
  )
}
