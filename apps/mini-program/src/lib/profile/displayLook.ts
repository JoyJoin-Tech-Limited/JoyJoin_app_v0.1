import {
  getPixelAvatarApprovedStarterLookUrl,
  getPixelAvatarBodyUrl,
  normalizePixelArchetypeId,
} from './pixelAvatarAssets'

/**
 * 全站唯一形象口径（2026-12-02）。
 *
 * 换装功能下线后，一个原型只出一张设计好的静态形象：排桌、集结房间、桌友卡、
 * 「我的」hero 和局后回望都渲染它。用户身上穿什么不再影响任何屏幕——这正是
 * 「同一个人在两个页面长得不一样」的根因。
 *
 * 不要在调用方再传 outfit / equipment：需要换装的那一页（我的形象）已经删除。
 * 新增表面一律调用 `resolveDisplayLook`，或直接渲染 `PixelAvatarComposite`。
 */
export interface DisplayLook {
  /** 调用方传入的原始值（用于无障碍文案里提示已回退）。 */
  requestedArchetypeId: string
  /** 归一化后的原型 id，保证一定有对应形象。 */
  archetypeId: string
  /** 主图：该原型的设计形象（整装扁平图）。 */
  imageUrl: string
  /** 主图加载失败时的裸底模，再失败则走占位图。 */
  fallbackUrl: string
}

export function resolveDisplayLook(archetypeId?: string | null): DisplayLook {
  const requestedArchetypeId = typeof archetypeId === 'string' ? archetypeId : ''
  const safeArchetypeId = normalizePixelArchetypeId(archetypeId)
  const fallbackUrl = getPixelAvatarBodyUrl(safeArchetypeId)
  return {
    requestedArchetypeId,
    archetypeId: safeArchetypeId,
    imageUrl: getPixelAvatarApprovedStarterLookUrl(safeArchetypeId) ?? fallbackUrl,
    fallbackUrl,
  }
}
