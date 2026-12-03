/**
 * Profile Tagline Rule Templates
 * 入场卡「悦仔的观察」规则兜底模板库（entry-card-insight-v2, AC-05/AC-12）
 *
 * Deterministic template library for the profile tagline v2 pipeline:
 *  - Observation lines cite the user's REAL interest labels via slots; with
 *    zero interest selections they degrade to an archetype-level line
 *    (AC-13), so the observation row always renders when any signal exists.
 *  - Inference/reveal fallback templates (12 archetypes × 3 slotted + 1
 *    slot-free safety net each) activate only when the LLM line is unusable.
 *    The slot-free net guarantees ≥2 lines (observation + inference) even
 *    when every citable slot is empty (AC-05).
 *
 * Slot-fill rules (AC-05 行丢弃可测规则):
 *  - a required slot whose value is missing/empty → template fails → caller
 *    drops the line;
 *  - rendered text < MIN_TAGLINE_LINE_CHARS → dropped.
 *
 * Copy governance (AC-12 / SEC-02): no emoji, no review-blocked vocabulary
 * (匹配/社交/灵魂/撮合/AI — see `./terms`). `renderRuleTemplate` additionally
 * re-scans the rendered text so a slot value can never smuggle blocked vocab
 * into visible copy. The unit test `profileTaglineRuleTemplates.test.ts`
 * scans every raw template for both rules.
 */

import { findReviewBlockedVocab } from './terms.js';

/** AC-05: a rendered line shorter than this is dropped. */
export const MIN_TAGLINE_LINE_CHARS = 12;
/** LLM/template lines longer than this are rejected as low quality. */
export const MAX_TAGLINE_LINE_CHARS = 80;
/** Answer slot text is truncated to this length so pills/lines stay compact. */
export const MAX_ANSWER_SLOT_CHARS = 12;

/**
 * Slot values available to templates. Every value is a REAL user signal —
 * interest labels from user_interests selections/topPriorities, or the
 * recovered answer text from assessment_answers. Templates must never
 * invent text for a slot.
 */
export interface TaglineTemplateSlots {
  /** Top selection label (highest heat). */
  interest?: string;
  /** Second selection label. */
  interest2?: string;
  /** Top topPriorities label. */
  priority?: string;
  /** Recovered answer text of the top-ranked Q&A pair (sanitized). */
  answer?: string;
}

export type RuleTemplateRole = 'inference' | 'reveal';
export type TaglineTemplateRole = 'observation' | RuleTemplateRole;

export interface RuleTemplate {
  role: TaglineTemplateRole;
  /**
   * Template text with `{slot}` markers. Invariant (test-enforced): every
   * `{slot}` marker present in `text` is listed in `requiredSlots`.
   */
  text: string;
  requiredSlots: Array<keyof TaglineTemplateSlots>;
}

/**
 * Trim + truncate a raw slot value. Returns undefined when empty so the
 * caller treats the slot as missing (template fails → line dropped).
 */
export function sanitizeSlotValue(
  raw: string | null | undefined,
  maxChars: number = MAX_ANSWER_SLOT_CHARS,
): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return trimmed.length > maxChars ? `${trimmed.slice(0, maxChars)}…` : trimmed;
}

const SLOT_MARKER_RE = /\{(interest|interest2|priority|answer)\}/g;

/**
 * Render a template against the available slots.
 * Returns null (caller drops the line) when:
 *  - any required slot value is missing/empty,
 *  - an unfilled slot marker survives,
 *  - the rendered text is shorter than MIN_TAGLINE_LINE_CHARS, or
 *  - the rendered text hits review-blocked vocabulary (defense-in-depth).
 */
export function renderRuleTemplate(
  template: RuleTemplate,
  slots: TaglineTemplateSlots,
): string | null {
  let text = template.text;
  for (const slot of template.requiredSlots) {
    const value = slots[slot]?.trim();
    if (!value) return null;
    text = text.split(`{${slot}}`).join(value);
  }
  SLOT_MARKER_RE.lastIndex = 0;
  if (SLOT_MARKER_RE.test(text)) return null;
  const finalText = text.trim();
  if (finalText.length < MIN_TAGLINE_LINE_CHARS) return null;
  if (findReviewBlockedVocab(finalText)) return null;
  return finalText;
}

