import { formatHSLAsRGBA, getArchetypeHSL, getContrastSafeArchetypeColor } from '@shared/archetypeColors'
import { archetypeRegistry, type ArchetypeRecord } from '@shared/personality/archetypeRegistry'
import { cdnAsset } from '../../../lib/utils/cdnAssets'
import { ARCHETYPE_ASSET_MAP } from '../../../lib/utils/archetypeAssets'

export type {
  LegacyXiaoyueMood,
  XiaoyueExpressionId,
  XiaoyueMood,
} from '../../../lib/mascot/xiaoyueExpressions'
export {
  getXiaoyueAsset,
  getXiaoyueExpressionAsset,
  LEGACY_MOOD_TO_EXPRESSION,
  PERSONALITY_TEST_XIAOYUE_EXPRESSION,
  PERSONALITY_TEST_QUESTION_EXPRESSION,
  XIAOYUE_ASSET_BY_EXPRESSION,
} from '../../../lib/mascot/xiaoyueExpressions'
export {
  ARCHETYPE_ASSET_MAP,
  ASSET_BASE_PNG,
  ASSET_BASE_SPRITESHEET_LOCAL,
  ASSET_BASE_WEBP,
  ASSET_BASE_WEBP_LOCAL,
  getAllArchetypeAssetUrls,
  getArchetypeSpritesheetCdnPath,
  getArchetypeSpritesheetLocalPath,
  getArchetypeSpritesheetUrl,
  type ArchetypeAssetPaths,
} from '../../../lib/utils/archetypeAssets'

const ARCHETYPE_SUMMARIES: Record<string, string> = {
  corgi: '冷场的时候，你会先开口。',
  rooster: '有人没说完，你会接一句。',
  hamster_praise: '别人一笔带过、其实在意的地方，你会专门提一句。',
  fox: '没走过的巷子、没试过的店，你会想去看看。',
  dolphin_calm: '别人急起来的时候，你说话还是原来的速度。',
  spider: '谁和谁熟、谁和谁别扭，你坐一会儿就看出来。',
  koala: '你不急着给办法，会先让别人把话说完。',
  octopus: '你接话会跳到别处，过两分钟又绕回原点。',
  owl: '听到结论，你会先问它怎么来的。',
  elephant: '场面一乱，大家会先看向你。',
  turtle: '新场合里，你习惯先看一圈再坐下。',
  cat: '你到了，先不出声，找到舒服的位置再开口。',
}

function withAlpha(archetype: string | null | undefined, alpha: number): string {
  const hsl = getArchetypeHSL(archetype)
  // WXSS does not support the `hsla()` functional notation. Emit
  // `rgba(...)` so alpha surfaces render correctly in WeChat.
  return formatHSLAsRGBA(hsl, alpha)
}

export interface ArchetypeVisual {
  name: string
  asset: string
  assetPng: string
  accent: string
  /** Contrast-safe variant of `accent` for text on light backgrounds. */
  accentText: string
  accentSoft: string
  accentBorder: string
  accentGlow: string
  accentSurface: string
  accentStrong: string
  summary: string
  nickname: string
  tagline: string
  description: string
  epicDescription: string
  styleQuote: string
  coreContribution: string
  traits: string[]
  hiddenStrength: string
  counterIntuitive: string
  rarityPercentage: number | null
  record?: ArchetypeRecord
}

/** High-resolution static mascot images (480×480px) for non-animated display. */
const STATIC_MASCOT_BASE = cdnAsset('/assets/personality/xiaoyue')

export function getIntroStaticAsset(): string {
  return `${STATIC_MASCOT_BASE}/xiaoyue-intro-animated.webp`
}

export function getIntroStaticFallbackAsset(): string {
  return `${STATIC_MASCOT_BASE}/xiaoyue-intro-static.webp`
}

export function getArchetypeVisual(archetype: string | null | undefined): ArchetypeVisual {
  const record = archetype ? archetypeRegistry[archetype] : undefined
  const accent = formatHSLAsRGBA(getArchetypeHSL(archetype), 1)
  const fallbackSummary = archetype ? ARCHETYPE_SUMMARIES[archetype] : undefined

  return {
    name: record?.name ?? archetype ?? '神秘原型',
    asset: archetype ? ARCHETYPE_ASSET_MAP[archetype]?.webp ?? '' : '',
    assetPng: archetype ? ARCHETYPE_ASSET_MAP[archetype]?.png ?? '' : '',
    accent,
    accentText: getContrastSafeArchetypeColor(archetype),
    accentSoft: withAlpha(archetype, 0.12),
    accentBorder: withAlpha(archetype, 0.22),
    accentGlow: withAlpha(archetype, 0.26),
    accentSurface: `linear-gradient(145deg, ${withAlpha(archetype, 0.24)} 0%, rgba(255, 255, 255, 0.96) 82%)`,
    accentStrong: withAlpha(archetype, 0.86),
    summary: fallbackSummary ?? record?.narrative.description ?? '你的氛围已经有了清晰的轮廓。',
    nickname: record?.narrative.nickname ?? '',
    tagline: record?.narrative.tagline ?? '',
    description: record?.narrative.description ?? fallbackSummary ?? '你的氛围已经有了清晰的轮廓。',
    epicDescription: record?.narrative.epicDescription ?? '',
    styleQuote: record?.narrative.styleQuote ?? '',
    coreContribution: record?.narrative.coreContributions ?? '',
    traits: Array.isArray(record?.narrative.traits) ? record.narrative.traits : [],
    hiddenStrength: record?.insights.hiddenStrength ?? '',
    counterIntuitive: record?.insights.counterIntuitive ?? '',
    rarityPercentage: typeof record?.insights.rarityPercentage === 'number' ? record.insights.rarityPercentage : null,
    record,
  }
}
