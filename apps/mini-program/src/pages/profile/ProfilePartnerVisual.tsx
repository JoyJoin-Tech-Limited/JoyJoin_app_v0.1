import { Image, View } from '@tarojs/components'
import { useState } from 'react'
import ArchetypeHead from '../../components/mascot/ArchetypeHead'
import PixelAvatarComposite from '../../components/profile/PixelAvatarComposite'
import { ARCHETYPE_ASSET_MAP } from '../../lib/utils/archetypeAssets'
import { localAsset } from '../../lib/utils/cdnAssets'

// Extracted from index.tsx (craft pass 2026-10-24): partner visual.
// Page-size discipline (harness 1800-line blocker). NO SCSS import here by
// design — every profile-page__* rule compiles into the owning page's WXSS
// (subpackage style-splitting rule, same pattern as GuidanceTipCard;
// verify-subpackage-styles gate).
// 2026-12-02: the equipment dock (and its slot artwork) was removed with the
// wardrobe; the pixel branch now renders the archetype's one designed look.

export default function ProfilePartnerVisual({
  archetype,
  archetypeName,
  displayName,
  pixelEnabled,
}: {
  archetype: string | null
  archetypeName: string | null
  displayName: string
  pixelEnabled: boolean
}) {
  const asset = archetype ? ARCHETYPE_ASSET_MAP[archetype] : undefined
  const [sourceKind, setSourceKind] = useState<'webp' | 'png' | 'fallback'>('webp')

  if (pixelEnabled && archetype) {
    return (
      <View className='profile-page__partner-pixel'>
        <PixelAvatarComposite
          archetypeId={archetype}
          variant='compact'
          className='profile-page__partner-pixel-composite'
        />
      </View>
    )
  }

  if (!asset || sourceKind === 'fallback') {
    return (
      <View
        className='profile-page__partner-fallback'
        role='img'
        aria-label={archetypeName ? `${archetypeName}伙伴形象` : `${displayName}的伙伴形象待解锁`}
      >
        <ArchetypeHead archetype={archetype} size={176} fallbackText={displayName} />
      </View>
    )
  }

  return (
    <Image
      className='profile-page__partner-image'
      src={sourceKind === 'webp' ? asset.webp : asset.png}
      mode='aspectFit'
      lazyLoad={false}
      aria-label={archetypeName ? `${archetypeName}伙伴形象` : '伙伴形象'}
      onError={() => setSourceKind(sourceKind === 'webp' ? 'png' : 'fallback')}
    />
  )
}