// ─── Observation templates (确定性，引用真实兴趣 label) ───────────────────────
// Ordered: the renderer tries them in sequence and takes the first whose
// required slots are all filled. The archetype-level map below is the
// zero-interest degradation path (AC-13).

export const OBSERVATION_INTEREST_TEMPLATES: RuleTemplate[] = [
  {
    role: 'observation',
    text: '{interest}和{interest2}最近常点这些',
    requiredSlots: ['interest', 'interest2'],
  },
  {
    role: 'observation',
    text: '你最近点得最勤的是{interest}',
    requiredSlots: ['interest'],
  },
];

/**
 * Archetype-level observation lines — zero-interest degradation (AC-13).
 * Slot-free so the observation row always renders when an archetype exists.
 */
export const ARCHETYPE_OBSERVATION_LINES: Record<string, string> = {
  corgi: '你一到场子，气氛就会热起来',
  rooster: '别人情绪一落，你会先接一句',
  hamster_praise: '你夸人时，对方会觉得自己被看见',
  fox: '你先看一圈，再挑个没人想到的角度',
  dolphin_calm: '你在的地方，紧绷的气氛会松下来',
  spider: '你会顺手把两个陌生人介绍到一起',
  koala: '你在场，别人就愿意说真话',
  octopus: '你总能把话题带到意想不到的地方',
  owl: '你的问题常让人第一次认真想一件事',
  elephant: '节奏再快，你都是稳住场子的人',
  turtle: '你慢热，但每一步都让人踏实',
  cat: '你安静，但记住的细节比谁都多',
};

// ─── Inference / reveal rule-fallback templates ─────────────────────────────
// 12 archetypes × 4 templates: two slotted inference ({interest} / {answer}),
// one slotted reveal ({priority}), one slot-free inference safety net.
// Slots only ever carry the user's real labels / answer text (AC-05).

