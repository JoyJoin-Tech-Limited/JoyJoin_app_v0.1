#!/usr/bin/env node
/**
 * Group-trait label gate.
 *
 * The profession card states 群体特质 as 2–5 character pills. Pills are cheap to
 * write and therefore easy to write carelessly, so every invariant that makes
 * them honest is machine-checked here:
 *
 *   1. COVERAGE   every derived trait for a row has exactly one label, and no
 *                 label names a trait the row does not derive.
 *   2. ANCHORING  the label belongs to a dimension the work structure supports —
 *                 implied by (1), re-asserted because it is the load-bearing one.
 *   3. DEPTH      each row carries at least one cause / cost / irony label. A row
 *                 of pure `act` describes behaviour and explains nothing.
 *   4. REUSE      the same text appears in at most 2 rows. Beyond that it is a
 *                 template wearing a label's clothes.
 *   5. OBJECT     two labels in one row never share an `object`.
 *
 * Plus form rules: 2–5 characters, no punctuation, no emoji, no hedge words
 * (多半/普遍/通常), no negations (不太/很少/不靠/不会), no verdicts
 * (适合你/吃香/必然/一定有/能力强), no WeChat-review vocabulary (匹配/社交/灵魂/AI).
 *
 * Run: node --import tsx scripts/check/check-group-trait-labels.mjs
 */
import {
  OCCUPATION_TRAIT_LABELS,
  CATEGORY_TRAIT_LABELS,
  GROUP_TRAIT_DEPTH_KINDS,
} from '../../packages/shared/src/occupations/groupTraitLabels.ts'
import { deriveGroupTraits } from '../../packages/shared/src/occupations/groupTraits.ts'
import {
  OCCUPATION_WORK_STRUCTURES,
  CATEGORY_WORK_STRUCTURES,
  lookupWorkStructure,
} from '../../packages/shared/src/occupations/workStructure.ts'

const MAX_TEXT_LEN = 5
const MIN_TEXT_LEN = 2
const MAX_REUSE = 2

