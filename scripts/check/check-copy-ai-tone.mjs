#!/usr/bin/env node
/**
 * Copy AI-tone audit — the rhetorical layer.
 *
 * `check-copy-verb-object.mjs` owns sentence mechanics (who is the actor, is the
 * verb a real action, is the object a thing). This checker owns the layer above
 * it: rhetorical posture and unsupported claims. Four signals, all of which
 * survive grammar review:
 *
 *   not-but            不是A，而是B — the single most recognisable AI turn, plus
 *                      the NNY variant (不是X。不是Y。只是Z。)
 *   fake-precision     提升50% / 30%概率 / 0.3秒 — a number with no mechanism
 *   fabricated-source  研究表明 / 科学家 / 据统计 — borrowed authority
 *   therapy-noun       治愈 / 正能量 / 避风港 — wellness-poster elevation that
 *                      the coach-script rule does not cover
 *   self-qa            先说答案 / 你可能会问 — teacher-voice setup
 *
 * REPORT-FIRST. This is not in the guardrails chain and must not be promoted to
 * a hard gate until `not-but` has an empty allowlist (see NOT_BUT_ALLOW) and the
 * remaining rules are burn-down clean. Every rule here is a *reading aid*: the
 * output is a triage list, not a verdict. A hit means "look at this sentence",
 * not "this sentence is wrong" — the not-but form is correct when it refutes a
 * misreading a real reader would actually make.
 *
 * Register gate: 悦仔/exaggerated particle voice is deliberate design, not AI
 * tone (docs/copy/brand-copy-strategy.md §1). Register therefore never suppresses
 * a finding — 悦仔腔豁免口语与夸张，不豁免鸡汤与假话 — it only groups the report so
 * a reviewer does not judge playful copy by long-form prose standards.
 *
 * Usage:
 *   node scripts/check/check-copy-ai-tone.mjs
 *   node scripts/check/check-copy-ai-tone.mjs --details
 *   node scripts/check/check-copy-ai-tone.mjs --details --rule=not-but
 *   node scripts/check/check-copy-ai-tone.mjs --fail
 */

import fs from 'node:fs'
import path from 'node:path'
import { extractFromFile, dedupe } from './check-copy-length.mjs'

const ROOT = process.cwd()
const DETAILS = process.argv.includes('--details')
const FAIL = process.argv.includes('--fail')
const RULE_FILTER = process.argv.find((arg) => arg.startsWith('--rule='))?.split('=')[1]

const TARGETS = [
  'apps/mini-program/src/pages',
  'apps/mini-program/src/components',
  'apps/mini-program/src/lib',
  'packages/shared/src/copy',
  'packages/shared/src/personality',
  'packages/shared/src/occupations',
  'packages/shared/src/topicCards.ts',
  'apps/server/src/xiaoyueAnalysisService.ts',
  'apps/server/src/routes/domains/aiServices.ts',
  'apps/server/src/routes/domains/icebreakerContent.ts',
  'apps/server/src/routes/socialIcebreakerGameplayExtra.ts',
  'apps/server/src/services/personalStoryGenerationService.ts',
  'apps/server/src/icebreakerAIService.ts',
]

const SKIP_DIRS = new Set(['__tests__', 'node_modules', 'fixtures', 'assets', 'alang'])
const SKIP_SUFFIXES = ['.test.ts', '.test.tsx', '.spec.ts', '.spec.tsx', '.d.ts']

/**
 * Sentences already adjudicated as correct use.
 *
 * The not-but form is legitimate when it refutes a misreading a real reader
 * would make. Keep this list exact-string and keep it short — a growing
 * allowlist means the rule is drifting, not that the copy is improving.
 */
const NOT_BUT_ALLOW = [
  // 「硬撑」is a real misreading of the person who carries the room's energy.
  '不是硬撑，是真心喜欢看见大家笑开了的样子',
  // 「表演」is a real misreading of earned confidence.
  '这种底气不是表演出来的，是刻在里头的',
]

const NOT_BUT = /不是[^。！？]{1,24}?[，,]?\s*(?:而是|是)[^。！？]{1,24}/
const NNY = /不是[^。！？]{1,20}[。！？]\s*不是[^。！？]{1,20}[。！？]\s*(?:只是|就是|而是)/
const FAKE_PRECISION = /\d+(?:\.\d+)?\s*(?:%|％|倍|秒|分钟|概率)/
const FAKE_PRECISION_CUE = /提升|提高|降低|增加|减少|触发|产出|效率|参与度|成功率/
const FABRICATED_SOURCE =
  /研究表明|研究显示|实验显示|数据显示|据统计|科学家|专家表示|心理学家|某大学|哈佛|斯坦福|神经科学/
const THERAPY_NOUN =
  /正能量|心灵鸡汤|避风港|港湾|救赎|照亮|温暖的力量|温柔的力量|内心的小孩|情绪出口|安全感|治愈系|共情力|自我和解/
const SELF_QA = /先说答案|一句话说清|你可能会问|你也许会问|是不是这样呢|为什么呢？|想想看：/

