/**
 * Evidence-triggered clarifying question for profession capture (2026-12-01).
 *
 * The pre-existing `generateClarifyingQuestion` / `reactionHint` fires on
 * *uncertainty* (`confidence < 0.85 && source === 'ai'`), while
 * `findExactOccupationId` never guesses on ambiguity. Those are two different
 * philosophies sharing one result card. This module implements the third and
 * only one the UI can honestly render: **ask when we heard a role word, not
 * when we feel unsure**.
 *
 *   domain/function word recognised → ask a closed 3-choice question
 *   pure company name              → never ask; industry only, role stays verbatim
 *   nothing recognisable           → never ask
 *
 * Deterministic, no LLM, no network. Candidates are curated catalogue entries
 * (displayName / synonyms), keyword hits are down-weighted and filtered so a
 * generic word like 「工程师」 cannot fabricate a shortlist.
 */

import { OCCUPATIONS } from '@shared/occupations';
import type { ProfessionAsk, ProfessionAskCandidate } from '@shared/api';

/** Wire shape lives in `@shared/api` (occupation) so server and client cannot drift. */
export type { ProfessionAsk, ProfessionAskCandidate } from '@shared/api';

export const PROFESSION_ASK_QUESTION = '你说的是哪一种？';
export const PROFESSION_ASK_MAX_CANDIDATES = 3;

/** Company / brand names that name an employer, not a role. */
const COMPANY_TERMS: readonly string[] = [
  '大疆',
  'dji',
  '字节跳动',
  '字节',
  'bytedance',
  '腾讯',
  'tencent',
  '阿里巴巴',
  '阿里',
  'alibaba',
  '百度',
  'baidu',
  '美团',
  'meituan',
  '小米',
  'xiaomi',
  '华为',
  'huawei',
  '京东',
  '网易',
  'netease',
  '滴滴',
  'didi',
  '拼多多',
  'pdd',
  '快手',
  'kuaishou',
  '哔哩哔哩',
  'b站',
  'bilibili',
  '小红书',
  '蚂蚁集团',
  '蚂蚁',
  '商汤',
  '旷视',
  '科大讯飞',
  '优必选',
  '宇树',
  'unitree',
  'figure',
  'tesla',
  '特斯拉',
  '波士顿动力',
  'boston dynamics',
  '蔚来',
  'nio',
  '小鹏',
  '理想汽车',
  '米哈游',
  '携程',
  '知乎',
  '得物',
  'shein',
  '宁德时代',
];

const COMPANY_TERM_SET = new Set(COMPANY_TERMS.map((term) => term.toLowerCase()));

/**
 * Words that describe *a* job but never *which* job. A keyword hit on these
 * would fill the shortlist with arbitrary roles, so they are dropped.
 */
const GENERIC_KEYWORDS = new Set([
  'ai',
  '工程师',
  '工程',
  '算法',
  '经理',
  '运营',
  '产品',
  '设计',
  '开发',
  '数据',
  '技术',
  '咨询',
  '金融',
  '投资',
  '研究',
  '教育',
  '医疗',
  '销售',
  '市场',
  '服务',
  '管理',
  '内容',
  '系统',
  '平台',
  '软件',
  '硬件',
  '项目',
  '总监',
  '助理',
  '实习',
  '兼职',
  '自由',
  '职业',
  '工作',
]);

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function stripFiller(value: string): string {
  return value
    .replace(/上班|工作|公司|单位|一家|一个|朋友/gu, '')
    .replace(/[的了是在做我你他她它都也还就干搞们事]/gu, '')
    .replace(/[\s\p{P}\p{S}]/gu, '');
}

/**
 * True when the input is a company name plus filler only ("大疆", "在大疆上班").
 * Company names appear as shared synonyms in the catalogue (大疆 is owned by
 * both `software_engineer` and `robotics_engineer`), so without this guard a
 * pure employer name would produce a fake two-option shortlist.
 */
export function isCompanyDominatedInput(rawInput: string): boolean {
  let rest = normalize(rawInput);
  if (!rest) return false;

  let removed = false;
  for (const brand of COMPANY_TERMS) {
    if (rest.includes(brand)) {
      rest = rest.split(brand).join('');
      removed = true;
    }
  }
  if (!removed) return false;

  return stripFiller(rest).length === 0;
}

function phraseHit(term: string, phrase: string | undefined): number {
  if (!phrase) return 0;
  const normalized = normalize(phrase);
  // One-character terms match everything; never treat them as evidence.
  if (normalized.length < 2) return 0;
  // 「工程师」「工程」 name a trade, not a role: as synonyms they leak into
  // unrelated entries (土木工程师, 生产制造) and invent a shortlist.
  if (GENERIC_KEYWORDS.has(normalized)) return 0;
  // A brand is employer evidence, not role evidence: 大疆 lives in both
  // software_engineer and robotics_engineer, so a brand hit would tie two
  // unrelated roles and force a question nobody asked for.
  if (COMPANY_TERM_SET.has(normalized)) return 0;
  return term.includes(normalized) ? normalized.length : 0;
}

/**
 * Lexical evidence for which roles this description might mean.
 *
 * Ranking: a displayName/synonym hit counts 4× its length (curated, specific)
 * and a keyword hit counts 1× — so 「具身智能」 (a robotics synonym) outranks
 * 「具身」 (a shared keyword) instead of tying with it.
 */
export function findLexicalOccupationMatches(
  rawInput: string,
  limit: number = PROFESSION_ASK_MAX_CANDIDATES,
): ProfessionAskCandidate[] {
  const term = normalize(rawInput);
  if (term.length < 2) return [];

  const scored: Array<{ id: string; label: string; weight: number }> = [];
  for (const occupation of OCCUPATIONS) {
    let weight = 0;

    const curated = [occupation.displayName, ...(occupation.synonyms ?? [])];
    for (const phrase of curated) {
      weight = Math.max(weight, phraseHit(term, phrase) * 4);
    }

    for (const keyword of occupation.keywords ?? []) {
      const normalized = normalize(keyword);
      if (GENERIC_KEYWORDS.has(normalized)) continue;
      weight = Math.max(weight, phraseHit(term, keyword));
    }

    if (weight > 0) {
      scored.push({ id: occupation.id, label: occupation.displayName, weight });
    }
  }

  return scored
    .sort((a, b) => b.weight - a.weight || a.label.localeCompare(b.label, 'zh'))
    .slice(0, limit)
    .map(({ id, label }) => ({ id, label }));
}

/**
 * Build the pre-reveal question, or `null` when asking would be noise.
 *
 * Asking is suppressed when the lexical evidence already collapsed to exactly
 * the role we resolved — there is nothing to disambiguate, and a one-option
 * question reads as a quiz.
 */
export function buildProfessionAsk(
  rawInput: string,
  resolvedOccupationId: string | null,
): ProfessionAsk | null {
  if (!rawInput.trim()) return null;
  if (isCompanyDominatedInput(rawInput)) return null;

  const candidates = findLexicalOccupationMatches(rawInput);
  if (candidates.length === 0) return null;

  const resolvedRank = resolvedOccupationId
    ? candidates.findIndex((candidate) => candidate.id === resolvedOccupationId)
    : -1;
  if (candidates.length === 1 && resolvedRank === 0) return null;

  return {
    question: PROFESSION_ASK_QUESTION,
    candidates,
    allowSkip: true,
  };
}
