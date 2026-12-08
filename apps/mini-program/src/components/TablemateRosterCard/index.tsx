import { Image, Text, View } from '@tarojs/components'
import { memo, useEffect, useMemo, useState } from 'react'
import { resolveArchetype } from '@shared/personality/archetypeNames'
import { formatHSLAsRGBA, getArchetypeHSL, getDeepContrastArchetypeColor } from '@shared/archetypeColors'
import type { PoolGroupMemberSummary } from '@shared/api'
import type { PairExplanation } from '@shared/types/groupAnalysis'
import { ARCHETYPE_ASSET_MAP } from '../../lib/utils/archetypeAssets'
import {
  CHEMISTRY_TIER_EMOJI,
  getPairChemistryTier,
  getPairChemistryWord,
  stripConnectionPointParens,
} from '../../lib/utils/pairChemistry'
import { haptics } from '../../lib/utils/haptics'
import JoyJoinIcon from '../ui/JoyJoinIcon'
import MissingArchetypePlaceholder from '../mascot/MissingArchetypePlaceholder'

export interface TablemateRosterCardProps {
  member: PoolGroupMemberSummary
  /** Viewer's pair explanation with this member. Drives the temperature chip
   *  and the expanded connection-point panel. */
  viewerPair?: PairExplanation | null
  isCurrentUser: boolean
  expanded: boolean
  onToggle: () => void
  reduceMotion: boolean
}

/**
 * Terminal-state 桌友册 card (2026-12 after-event redesign): a full-width
 * identity row that expands in place to the relationship detail. Card face =
 * who this person is; expanded panel = how you connected. The modal
 * TablemateDetailSheet stays for the pre-event deck, where the horizontal
 * portrait card cannot grow inline.
 */
