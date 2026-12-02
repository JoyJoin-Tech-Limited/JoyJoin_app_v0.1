import { Image, Text, View } from '@tarojs/components'
import { useEffect, useState } from 'react'
import { ARCHETYPE_BY_ID } from '@shared/personality/archetypeNames'
import { resolveDisplayLook } from '../../lib/profile/displayLook'
import AvatarPlaceholder from './AvatarPlaceholder'
import './PixelAvatarComposite.scss'

/**
 * The single avatar surface for every non-wardrobe context: matchmaking decks,
 * the gathering room, tablemate sheets, the profile hero and the group memory.
 *
 * 2026-12-02 — wardrobe removal. This component used to composite the viewer's
 * equipped `outfit` over the archetype body (and could swap to the approved
 * full-starter art when the set was intact). Equipment is no longer rendered
 * anywhere: every surface shows the archetype's one designed look, so a user
 * cannot appear differently on two screens. `resolveDisplayLook` owns that
 * decision; do not reintroduce outfit/item props here.
 */
export interface PixelAvatarCompositeProps {
  archetypeId: string
  variant?: 'compact' | 'full'
  className?: string
}

export function PixelAvatarComposite({
  archetypeId,
  variant = 'full',
  className = '',
}: PixelAvatarCompositeProps) {
  const look = resolveDisplayLook(archetypeId)
  const [bodySource, setBodySource] = useState<'primary' | 'base' | 'placeholder'>('primary')

  const archetypeName = ARCHETYPE_BY_ID[look.archetypeId]?.nameCn ?? '我的伙伴'
  const fallbackCopy = look.archetypeId === look.requestedArchetypeId ? '' : '，已使用默认形象'
  const accessibleLabel = `${archetypeName}像素形象；基础背心和安全短裤固定保留${fallbackCopy}`
  const bodyFallbackAccessibleLabel = `${archetypeName}像素形象；原始图片未加载，已显示不可脱基础背心和安全短裤的安全替代形象${fallbackCopy}`

  const renderedBodyUrl = bodySource === 'base' ? look.fallbackUrl : look.imageUrl

  useEffect(() => {
    setBodySource('primary')
  }, [look.imageUrl])

  if (bodySource === 'placeholder') {
    return (
      <View
        className={`pixel-avatar-composite pixel-avatar-composite--${variant} ${className}`.trim()}
        data-permanent-underwear='true'
      >
        <View
          className='pixel-avatar-composite__canvas'
          data-permanent-underwear='true'
          role='img'
          aria-label={bodyFallbackAccessibleLabel}
        >
          <View className='pixel-avatar-composite__fallback-shell' aria-hidden='true'>
            <AvatarPlaceholder
              className='pixel-avatar-composite__fallback'
            />
          </View>
          <Text className='pixel-avatar-composite__accessible-copy'>{bodyFallbackAccessibleLabel}</Text>
        </View>
        <View
          className='pixel-avatar-composite__asset-warning'
          onClick={() => setBodySource('primary')}
          role='button'
          aria-label='重新加载形象图片'
          hoverClass='pixel-avatar-composite__asset-warning--pressed'
        ><Text>形象图未加载 · 重试</Text></View>
      </View>
    )
  }

  return (
    <View
      className={`pixel-avatar-composite pixel-avatar-composite--${variant} ${className}`.trim()}
      data-permanent-underwear='true'
    >
      <View
        className='pixel-avatar-composite__canvas'
        data-permanent-underwear='true'
        role='img'
        aria-label={accessibleLabel}
      >
        <View
          className='pixel-avatar-composite__scene'
          aria-hidden='true'
        >
          <Image
            className='pixel-avatar-composite__body pixel-avatar-composite__body--approved-starter'
            src={renderedBodyUrl}
            mode='scaleToFill'
            lazyLoad={false}
            onError={() => {
              console.error({
                type: 'avatar_asset_error',
                src: renderedBodyUrl,
              })
              setBodySource((current) => (
                current === 'primary' && renderedBodyUrl !== look.fallbackUrl
                  ? 'base'
                  : 'placeholder'
              ))
            }}
          />
        </View>

        <Text className='pixel-avatar-composite__accessible-copy'>{accessibleLabel}</Text>
      </View>
    </View>
  )
}

export default PixelAvatarComposite