const RULES = [
  { id: 'not-but', test: (s) => NOT_BUT.test(s) || NNY.test(s) },
  { id: 'fake-precision', test: (s) => FAKE_PRECISION.test(s) && FAKE_PRECISION_CUE.test(s) },
  { id: 'fabricated-source', test: (s) => FABRICATED_SOURCE.test(s) },
  { id: 'therapy-noun', test: (s) => THERAPY_NOUN.test(s) },
  { id: 'self-qa', test: (s) => SELF_QA.test(s) },
]

/**
 * Report grouping only — never a filter. Derived from
 * packages/shared/src/copy/toneMap.ts (SURFACE_TONE_MAP) plus the file that owns
 * each surface. A file absent here is reported as `unmapped` so the gap is
 * visible rather than silently treated as system-ui.
 */
const REGISTER_BY_FILE = new Map(
  Object.entries({
    'mascotVoice.ts': 'yuezai-voice',
    'emptyStates.ts': 'yuezai-voice',
    'archetypeCompatibility.ts': 'yuezai-voice',
    'icebreakerSession.ts': 'yuezai-voice',
    'guidanceCopy.ts': 'yuezai-voice',
    'poolTeaserCopy.ts': 'yuezai-voice',
    'quipInspirationChips.ts': 'yuezai-voice',
    'sessionGlow.ts': 'yuezai-voice',
    'acknowledgmentBeat.ts': 'yuezai-voice',
    'flowAnimationCopy.ts': 'yuezai-voice',
    'errorBaselines.ts': 'system-ui',
    'terms.ts': 'system-ui',
    'eventCostCopy.ts': 'system-ui',
    'eventFaqCopy.ts': 'system-ui',
    'eventActivityGuide.ts': 'system-ui',
    'poolRegistrationInclusionsCopy.ts': 'system-ui',
    'venueDealCopy.ts': 'system-ui',
    'onboardingVoice.ts': 'system-ui',
    'paymentRitualCopy.ts': 'system-ui',
    'auctionV2.ts': 'social-game',
    'icebreakerContent.ts': 'social-game',
  })
)

function registerOf(file) {
  const base = path.basename(file)
  return REGISTER_BY_FILE.get(base) ?? 'unmapped'
}

function walk(target, files = []) {
  const absolute = path.join(ROOT, target)
  if (!fs.existsSync(absolute)) return files
  if (fs.statSync(absolute).isFile()) {
    files.push(absolute)
    return files
  }
  for (const entry of fs.readdirSync(absolute, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue
      walk(path.join(target, entry.name), files)
      continue
    }
    if (!entry.name.endsWith('.ts') && !entry.name.endsWith('.tsx')) continue
    if (SKIP_SUFFIXES.some((suffix) => entry.name.endsWith(suffix))) continue
    files.push(path.join(absolute, entry.name))
  }
  return files
}

function sentences(text) {
  return text
    .split(/[。！？!?；;\n]+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => [...sentence].length >= 6)
}

const files = TARGETS.flatMap((target) => walk(target))
const entries = dedupe(files.flatMap((file) => extractFromFile(file, ROOT)))
const hits = []

for (const entry of entries) {
  for (const sentence of sentences(entry.text)) {
    for (const rule of RULES) {
      if (RULE_FILTER && rule.id !== RULE_FILTER) continue
      if (!rule.test(sentence)) continue
      if (rule.id === 'not-but' && NOT_BUT_ALLOW.some((allowed) => sentence.includes(allowed))) {
        continue
      }
      hits.push({
        rule: rule.id,
        register: registerOf(entry.file),
        file: path.relative(ROOT, entry.file),
        line: entry.line,
        sentence,
      })
    }
  }
}

const byRule = new Map()
const byFile = new Map()
for (const hit of hits) {
  if (!byRule.has(hit.rule)) byRule.set(hit.rule, [])
  byRule.get(hit.rule).push(hit)
  byFile.set(hit.file, (byFile.get(hit.file) ?? 0) + 1)
}

console.log(`copy-ai-tone audit: ${entries.length} strings, ${hits.length} candidate sentence(s)`)
console.log('  rule                hits')
for (const rule of RULES) {
  if (RULE_FILTER && rule.id !== RULE_FILTER) continue
  console.log(`  ${rule.id.padEnd(18)} ${String(byRule.get(rule.id)?.length ?? 0).padStart(5)}`)
}

if (DETAILS) {
  for (const rule of RULES) {
    if (RULE_FILTER && rule.id !== RULE_FILTER) continue
    const ruleHits = byRule.get(rule.id) ?? []
    if (ruleHits.length === 0) continue
    console.log(`\n## ${rule.id}`)
    for (const hit of ruleHits) {
      console.log(`  [${hit.register}] ${hit.file}:${hit.line}  ${hit.sentence}`)
    }
  }
} else if (hits.length > 0) {
  console.log('\n  top files')
  for (const [file, count] of [...byFile.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12)) {
    console.log(`  ${String(count).padStart(4)}  ${file}`)
  }
}

if (FAIL && hits.length > 0) {
  console.error(`❌ copy-ai-tone: ${hits.length} candidate sentence(s); triage or narrow the rule`)
  process.exit(1)
}
