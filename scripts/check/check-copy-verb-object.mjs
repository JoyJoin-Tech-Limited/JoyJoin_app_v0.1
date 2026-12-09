#!/usr/bin/env node
/**
 * Copy verb/object audit — finds the class of sentences that pass tone review but
 * still read wrong: an animal or abstract noun is the actor, a metaphor verb
 * stands in for a real action, or a sentence/quality is treated as a physical
 * object someone can store, return, or pick up.
 *
 * This is a report-first audit, not a hard gate. The rules are intentionally
 * narrow (CJK sentences only), because a broad metaphor detector would flag
 * every legitimate "把杯子递过去". Promote a rule to `--fail` only after its
 * allowlist is empty and the existing copy has been burned down.
 *
 * Usage:
 *   node scripts/check/check-copy-verb-object.mjs
 *   node scripts/check/check-copy-verb-object.mjs --details
 *   node scripts/check/check-copy-verb-object.mjs --details --rule=animal-subject
 *   node scripts/check/check-copy-verb-object.mjs --fail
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
  'packages/shared/src/atmospherePrediction.ts',
  'apps/server/src/xiaoyueAnalysisService.ts',
  'apps/server/src/routes/domains/aiServices.ts',
  'apps/server/src/routes/domains/assessment.ts',
  'apps/server/src/routes/domains/icebreakerContent.ts',
  'apps/server/src/routes/socialIcebreakerGameplayExtra.ts',
  'apps/server/src/services/personalStoryGenerationService.ts',
  'apps/server/src/icebreakerAIService.ts',
  'apps/server/src/matchExplanation/themeTags.ts',
]

const SKIP_DIRS = new Set(['__tests__', 'node_modules', 'fixtures', 'assets', 'alang'])
const SKIP_SUFFIXES = ['.test.ts', '.test.tsx', '.spec.ts', '.spec.tsx', '.d.ts']

const ANIMALS = [
  '仓鼠', '柯基', '猫', '狗', '狐狸', '鹿', '鲸', '企鹅', '刺猬', '水獭', '鹦鹉',
  '兔子', '熊', '狼', '羊', '马', '牛', '鸡', '蛛', '海豚', '考拉', '章鱼', '猫头鹰',
  '大象', '龟',
]
const ANIMAL_SUBJECT = new RegExp(
  `^(?:${ANIMALS.join('|')})(?:总|会|是|在|把|往|的|们|群里|走路|结网|有|靠|进|夜)`,
)
const ANALOGY = /也是这样|就像|好比|仿佛|像[^。！？]{1,12}一样|像(?:它|你)的?地方|像(?:它|你)一样/
const DECODER = /攒|捯饬|嘚瑟|咋|啥|贼拉|忒/
const SPEECH_AS_OBJECT =
  /(?:这|那)?(?:句)?话[^。！？]{0,8}(?:还|攒|塞|收|掏|捡|放|递)|(?:夸奖|赞美|好话|优点|夸奖的话)[^。！？]{0,8}(?:还|攒|塞|收|掏|捡|放|递)/
const CONTAINER_OBJECT =
  /把(?:夸奖|赞美|好意|心意|情绪|关系|优点|本事|记性|温暖|热情|喜欢)[^。！？]{0,8}(?:说小|放大|收下|收着|还|攒|塞|递|掏|捡|放)/
const ABSTRACT_SUBJECT =
  /^(?:本事|记性|耐心|节奏|做法|坐法|耳朵|念头|温度|场子|气氛|优点|夸奖|情绪|关系|这句话|那句话)|」的(?:本事|耐心|节奏|做法|坐法|耳朵|念头|周末)/
const THESIS_FRAME =
  /你靠[^。！？]{1,20}来|你是一个[^。！？]{1,20}的人|你身上最[^。！？]{1,10}的地方是|不是[^。！？]{1,20}而是|与其说[^。！？]{1,20}不如说/
const COACH_SCRIPT =
  /允许自己|你值得被|你不需要刻意|你会发现|给自己一点|慢慢来|真正的自己|成为更好的自己|爱自己|做自己|情绪价值|边界感|松弛感|治愈|疗愈|接住彼此|被看见|被接住|温柔地|发光体|闪闪发光|小确幸|仪式感|底气|共情|精神内耗|课题|和解|自洽|配得感/

const RULES = [
  { id: 'animal-subject', test: (s) => ANIMAL_SUBJECT.test(s) },
  { id: 'analogy', test: (s) => ANALOGY.test(s) },
  { id: 'decoder-word', test: (s) => DECODER.test(s) },
  { id: 'speech-as-object', test: (s) => SPEECH_AS_OBJECT.test(s) },
  { id: 'container-object', test: (s) => CONTAINER_OBJECT.test(s) },
  { id: 'abstract-subject', test: (s) => ABSTRACT_SUBJECT.test(s) },
  { id: 'thesis-frame', test: (s) => THESIS_FRAME.test(s) },
  { id: 'coach-script', test: (s) => COACH_SCRIPT.test(s) },
]

function walk(target, files = []) {
  const absolute = path.join(ROOT, target)
  if (!fs.existsSync(absolute)) return files
  const stat = fs.statSync(absolute)
  if (stat.isFile()) {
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
      hits.push({ rule: rule.id, file: entry.file, line: entry.line, sentence })
    }
  }
}

const byRule = new Map()
for (const hit of hits) {
  if (!byRule.has(hit.rule)) byRule.set(hit.rule, [])
  byRule.get(hit.rule).push(hit)
}

console.log(`copy-verb-object audit: ${entries.length} strings, ${hits.length} candidate sentence(s)`)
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
      console.log(`  ${hit.file}:${hit.line}  ${hit.sentence}`)
    }
  }
}

if (FAIL && hits.length > 0) {
  console.error(`❌ copy-verb-object: ${hits.length} candidate sentence(s); fix or narrow the rule`)
  process.exit(1)
}