export const ARCHETYPE_RULE_TEMPLATES: Record<string, RuleTemplate[]> = {
  corgi: [
    { role: 'inference', text: '聊到{interest}你会先亮起来，桌上也跟着热', requiredSlots: ['interest'] },
    { role: 'inference', text: '你说过「{answer}」热场你先伸手', requiredSlots: ['answer'] },
    { role: 'reveal', text: '你把{priority}标成最在意，想找能一起疯的人', requiredSlots: ['priority'] },
    { role: 'inference', text: '冷场三秒你就坐不住，总会先接话', requiredSlots: [] },
  ],
  rooster: [
    { role: 'inference', text: '说到{interest}你会提高音量，旁边也跟着热', requiredSlots: ['interest'] },
    { role: 'inference', text: '你说过「{answer}」桌上冷了你先接话', requiredSlots: ['answer'] },
    { role: 'reveal', text: '你把{priority}放在第一位，想找接得住你热度的人', requiredSlots: ['priority'] },
    { role: 'inference', text: '群里一冷你常是先发消息的人', requiredSlots: [] },
  ],
  hamster_praise: [
    { role: 'inference', text: '聊到{interest}你会先问别人怎么看，再慢慢说自己', requiredSlots: ['interest'] },
    { role: 'inference', text: '你说过「{answer}」别人随口的话你也记得', requiredSlots: ['answer'] },
    { role: 'reveal', text: '最看重{priority}最怕有人被晾在一边', requiredSlots: ['priority'] },
    { role: 'inference', text: '你夸人能夸到细节，对方会记住', requiredSlots: [] },
  ],
  fox: [
    { role: 'inference', text: '聊到{interest}你话会变多，角度也新', requiredSlots: ['interest'] },
    { role: 'inference', text: '你说过「{answer}」先看清楚再决定往哪走', requiredSlots: ['answer'] },
    { role: 'reveal', text: '你把{priority}标成最在意，想真的聊到点子上', requiredSlots: ['priority'] },
    { role: 'inference', text: '进新局你会先扫一圈，再决定找谁聊', requiredSlots: [] },
  ],
  dolphin_calm: [
    { role: 'inference', text: '你喜欢{interest}这种能沉下来的事，节奏是自己的', requiredSlots: ['interest'] },
    { role: 'inference', text: '你说过「{answer}」你不抢话但开口有人听', requiredSlots: ['answer'] },
    { role: 'reveal', text: '你把{priority}放在第一位，要的是不慌不忙的相处', requiredSlots: ['priority'] },
    { role: 'inference', text: '别人抢着说，你总会先听完再开口', requiredSlots: [] },
  ],
  spider: [
    { role: 'inference', text: '{interest}这种局一坐下就能聊开', requiredSlots: ['interest'] },
    { role: 'inference', text: '你说过「{answer}」你像带着一张人脉地图', requiredSlots: ['answer'] },
    { role: 'reveal', text: '最看重{priority}喜欢把人凑到一桌', requiredSlots: ['priority'] },
    { role: 'inference', text: '桌上两个陌生人因为你一句话聊上', requiredSlots: [] },
  ],
  koala: [
    { role: 'inference', text: '你在{interest}里更愿意慢慢聊下去', requiredSlots: ['interest'] },
    { role: 'inference', text: '你说过「{answer}」安全感是你先听完再说', requiredSlots: ['answer'] },
    { role: 'reveal', text: '你把{priority}标成最在意，想要几个聊得深的人', requiredSlots: ['priority'] },
    { role: 'inference', text: '饭局后半场，别人会主动坐到你旁边', requiredSlots: [] },
  ],
  octopus: [
    { role: 'inference', text: '一聊{interest}你的点子就停不下来', requiredSlots: ['interest'] },
    { role: 'inference', text: '你说过「{answer}」别人想第一层你已到第三层', requiredSlots: ['answer'] },
    { role: 'reveal', text: '你把{priority}放在第一位，想找懂你脑回路的人', requiredSlots: ['priority'] },
    { role: 'inference', text: '普通话题到你嘴里，也会拐个弯', requiredSlots: [] },
  ],
  owl: [
    { role: 'inference', text: '你对{interest}会一直追问下去', requiredSlots: ['interest'] },
    { role: 'inference', text: '你说过「{answer}」你的问题常让人想很久', requiredSlots: ['answer'] },
    { role: 'reveal', text: '最看重{priority}遇事总想弄明白原因', requiredSlots: ['priority'] },
    { role: 'inference', text: '你不满足寒暄，三句话内会问真问题', requiredSlots: [] },
  ],
  elephant: [
    { role: 'inference', text: '聊到{interest}你会认真，约好的事一定在', requiredSlots: ['interest'] },
    { role: 'inference', text: '你说过「{answer}」你不轻易许诺但说了就做到', requiredSlots: ['answer'] },
    { role: 'reveal', text: '你把{priority}标成最在意，图的是一份踏实', requiredSlots: ['priority'] },
    { role: 'inference', text: '局面再乱，大家也会先看你的反应', requiredSlots: [] },
  ],
  turtle: [
    { role: 'inference', text: '你对{interest}是慢热型的认真，开始了就不换', requiredSlots: ['interest'] },
    { role: 'inference', text: '你说过「{answer}」你话不多但每句都想过', requiredSlots: ['answer'] },
    { role: 'reveal', text: '你把{priority}放在第一位，要的是经得起时间的关系', requiredSlots: ['priority'] },
    { role: 'inference', text: '第一次见面你话少，散场时别人记住你', requiredSlots: [] },
  ],
  cat: [
    { role: 'inference', text: '提到{interest}你才打开话匣子，平时多旁观', requiredSlots: ['interest'] },
    { role: 'inference', text: '你说过「{answer}」你不说话但把每个人看在眼里', requiredSlots: ['answer'] },
    { role: 'reveal', text: '最看重{priority}要的是被几个人看懂', requiredSlots: ['priority'] },
    { role: 'inference', text: '你不抢风头，但随口一句常常最准', requiredSlots: [] },
  ],
};