function TablemateRosterCard({
  member,
  viewerPair,
  isCurrentUser,
  expanded,
  onToggle,
  reduceMotion,
}: TablemateRosterCardProps) {
  const [avatarFailed, setAvatarFailed] = useState(false)
  const [imageError, setImageError] = useState(false)
  const [imageLoaded, setImageLoaded] = useState(false)

  useEffect(() => {
    setAvatarFailed(false)
    setImageError(false)
    setImageLoaded(false)
  }, [member.avatarUrl, member.archetype])

  const archetypeId = member.archetype ? (resolveArchetype(member.archetype)?.id ?? null) : null
  const archetypeName = member.archetype ? (resolveArchetype(member.archetype)?.nameCn ?? member.archetype) : null
  // 24rpx archetype names are small text on white: the standard contrast helper
  // caps L at 48 and still fails AA for rooster/cat/corgi/fox/hamster. The deep
  // variant caps L at 32 and is the documented small-text token for this case.
  const archetypeTextColor = getDeepContrastArchetypeColor(archetypeId)
  const accent = useMemo(() => {
    if (!archetypeId) return null
    const hsl = getArchetypeHSL(archetypeId)
    return {
      borderColor: formatHSLAsRGBA(hsl, 0.42),
      artStart: formatHSLAsRGBA(hsl, 0.2),
      artEnd: formatHSLAsRGBA(hsl, 0.04),
    }
  }, [archetypeId])

  const usingAvatar = Boolean(member.avatarUrl && !avatarFailed)
  const assetUrl = usingAvatar ? member.avatarUrl : archetypeId ? ARCHETYPE_ASSET_MAP[archetypeId]?.webp : undefined
  const showPlaceholder = !assetUrl || imageError
  const showSkeleton = !showPlaceholder && !imageLoaded

  const handleImageError = () => {
    if (usingAvatar) {
      setAvatarFailed(true)
      setImageLoaded(false)
      return
    }
    setImageError(true)
  }

  const name = member.displayName || '匿名'
  const ageVisible = member.ageVisible !== false
  const agePart = ageVisible ? (member.ageLabel ?? '') : ''
  const gender = member.gender
  // Age and gender are one privacy unit: hiding age hides the whole
  // age·gender line, never leaves a bare gender token behind.
  const genderPart = !ageVisible
    ? ''
    : gender === 'male' || gender === '男性' || gender === '男'
      ? '男'
      : gender === 'female' || gender === '女性' || gender === '女'
        ? '女'
        : ''
  const industryPart = member.industryVisible === false ? '' : (member.industryNicheLabel ?? '')
  const metaLine = [agePart, genderPart, industryPart].filter(Boolean).join(' · ')

  const chemistryScore = typeof viewerPair?.chemistryScore === 'number' ? viewerPair.chemistryScore : undefined
  const chemistryWord = viewerPair ? getPairChemistryWord(chemistryScore) : ''
  const chemistryTier = getPairChemistryTier(chemistryScore)

  const connectionPoints = useMemo(() => {
    const withRarity = viewerPair?.connectionPointsWithRarity ?? []
    if (withRarity.length > 0) {
      return withRarity.map((point) => ({
        text: stripConnectionPointParens(point.text),
        rarity: point.rarity,
      }))
    }
    return (viewerPair?.connectionPoints ?? []).map((point) => ({
      text: stripConnectionPointParens(point),
      rarity: null,
    }))
  }, [viewerPair])

  const interestTags = (member.topInterests ?? []).slice(0, 3)
  const canExpand = !isCurrentUser
  const panelId = `tablemate-roster-panel-${member.userId}`
  const faceAriaLabel = [
    name,
    archetypeName,
    metaLine,
    chemistryWord ? `默契：${chemistryWord}` : '',
    expanded ? '收起桌友详情' : '展开桌友详情',
  ]
    .filter(Boolean)
    .join('，')

  return (
    <View
      id={`tablemate-roster-${member.userId}`}
      className={[
        'tablemate-roster-card',
        expanded ? 'tablemate-roster-card--open' : '',
        reduceMotion ? 'tablemate-roster-card--reduce-motion' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={accent ? { borderColor: accent.borderColor } : undefined}
      role='listitem'
    >
      <View
        className='tablemate-roster-card__face'
        hoverClass={canExpand ? 'tablemate-roster-card__face--pressed' : 'none'}
        hoverStayTime={100}
        role={canExpand ? 'button' : undefined}
        aria-expanded={canExpand ? expanded : undefined}
        aria-controls={canExpand ? panelId : undefined}
        aria-label={canExpand ? faceAriaLabel : undefined}
        onClick={
          canExpand
            ? () => {
                haptics('light')
                onToggle()
              }
            : undefined
        }
      >
        <View
          className={['tablemate-roster-card__art', usingAvatar ? 'tablemate-roster-card__art--avatar' : '']
            .filter(Boolean)
            .join(' ')}
          style={accent ? { background: `linear-gradient(135deg, ${accent.artStart}, ${accent.artEnd})` } : undefined}
        >
          {showPlaceholder ? (
            <MissingArchetypePlaceholder size={104} />
          ) : (
            <>
              {showSkeleton ? <View className='tablemate-roster-card__skeleton' aria-hidden='true' /> : null}
              <Image
                className={['tablemate-roster-card__photo', showSkeleton ? 'tablemate-roster-card__photo--loading' : '']
                  .filter(Boolean)
                  .join(' ')}
                src={assetUrl ?? ''}
                mode={usingAvatar ? 'aspectFill' : 'aspectFit'}
                lazyLoad
                onError={handleImageError}
                onLoad={() => setImageLoaded(true)}
                aria-hidden='true'
              />
            </>
          )}
        </View>

        <View className='tablemate-roster-card__content'>
          <View className='tablemate-roster-card__name-row'>
            <Text className='tablemate-roster-card__name' numberOfLines={1}>
              {name}
            </Text>
            {isCurrentUser ? (
              <View className='tablemate-roster-card__you'>
                <Text className='tablemate-roster-card__you-text'>我</Text>
              </View>
            ) : null}
          </View>
          {archetypeName ? (
            <Text className='tablemate-roster-card__archetype' style={{ color: archetypeTextColor }} numberOfLines={1}>
              {archetypeName}
            </Text>
          ) : null}
          {metaLine ? (
            <Text className='tablemate-roster-card__meta' numberOfLines={1}>
              {metaLine}
            </Text>
          ) : null}
          <View className='tablemate-roster-card__foot'>
            {chemistryWord ? (
              <View
                className={[
                  'tablemate-roster-card__chemistry',
                  chemistryTier ? `tablemate-roster-card__chemistry--${chemistryTier}` : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {chemistryTier ? (
                  <JoyJoinIcon
                    emoji={CHEMISTRY_TIER_EMOJI[chemistryTier].emoji}
                    tier='chemistry'
                    size={16}
                    className='tablemate-roster-card__chemistry-icon'
                  />
                ) : null}
                <Text className='tablemate-roster-card__chemistry-text'>{chemistryWord}</Text>
              </View>
            ) : (
              <View className='tablemate-roster-card__chemistry-space' />
            )}
            {/* The control that opened the card is the control that closes it,
                in the same position. No second 收起 button at the panel foot. */}
            {canExpand ? (
              <Text className='tablemate-roster-card__hint'>{expanded ? '收起' : '展开查看 ›'}</Text>
            ) : null}
          </View>
        </View>
      </View>

      {canExpand ? (
        <View
          id={panelId}
          className={['tablemate-roster-card__panel', expanded ? 'tablemate-roster-card__panel--open' : '']
            .filter(Boolean)
            .join(' ')}
          aria-hidden={!expanded}
        >
          <View className='tablemate-roster-card__panel-inner'>
            <View className='tablemate-roster-card__panel-head'>
              <Text className='tablemate-roster-card__panel-title'>你们的合拍点</Text>
            </View>

            {connectionPoints.length > 0 ? (
              <View className='tablemate-roster-card__points'>
                {connectionPoints.map((point, index) => (
                  <View key={`${point.text}-${index}`} className='tablemate-roster-card__point'>
                    <View
                      className={[
                        'tablemate-roster-card__point-dot',
                        point.rarity ? `tablemate-roster-card__point-dot--${point.rarity}` : '',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      aria-hidden='true'
                    />
                    <Text className='tablemate-roster-card__point-text'>{point.text}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text className='tablemate-roster-card__empty'>这次没找到合拍点</Text>
            )}

            {interestTags.length > 0 ? (
              <View className='tablemate-roster-card__interests'>
                <Text className='tablemate-roster-card__interests-label'>TA 的兴趣</Text>
                <View className='tablemate-roster-card__tags'>
                  {interestTags.map((interest) => (
                    <Text key={interest} className='tablemate-roster-card__tag' numberOfLines={1}>
                      {interest}
                    </Text>
                  ))}
                </View>
              </View>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  )
}

export default memo(TablemateRosterCard)
