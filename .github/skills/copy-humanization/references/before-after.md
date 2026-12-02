# Before / After, with Fact Ledgers

All examples are synthetic. Product facts (times, prices, eligibility, refund rules) must come from
the owning service or the current page — never copy them from this file.

## The fact ledger

Before rewriting, fill this in. If a row is empty, you do not have the right to invent it.

| Fact | Value | Source | Locked |
|------|-------|--------|--------|
| Time | 周六 19:00 | pool detail | yes |
| Place | 南山区 | venue assignment | yes |
| Group size | 6 | pool capacity | yes |
| Price / inclusions | … | pricing service | yes |
| Eligibility / refund | … | policy page | yes |
| Promise | 活动前一天告知地点 | venue promise | yes |

After rewriting, diff the ledger against the new copy. Any drift is a P0.

## 1. Empty state (悦仔 voice)

**Before:** 暂无活动数据

**Diagnosis:** low information; no scene, no next step. "暂无数据" is a database state, not a user
state.

**After:** 悦仔还没找到适合你的局，先看看下周？

**Why:** names the situation, keeps the mascot beat, ends with an action. No invented inventory.

## 2. Error toast (system UI)

**Before:** 操作失败，请稍后重试。

**Diagnosis:** 客服腔 + no next step. "稍后" is not an instruction.

**After:** 没成功，再点一次就好。

**Why:** matches the brand error pattern; one retry, no fake apology.

## 3. Payment success (trust-sensitive)

**Before:** 支付成功！感谢您的支持，祝您生活愉快！

**Diagnosis:** celebration where the reader wants confirmation; the blessing adds no information.

**After:** 支付成功。报名已确认，排桌结果会在这里更新。

**Why:** confirms the state and tells the reader where to look next. Does not promise a table that
has not been formed yet.

## 4. Refund (trust-sensitive)

**Before:** 非常抱歉给您带来不便，退款将在 1–3 个工作日内原路退回，请耐心等待。

**Diagnosis:** apology padding + "请耐心等待" (the reader is already waiting). The timeline is the
only useful fact.

**After:** 退款已提交，1–3 个工作日原路退回。

**Why:** same timeline, same channel, no groveling. If the policy is different, change the number
at the source, not in the copy.

## 5. Event detail intro (long-form)

**Before:** 这是一场专为都市青年打造的沉浸式社交体验，让你在轻松的氛围中遇见有趣的灵魂。

**Diagnosis:** 套话 + 升华 + banned vocabulary (社交/灵魂). A reader learns nothing about the
evening.

**After:** 六个人，一张桌，两个小时。地点在南山，吃完各回各家。

**Why:** four facts replace four abstractions. The flat ending ("各回各家") does the emotional work
by lowering pressure — no inspirational clause needed.

## 6. Notification (push)

**Before:** 您报名的活动即将开始，请准时参加。

**Diagnosis:** "即将开始" is vague; the reader has to open the app to learn anything.

**After:** 周六 19:00，南山区。提前十分钟到就好。

**Why:** time, place, and the only action. Service-only; no marketing.

## 7. Marketing line

**Before:** 赋能城市青年，解锁高质量社交新方式。

**Diagnosis:** machine verbs (赋能/解锁) + abstract promise (高质量社交). It could describe any
product.

**After:** 周三下班后，六个人吃顿饭。不想说话也可以。

**Why:** concrete situation + a permission that lowers the barrier. The second sentence is a real
product stance, not a slogan.

## 8. FAQ (long-form)

**Q:** 活动地点什么时候公布？

**Before:** 我们会在合适的时间公布活动地点，请您耐心等待并留意通知。

**Diagnosis:** "合适的时间" hides the only fact the reader asked for; "耐心等待" is padding.

**After:** 排桌完成后公布，最晚活动前一天。

**Why:** answers the question with the actual promise. If the promise changes, update the venue
policy first.

## 9. Do not change this (restraint)

**Original:** 保存修改

**Bad rewrite:** 把改动存起来

**Why:** the button is already clear, short, and verb-first. Rewriting it adds characters and
breaks UI consistency. Humanization is not a mandate to touch every string.

## 10. Fake specificity (the trap)

**Original (bad):** 凌晨两点的深圳，他关掉电脑，窗外的雨刚停。

**Diagnosis:** for a product page, this is invented atmosphere. Precise time, weather, and gesture
without a source read *more* AI, not less.

**Fix:** replace with a sourced detail: the actual start time, the real neighborhood, what the
host does, what is included. If you do not have one, write the plain true sentence.

## Over-correction check

If the rewrite makes every sentence short, every paragraph punchy, and every ending flat, you have
replaced one template with another. Restore:

- one longer sentence per paragraph,
- one sentence that connects two facts,
- one sentence that carries the brand's warmth without a particle,
- any disclaimer or eligibility line you deleted for rhythm.

The target is not "sounds casual". The target is "sounds like a specific person who knows the
facts".