const HEDGE = ['多半', '普遍', '通常', '一般', '大多']
const NEGATION = ['不太', '很少', '不靠', '不会', '不是']
const VERDICT = ['适合你', '吃香', '必然', '一定有', '能力强', '你']
const WECHAT = ['匹配', '社交', '灵魂', 'AI', '智能']
const PUNCT = /[，。、；：！？,.!?;:'"「」（）()《》…—~]/
const EMOJI = /\p{Extended_Pictographic}/u

const errors = []
const warnings = []

function fail(rowKind, rowKey, message) {
  errors.push(`[${rowKind}:${rowKey}] ${message}`)
}

function checkForm(rowKind, rowKey, trait, label) {
  const { text, kind, object } = label
  const len = Array.from(text).length
  if (len < MIN_TEXT_LEN || len > MAX_TEXT_LEN) {
    fail(rowKind, rowKey, `${trait} 「${text}」 is ${len} chars, need ${MIN_TEXT_LEN}–${MAX_TEXT_LEN}`)
  }
  if (PUNCT.test(text)) fail(rowKind, rowKey, `${trait} 「${text}」 contains punctuation`)
  if (EMOJI.test(text)) fail(rowKind, rowKey, `${trait} 「${text}」 contains an emoji`)
  for (const word of HEDGE) {
    if (text.includes(word)) fail(rowKind, rowKey, `${trait} 「${text}」 hedges with 「${word}」`)
  }
  for (const word of NEGATION) {
    if (text.includes(word)) fail(rowKind, rowKey, `${trait} 「${text}」 negates with 「${word}」`)
  }
  for (const word of VERDICT) {
    if (text.includes(word) && word !== '你') {
      fail(rowKind, rowKey, `${trait} 「${text}」 passes a verdict with 「${word}」`)
    }
  }
  for (const word of WECHAT) {
    if (text.includes(word)) fail(rowKind, rowKey, `${trait} 「${text}」 uses review-sensitive 「${word}」`)
  }
  if (!kind) fail(rowKind, rowKey, `${trait} 「${text}」 has no kind`)
  if (!object || !String(object).trim()) fail(rowKind, rowKey, `${trait} 「${text}」 has no object`)
}

function checkRows(rowKind, rows, structures) {
  const list = Array.isArray(structures)
    ? structures.map((entry) => ({ id: entry.occupationIds[0], entry }))
    : Object.entries(structures).map(([id, entry]) => ({ id, entry }))

  for (const [rowKey, labelRow] of Object.entries(rows)) {
    const match = list.find((candidate) =>
      rowKind === 'occupation'
        ? candidate.entry.occupationIds.includes(rowKey)
        : candidate.id === rowKey,
    )
    const structure = match?.entry
    if (!structure) {
      fail(rowKind, rowKey, 'no matching work-structure row')
      continue
    }

    const derived = deriveGroupTraits(structure).map((line) => line.trait)
    const derivedSet = new Set(derived)
    const labelled = Object.entries(labelRow)

    // 1 + 2 — coverage & anchoring.
    for (const trait of derivedSet) {
      if (!labelRow[trait]) fail(rowKind, rowKey, `missing label for derived trait ${trait}`)
    }
    for (const [trait] of labelled) {
      if (!derivedSet.has(trait)) {
        fail(
          rowKind,
          rowKey,
          `label ${trait} names a trait this row does not derive (${derived.join(', ') || 'none'})`,
        )
      }
    }

    // 3 — depth.
    const hasDepth = labelled.some(([, label]) => GROUP_TRAIT_DEPTH_KINDS.includes(label.kind))
    if (!hasDepth) {
      fail(rowKind, rowKey, `no cause/cost/irony label — every label is act/metaphor`)
    }

    // 5 — object collision.
    const seenObjects = new Map()
    for (const [trait, label] of labelled) {
      const previous = seenObjects.get(label.object)
      if (previous) {
        fail(rowKind, rowKey, `${previous} and ${trait} both talk about 「${label.object}」`)
      } else {
        seenObjects.set(label.object, trait)
      }
    }

    for (const [trait, label] of labelled) checkForm(rowKind, rowKey, trait, label)

    // A row thinner than the selector allows is legal but worth seeing.
    if (labelled.length < derivedSet.size) {
      warnings.push(`[${rowKind}:${rowKey}] ${labelled.length} labels for ${derivedSet.size} derived traits`)
    }
  }
}

checkRows('occupation', OCCUPATION_TRAIT_LABELS, OCCUPATION_WORK_STRUCTURES)
checkRows('category', CATEGORY_TRAIT_LABELS, CATEGORY_WORK_STRUCTURES)

// 4 — reuse budget across all rows.
const usage = new Map()
for (const [kind, rows] of [
  ['occupation', OCCUPATION_TRAIT_LABELS],
  ['category', CATEGORY_TRAIT_LABELS],
]) {
  for (const [rowKey, labelRow] of Object.entries(rows)) {
    for (const [trait, label] of Object.entries(labelRow)) {
      const entry = usage.get(label.text) ?? []
      entry.push(`${kind}:${rowKey}.${trait}`)
      usage.set(label.text, entry)
    }
  }
}
for (const [text, places] of usage) {
  if (places.length > MAX_REUSE) {
    errors.push(
      `「${text}」 is reused ${places.length}× (max ${MAX_REUSE}): ${places.join(', ')}`,
    )
  }
}

// Every work-structure row must be label-able, otherwise the card silently
// loses a layer for that profession.
for (const entry of OCCUPATION_WORK_STRUCTURES) {
  for (const id of entry.occupationIds) {
    if (!OCCUPATION_TRAIT_LABELS[id]) {
      errors.push(`[occupation:${id}] work structure exists but has no label row`)
    }
    if (!lookupWorkStructure({ standardizedOccupationId: id })) {
      errors.push(`[occupation:${id}] not resolvable through lookupWorkStructure`)
    }
  }
}
for (const categoryKey of Object.keys(CATEGORY_WORK_STRUCTURES)) {
  if (!CATEGORY_TRAIT_LABELS[categoryKey]) {
    errors.push(`[category:${entry.id}] work structure exists but has no label row`)
  }
}

const totalLabels = Object.values(OCCUPATION_TRAIT_LABELS).reduce(
  (sum, row) => sum + Object.keys(row).length,
  0,
) + Object.values(CATEGORY_TRAIT_LABELS).reduce((sum, row) => sum + Object.keys(row).length, 0)

console.log(
  `group-trait labels: ${Object.keys(OCCUPATION_TRAIT_LABELS).length} occupations + ` +
    `${Object.keys(CATEGORY_TRAIT_LABELS).length} categories, ${totalLabels} labels, ` +
    `${usage.size} distinct texts`,
)

if (warnings.length > 0) {
  console.log(`\n${warnings.length} warning(s):`)
  for (const message of warnings) console.log(`  ~ ${message}`)
}

if (errors.length > 0) {
  console.error(`\n${errors.length} error(s):`)
  for (const message of errors) console.error(`  ✗ ${message}`)
  process.exit(1)
}

console.log('✓ group-trait labels ok')
