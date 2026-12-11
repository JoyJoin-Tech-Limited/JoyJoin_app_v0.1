import { useState } from 'react'
import { View, Text, ScrollView, Image } from '@tarojs/components'
import Button from '../../../components/ui/Button'
import XiaoyueInlineError from '../../../components/mascot/XiaoyueInlineError'
import {
  getIntroStaticAsset,
  getIntroStaticFallbackAsset,
  ASSET_BASE_WEBP_LOCAL,
  ARCHETYPE_ASSET_MAP,
} from './visuals'

// Lead with fox/owl — corgi double-casts as the hero mascot 200rpx above,
// which blurred "mascot vs archetype" for first-time users (2026-09-02 audit).
// Restored 2026-11-30: the icon row was dropped from the JSX in c5f3fa573
// while its SCSS stayed behind, leaving the tease card copy-only and the
// archetype row orphaned.
const TEASE_ARCHETYPE_IDS = [
  'fox',
  'owl',
  'hamster_praise',
  'rooster',
  'dolphin_calm',
  'spider',
  'corgi',
  'koala',
  'octopus',
  'elephant',
  'turtle',
  'cat',
] as const

/** Single source for the duration promise in the intro title. The 2026-10-09
 *  reason for hoisting it (a second copy inside the first trust point) is gone:
 *  the trust block no longer restates the duration. */
const INTRO_DURATION_COPY = '约 3 分钟'

/** The only two pre-start reassurances — one claim, one support (2026-12-11).
 *  Both describe verified behaviour, not marketing: guest mode keeps the whole
 *  test open (`app.ts`), and an incomplete session resumes on both the
 *  anonymous snapshot path and the logged-in `/api/assessment/v4/start` path.
 *  Never claim where progress is stored — for guests it is device-bound. */
const INTRO_TRUST_CLAIM = '不用登录，也能先答完'
const INTRO_TRUST_SUPPORT = '中途退出，回来能接着答'

interface PersonalityTestIntroProps {
  isPageExiting: boolean
  isDegradation: boolean
  isSubmitting: boolean
  error: string
  hasStoredIncompleteSession: boolean
  introImgError: boolean
  introImgLoaded: boolean
  introReducedMotion: boolean
  onStart: () => void
  onIntroImgLoad: () => void
  onIntroImgError: () => void
}

export default function PersonalityTestIntro({
  isPageExiting,
  isDegradation,
  isSubmitting,
  error,
  hasStoredIncompleteSession,
  introImgError,
  introImgLoaded,
  introReducedMotion,
  onStart,
  onIntroImgLoad,
  onIntroImgError,
}: PersonalityTestIntroProps) {
  const pageClassName = [
    'personality-test',
    'personality-test--intro',
    isPageExiting ? 'personality-test--exiting' : '',
    isDegradation ? 'personality-test--low-end' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const introCoachLine = hasStoredIncompleteSession
    ? '进度还在，继续答几分钟就能完成'
    : '没有标准答案，凭直觉选就好。我会帮你整理出最真实的那一面。'
  // Bundled tease icons that failed on device swap to their CDN twin
  // (2026-09-07: packOptions upload filtering left empty circles).
  const [cdnFallbackIds, setCdnFallbackIds] = useState<ReadonlySet<string>>(new Set())
  const introPrimaryLabel = isSubmitting
    ? '准备中…'
    : error
      ? '重试'
      : hasStoredIncompleteSession
        ? '继续测试'
        : '开始测试'

  return (
    <View className={pageClassName}>
      {/* Inner scroll port: the intro is designed to fit one viewport; the
          ScrollView stays as a safety port for shorter screens. */}
      <ScrollView
        className='personality-test__intro-shell'
        scrollY
        enhanced
        showScrollbar={false}
      >
        <View className='personality-test__intro-content'>
          <View className='personality-test__stage personality-test__stage--1'>
            <Text className='personality-test__eyebrow'>
              <Text className='personality-test__eyebrow-en'>JoyJoin</Text>
              <Text> · 氛围测试</Text>
            </Text>
            <Text className='personality-test__intro-title'>{`${INTRO_DURATION_COPY}，读懂你的`}</Text>
            <Text className='personality-test__intro-title personality-test__intro-title--accent'>聚会气场</Text>
            <Text className='personality-test__intro-subtitle'>
              答完这几题，悦仔会为你攒一张入场卡
            </Text>
          </View>

          <View className='personality-test__intro-hero personality-test__stage personality-test__stage--2'>
            <View className='personality-test__intro-hero-visual'>
              <View className='personality-test__intro-hero-halo' />
              <View className='personality-test__intro-mascot'>
                {!introImgLoaded && (
                  <View className='personality-test__intro-mascot-placeholder' />
                )}
                <Image
                  src={introReducedMotion || introImgError ? getIntroStaticFallbackAsset() : getIntroStaticAsset()}
                  mode='aspectFit'
                  className={`personality-test__intro-mascot-img${introImgLoaded ? ' personality-test__intro-mascot-img--loaded' : ''}`}
                  aria-hidden='true'
                  lazyLoad={false}
                  onLoad={onIntroImgLoad}
                  onError={onIntroImgError}
                />
              </View>
            </View>

            <View className='personality-test__intro-bubble'>
              <Text className='personality-test__intro-bubble-text'>{introCoachLine}</Text>
            </View>
          </View>

          {/* One claim + one support line — no heading, no numerals, no dots,
              no hairlines (2026-12-11). The old 「开始前，三件事」 list cost
              ~390rpx and its four equal-weight pieces competed with the hero
              card, which is meant to be the page's only visual peak. */}
          <View className='personality-test__intro-trust personality-test__stage personality-test__stage--3'>
            <Text className='personality-test__intro-trust-claim'>{INTRO_TRUST_CLAIM}</Text>
            <Text className='personality-test__intro-trust-support'>{INTRO_TRUST_SUPPORT}</Text>
          </View>

          <View className='personality-test__intro-tease personality-test__stage personality-test__stage--4'>
            <Text className='personality-test__intro-tease-title'>完成后，你会拿到自己的入场卡</Text>
            <Text className='personality-test__intro-tease-subtitle'>
              不贴标签，帮你看清自己，再去找合得来的人
            </Text>
            <View className='personality-test__intro-tease-icons' aria-hidden='true'>
              {TEASE_ARCHETYPE_IDS.map((id) => (
                <View key={id} className='personality-test__intro-tease-icon'>
                  <Image
                    src={
                      cdnFallbackIds.has(id)
                        ? ARCHETYPE_ASSET_MAP[id]?.webp
                        : `${ASSET_BASE_WEBP_LOCAL}/archetype-${id}.webp`
                    }
                    mode='aspectFit'
                    className='personality-test__intro-tease-icon-img'
                    lazyLoad={false}
                    onError={() =>
                      setCdnFallbackIds((prev) =>
                        prev.has(id) ? prev : new Set(prev).add(id),
                      )
                    }
                  />
                </View>
              ))}
            </View>
            <Text className='personality-test__intro-tease-line'>
              12 种聚会气场，答完就知道你是哪一种
            </Text>
          </View>
        </View>
      </ScrollView>

      <View className='personality-test__intro-footer'>
        {error ? <XiaoyueInlineError className='personality-test__error--footer' message={error} /> : null}
        <Button
          variant='brand'
          className='personality-test__start-btn'
          onClick={onStart}
          disabled={isSubmitting}
          loading={isSubmitting}
          hoverClass='personality-test__start-btn--hover'
        >
          {introPrimaryLabel}
        </Button>
      </View>
    </View>
  )
}
