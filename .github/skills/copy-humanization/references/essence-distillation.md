# Essence distillation (中文文案提炼)

Use when condensing a text-heavy screen, rewriting a paragraph that summarizes data, or when the copy is correct but says nothing memorable. The goal is not shorter prose. It is text where every sentence carries something the reader would miss.

## Core rule

A summary is not produced by compressing. It is produced by deleting until only facts, actions, people, numbers, and boundaries remain.

Cut the sentence in half. If the reader loses no fact, action, person, number, or boundary, delete the half. Do not replace it with a synonym.

## Five working rules

1. **Deletion test, not paraphrase.** For every non-core sentence ask: if this disappears, what does the reader no longer know? If the answer is "nothing", delete it.
2. **Find the second-order pattern.** A banned-word list only moves the problem. Look for the structure underneath: `不是 X，而是 Y` reversal slogans, four-character strings, three-part semicolon symmetry, aphorism endings, self-question-and-answer, total-part-total. These create the feeling of depth without adding information.
3. **Write the core sentence first.** Before drafting, write one sentence of ≤20 characters with a concrete subject and a concrete action or judgment. If you cannot, the thinking is not finished. Example: `一笔报名费，一笔到店自付，没有第三笔。`
4. **Rhythm is punctuation and sentence length.** Vary short and long. Prefer commas and periods to dashes and parentheses. Three consecutive sentences of similar length read like a deck.
5. **Every ban needs a replacement.** `不要用“赋能”` is not actionable. `不要写“赋能商家”，改成“同步速度提升 3 倍，断点续传默认开启”` is. A rule without a positive example will be replaced by a more hidden template.

## Workflow

1. **Mark the load-bearing sentences.** One page or one paragraph gets one key point. If a paragraph has no core, skip it.
2. **Write the ≤20-character core sentence.** Concrete subject + action or judgment. No `重要性 / 价值 / 意义` as the subject.
3. **Delete-test everything else.** Delete what carries no fact. Rewrite what carries a fact as subject + action + verifiable boundary or number.
4. **Break second-order patterns.** Replace each reversal slogan, four-character string, three-part semicolon, or aphorism ending with a plain sentence that still stands without the rhythm.
5. **Check rhythm.** Read aloud. If three sentences in a row have similar length, or the paragraph depends on semicolons for shape, rebuild it. Keep at least one short sentence and one longer sentence.
6. **Run the anti-example check.** Confirm the output is not a re-skinned version of the patterns below.

## Anti-example library

| Before | Diagnosis | After |
|---|---|---|
| 这不是一次简单的升级，而是一场效率革命。 | Reversal slogan; denies a straw man, then adds a big empty noun | 升级后单节点支撑 8,000 QPS，故障恢复不超过 45 秒。 |
| 具备精准高效、安全可靠、灵活易用的特点。 | Four-character string; no measurable claim | 错误率降到 0.3%，单节点并发 8,000，配置不重启即可生效。 |
| 工具只是起点，真正的护城河一直在团队手里。 | Aphorism ending; abstract and unactionable | Delete. The concrete action before it already closed the point. |
| 在当今快速变化的时代，我们面临着前所未有的机遇与挑战。 | Empty opener; zero information | Start with the first concrete fact. |
| 氛围感拉满，大家都玩得很开心。 | Adjective + degree word; cannot be checked | 一桌六个人，散场时有三个人互相加了微信。 |

## Acceptance checks

1. Core sentence is ≤20 characters and contains a concrete subject plus an action or judgment.
2. Sample three sentences. Cut each in half. No fact, number, or boundary disappears.
3. Scan for `不是……而是……`, `，是`, `，更是`, `既要`, `不仅`, `综上所述`, `值得注意的是`. Count should be zero unless quoted from source.
4. Sentence lengths are not all in one 15–35 character band. At least two sentences are ≤12 characters and one is ≥40, or the rhythm is deliberately flat.
5. No anti-example survives in a re-skinned form.
6. Read aloud. A person could say it without embarrassment.

## Boundaries

- Do not invent a number, person, cause, or boundary to make a sentence concrete. Ship the weaker true sentence or ask the owner.
- Do not apply paragraph-level rewriting to payment, refund, legal, safety, eligibility, or protected copy. Use L1 word swaps only, and keep the facts intact.
- Do not delete a necessary disclaimer to hit a length target.
- This is a drafting method, not a replacement for domain gates: `check-reading-copy.mjs` for 气场精读, `check-flash-story.mjs` for 街头盲盒, and the copy-length/protected gates for the rest of the app.
