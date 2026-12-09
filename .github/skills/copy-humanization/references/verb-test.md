# The verb test

Use this when a sentence passes the tone checklist but one word still feels wrong. The usual cause
is not vocabulary. It is a sentence that treats a quality, a sentence, or a feeling as a physical
object that someone can move, store, or hand back.

## Three questions

Ask all three of every sentence that describes a person:

| Question | Fail | Pass |
|---|---|---|
| Who does it? | `仓鼠总往颊囊里塞东西` (animal is the actor), `这句话还给他` (no actor) | `你把他卡住的那一步说了一遍` |
| Can a person do it? | `攒着` `还给他` `捡起来说` (metaphor actions) | `记住` `说给他听` `专门提一句` |
| Which thing or quote? | `优点` `情绪` `关系` (containers) | `“哪个最难”` `那句“运气好”` |

If any answer is missing, the word is decoration. Replace it with the action a person actually
performs, and name the thing or quote the action lands on.

## The substitution test

Replace the suspect verb with plain Mandarin and read the sentence again.

| Original | Plain replacement | Verdict |
|---|---|---|
| `先攒着，再一颗一颗给回去` | `先记住，以后再找机会说给他听` | the original is decoration |
| `隔很久还给他` | `隔很久还会说给他听` | `还` was doing the work of `说` |
| `你会捡起来说` | `你会专门提一句` | a topic is not a physical object |
| `把夸奖说小` | `把夸奖说得轻一点` | the metaphor hides who does what |

If the plain version reads better, the original was not more precise. It was only more literary.
Keep the plain version unless the domain has a real term for the action.

## The read-aloud test

Read the sentence as if telling a friend about someone you both know. If you would not say it out
loud, do not ship it. This catches dialectal words (`攒`), nominalizations, and long noun phrases
that survive the written checklist.

## Worked case: 夸夸仓鼠

**Before**

> 仓鼠总往颊囊里塞东西，一路都舍不得吃。你对别人优点的记性也是这样，先攒着，再一颗一颗给回去。

What is wrong:

1. **Animal subject.** The first sentence is about a hamster, not the reader. The archetype name is a
   label, not a claim about the person.
2. **Metaphor verb.** `攒` means to save or hoard. The actual behavior is remembering a detail and
   saying it later; `攒` forces the reader to translate the metaphor before they can recognize
   themselves.
3. **Container noun.** `优点` is a category, not a thing. The reader cannot picture which advantage or
   which sentence.
4. **Four-step analogy.** 颊囊 → storing seeds → remembering strengths → giving them back one by one.
   Each step is decodable, but together they cost more attention than the observation is worth.
5. **Second job in the same beat.** Beat 1 has to define the name. The analogy also tries to explain
   the person, so the beat does two jobs and does neither cleanly.

**After**

> 「夸夸仓鼠」说的是你夸人的方式。别人一笔带过、其实在意的地方，你会专门提一句。

Why it passes: `你` is the subject, `提一句` is an action a person can perform, and `别人一笔带过、
其实在意的地方` is the thing the action lands on. The name is explained without making the animal the
actor.

## Audit rules for 气场精读 and similar copy

- Split every beat on `。！？` and check each sentence. A sentence of 8+ characters needs an explicit
  person subject (`你` / `对方` / `他` / `她` / `人` / `自己`) or a data prefix (`六项` / `最高` /
  `最低` / `默认` / `排第`). The old gate only checked that `你` appeared somewhere in the beat.
- Animal nouns (`仓鼠` / `柯基` / `猫` / `狗` / `狐狸` / `鹿` / `鲸` / `企鹅` / `刺猬` / `水獭` /
  `鹦鹉` / `兔子` / `熊` / `狼` / `羊` / `马` / `牛` / `鸡` / `蛛`) cannot be sentence subjects. Allow
  them only inside `「…」` or a separate “名字的来历” field.
- Analogy frames (`也是这样` / `就像` / `好比` / `仿佛` / `像…一样`) fail in a reading beat. A beat is
  evidence, not an analogy.
- Blacklist decoder words that only exist to make the sentence sound literary: `攒` / `捯饬` / `嘚瑟` /
  `咋` / `啥` / `贼拉` / `忒`. This list catches known offenders; it cannot guarantee every word.
- Run the full curated copy as a read-aloud sheet before release. Machine gates catch patterns; only
  reading catches the sentence that is technically clean and still wrong.

## Where this sits

`copy-humanization` owns the writing process. Domain gates still win: 气场精读 also runs
`scripts/check/check-reading-copy.mjs` and the reading voice spec; flash story runs
`check-flash-story.mjs`. Do not use this reference to override a domain's factual or safety rules.
