import { z } from 'zod';
import { ARCHETYPE_BY_ID } from '@shared/personality/archetypeNames';
import {
  READING_VERSION,
  READING_TRAIT_LABELS,
  READING_TRAIT_ORDER,
  READING_TEMPLATE_SMELLS,
  READING_DEFICIT_WORDS,
  READING_BEAT_ORDER,
  READING_BEAT_LABELS,
  buildReadingBeats,
  lintReadingCopy,
  lintReportCopy,
  splitReadingLines,
  type ReadingBeat,
  type ReadingBeatKey,
} from '@shared/personality/readingBeats';
import { archetypeRegistry } from '@shared/personality/archetypeRegistry';
import { XIAOYUE_PERSONA, GENDER_NEUTRAL, XIAOYUE_PERSONA_PROMPT_VERSION, XIAOYUE_CRAFT_PROMPT_VERSION } from './prompts';
import { getDeepseekClient, getDeepseekModel } from './ai/deepseekClient';
import { generateWithCraftQuality } from './lib/craftQualityGate';
import { logger } from './lib/logger';
import { buildAIGCMeta, buildCachedAIMeta, buildFallbackAIMeta, buildLiveAIMeta, type AIResponseMeta } from '@shared/types/aiMeta';
import { moderateGeneratedContent } from './lib/aiContentModeration';

export interface ArchetypeAnalysisInput {
  archetype: string;
  secondaryArchetype?: string | null;
  topArchetypes?: Array<{
    archetype: string;
    score: number;
    confidence?: number;
  }>;
  traitScores: {
    affinity: number;
    openness: number;
    conscientiousness: number;
    emotionalStability: number;
    extraversion: number;
    positivity: number;
  };
  questionPath?: string[];
  confidence?: number;
}

export interface XiaoyueAnalysisResult {
  headline: string;
  /** L0 verdict — one declarative sentence that opens on a concrete scene.
   *  This is the only line the hero quote may use: `headline` is a state-level
   *  slogan shared by every archetype in that state and reads as a promise the
   *  card has not yet paid for. Falls back to `headline` when absent. */
  verdict: string;
  analysis: string;
  /** Pre-segmented six-beat reading. Clients render this instead of guessing
   *  emphasis from keywords. Absent on payloads written before reading-v2. */
  reading?: { version: string; beats: ReadingBeat[] };
  readingVersion?: string;
  socialRole: string;
  bestScene: string;
  microAction: string;
  shareLine: string;
  stateLabel: string;
  whyThisFits: string;
  blendLine: string;
  expressionTags: string[];
  cached: boolean;
  /** Standard AI observability metadata with AIGC compliance flags. */
  meta: AIResponseMeta;
}

type ConfidenceBand = 'high' | 'medium' | 'low';

interface DerivedSocialSnapshot {
  stateLabel: string;
  confidenceBand: ConfidenceBand;
  confidenceInstruction: string;
  /**
   * L0 — the lead. For a named archetype this is the definition of the printed
   * name plus the animal image ("「靠谱大象」说的不是老实，是…"); the card is
   * titled with that name, so this must be the first thing read. Blends and
   * unknown ids fall back to the state verdict.
   */
  definitionLine: string;
  /** L0 — the verdict: one declarative sentence that opens on a concrete scene. */
  verdictLine: string;
  /** L1 — what others perceive first. */
  sceneLens: string;
  /** L2 — why this person runs this way. */
  mechanismLine: string;
  /** L3 — the cost, or how others misread it. */
  misreadLine: string;
  /** L4 — the relationship condition that makes the mechanism work. */
  conditionLine: string;
  /** Evidence for L2 — the six dimensions inside this person's own spread. */
  traitLens: string;
  /**
   * The one trade-off inside that spread: which dimension comes before which.
   * This is a direction, never a cause — the test does not prove that one trait
   * produced the archetype, only that the ordering points the same way.
   */
  tensionLine: string;
  /**
   * L7 — one thing the reader could actually try next time, in their own
   * register. Naming a pattern without offering an exit leaves people seen but
   * not helped; this is the exit.
   */
  practiceLine: string;
  socialRole: string;
  bestScene: string;
  /** @deprecated Legacy slot rendered as the closing line; now equals conditionLine. */
  microAction: string;
  headlineHint: string;
  shareLineHint: string;
}

interface ReadingFactCardBeat {
  order: number;
  key: ReadingBeatKey;
  /**
   * Where this beat's material comes from. Keeps the reading honest as the
   * remaining archetypes are rewritten: `archetype` beats are per-archetype
   * copy, `traits` beats read the live trait snapshot, `evidence` beats must
   * trace back to the options the reader actually picked.
   */
  source: 'archetype' | 'traits' | 'evidence';
  label: string;
  instruction: string;
  /** Facts the beat must carry. These are fragments, not sentences to copy. */
  facts: string[];
  /** Hard boundaries for this beat, phrased as editing constraints. */
  constraints: string[];
}

interface ReadingFactCard {
  printedName: string;
  beats: ReadingFactCardBeat[];
}

function archetypeToCn(id: string): string {
  return ARCHETYPE_BY_ID[id]?.nameCn ?? id;
}

const HIGH_CONFIDENCE_THRESHOLD = 0.82;
const MEDIUM_CONFIDENCE_THRESHOLD = 0.64;
/**
 * State-derivation thresholds.
 *
 * These were recalibrated on 2026-11-17 against the twelve registry
 * `traitProfile`s, because the previous bands contradicted 9 of the 12
 * declarations (six archetypes were swallowed by the "high extraversion +
 * high positivity" band, turtle's stability outranked its low energy, and
 * owl missed the openness band by one point). The rule below reproduces all
 * twelve declared `stateLabel`s — locked by a test.
 *
 * Remember the letters: E is emotional stability, not extraversion.
 */
const IDEA_OPENNESS_THRESHOLD = 80;
const IDEA_EXTRAVERSION_THRESHOLD = 70;
const LOW_ENERGY_EXTRAVERSION = 30;
const RESERVED_EXTRAVERSION_CEILING = 58;
const DEEP_AFFINITY_THRESHOLD = 75;
const DEEP_OPENNESS_THRESHOLD = 70;
const WARM_AFFINITY_THRESHOLD = 75;
const WARM_EXTRAVERSION_CEILING = 66;
const STEADY_STABILITY_THRESHOLD = 65;
const STEADY_CONSCIENTIOUSNESS_THRESHOLD = 63;

/**
 * Scaffolds the reading voice must never fall back on. The prompt states them
 * and `writingCraftValidator` penalises them, from this one list — the earlier
 * failure was the prompt and the gate drifting apart until the gate smoothed
 * model copy toward the template it had banned.
 *
 * The list itself now lives in `@shared/personality/readingBeats` so the
 * guardrail linter, the prompt and the craft validator cannot disagree.
 */
export const READING_BANNED_SCAFFOLDS = READING_TEMPLATE_SMELLS;
const HEAT_EXTRAVERSION_THRESHOLD = 90;
const HEAT_POSITIVITY_THRESHOLD = 80;
const HEADLINE_MIN_LENGTH = 12;
const HEADLINE_MAX_LENGTH = 24;
const ANALYSIS_MIN_LENGTH = 30;
// Six beats, in the order the reader meets them: the name they are looking at,
// the scene others see, the reason behind it, the cost, the condition, and one
// thing to try. The old eighth-and-seventh beats (a six-row trait table and a
// "these two ranks match the name" restatement) were the two paragraphs that
// read as filler: the trait grid is already printed above the body, and the
// ranking restatement added no fact. Traits now fold into the reason beat.
const ANALYSIS_MAX_LENGTH = 760;
const SHORT_COPY_MIN_LENGTH = 8;
const SHORT_COPY_MAX_LENGTH = 80;
const EXTENDED_COPY_MAX_LENGTH = 140;
const TAG_MIN_LENGTH = 2;
const TAG_MAX_LENGTH = 8;

const analysisResponseSchema = z.object({
  headline: z.string().min(HEADLINE_MIN_LENGTH).max(HEADLINE_MAX_LENGTH),
  analysis: z.string().min(ANALYSIS_MIN_LENGTH).max(ANALYSIS_MAX_LENGTH),
  socialRole: z.string().min(SHORT_COPY_MIN_LENGTH).max(SHORT_COPY_MAX_LENGTH),
  bestScene: z.string().min(SHORT_COPY_MIN_LENGTH).max(SHORT_COPY_MAX_LENGTH),
  microAction: z.string().min(SHORT_COPY_MIN_LENGTH).max(SHORT_COPY_MAX_LENGTH),
  shareLine: z.string().min(SHORT_COPY_MIN_LENGTH).max(SHORT_COPY_MAX_LENGTH),
  whyThisFits: z.string().min(ANALYSIS_MIN_LENGTH).max(EXTENDED_COPY_MAX_LENGTH),
  expressionTags: z.array(z.string().min(TAG_MIN_LENGTH).max(TAG_MAX_LENGTH)).min(3).max(4),
});

const analysisCache = new Map<string, { result: Omit<XiaoyueAnalysisResult, 'cached'>; timestamp: number }>();
const CACHE_TTL = 1000 * 60 * 60;
/** In-flight generation promises keyed by cache key — dedupes concurrent
 *  prefetch + direct calls so the same profile never burns two LLM runs. */
const inFlightAnalysis = new Map<string, Promise<XiaoyueAnalysisResult>>();

// One vocabulary for the six dimensions. The server used to say 情绪稳定性 /
// 外向性 / 正能量性 while the grid right above it said 稳定感 / 外向度 / 快乐值, so
// one screen carried two names per axis — and 正能量性 is not a word anyone says.
// Both surfaces now read the shared labels.
const traitLabels: Record<keyof ArchetypeAnalysisInput['traitScores'], string> = READING_TRAIT_LABELS;

function normalizeTraitScore(value: number): number {
  if (value <= 1) return Math.round(value * 100);
  return Math.round(value);
}

/**
 * The registry writes its own `stateLabel` for every archetype. It is authored
 * next to that animal's trait profile and narrative, so it is the better
 * authority whenever the reading is about one archetype.
 */
function getDeclaredStateLabel(archetypeId?: string | null): string | null {
  if (!archetypeId) return null;
  const record = (archetypeRegistry as Record<string, { display?: { xiaoyueFallback?: { stateLabel?: string } } } | undefined>)[
    archetypeId
  ];
  return record?.display?.xiaoyueFallback?.stateLabel ?? null;
}

/**
 * Per-archetype reading copy.
 *
 * The seven behavioural states are a bucket, and buckets flatten voice: 12
 * archetypes squeezed into 7 states means half of them read like a description
 * of somebody else. This table is the per-archetype layer — when a result is a
 * single archetype, these four beats replace the state copy. States stay as the
 * fallback for blends, low confidence and unknown ids.
 *
 * Filled by hand, not by the model: `ARCHETYPE_READINGS[archetypeId]` wins over
 * `snapshotByState[stateLabel]` for the four reading beats (the verdict comes
 * from the same entry's `verdict`).
 */
export interface ArchetypeReading {
  verdict: string;
  /**
   * L0 — what the label actually means, before the animal image.
   *
   * The card is titled with the archetype name, so the first thing the reader
   * gets must explain that name rather than leave the title undecoded. It has
   * to say something falsifiable about the label — the reader must be able to
   * check it against their own week. Exclusion ("not the name-and-title person")
   * is one way to be checkable, not the requirement: three of the twelve define
   * themselves that way and the nine that name a checkable habit are not weaker
   * for it. The "说的不是 A，是 B" formula is deliberately not required: every
   * entry using the same correction shape is what made twelve different people
   * read like twelve forms of one template.
   */
  definition: string;
  signal: string;
  mechanism: string;
  misread: string;
  condition: string;
  /**
   * L5 — the exit, written for this animal rather than for its behavioural
   * state. A state bucket covers three archetypes, so its advice has to be
   * generic enough to fit all three; that is why the closing line used to read
   * like it belonged to another reading ("我刚才是慢的" handed to someone who was
   * never slow). Each line names one move that follows from `mechanism`, and
   * quotes the exact sentence the reader would say — the quote is the only
   * thing the card accents.
   */
  practice: string;
}

const ARCHETYPE_READINGS: Record<string, ArchetypeReading> = {
  corgi: {
    verdict: '你进门那一下，屋里的声音会往上抬一格。',
    definition: '你是「社牛柯基」：冷场的时候，先把自己递出去。先开玩笑，认怂也快。',
    signal: '电梯里碰到不熟的同事，你先问“吃了没”，声音不大，再自己接一句“我也没吃”，把那两秒的尴尬先揽走。',
    mechanism: '你开口，先看有没有人接。有人接，你就再往里走一步。',
    misread: '你先拿自己当引子。热闹起来之后，你想说的那件事还没说。有人问“你刚才想说什么”，你多半说“没什么”。',
    condition: '有人回头接你那句，你就能一直热下去。每次都你一个人撑，你不想开口，也没关系。',
    practice: '热闹起来之后，你一般会急着接下一句。这次停两秒，把你自己那件事放回桌上：“我这儿也有个事”。',
  },
  rooster: {
    verdict: '一桌人里，最先发现水壶空了的通常是你。',
    definition: '你是「小太阳鸡」：热水、座位、别人没说完的话，你都记得。',
    signal: '坐下先问一圈喝什么，问完自己那杯还没倒。别人聊得起劲，声音越来越高，你在把远处的纸巾盒挪过来。',
    mechanism: '你让人安心，靠的是同一件小事反复做：今天续杯，下周还记得他喝热的。',
    misread: '把人一个个安顿好，你那份想法就排到最后。轮到你，你常说“我都行”。其实不是都行。',
    condition: '你沉默的时候，对方不追问，也不急着找话。你才不用一直照顾桌上的每个人。',
    practice: '有人问你想吃什么的时候，那句“都行”到嘴边，先停一下。说“我想吃热的”。',
  },
  hamster_praise: {
    verdict: '你会记住别人自己都不当回事的那句话，隔很久还会说给他听。',
    definition: '你是「夸夸仓鼠」：别人一笔带过、其实在意的地方，你会专门提一句。',
    signal: '别人说“我最近在学做面包”，你会问“哪个最难”。他讲完，你把他卡住的那一步说了一遍。',
    mechanism: '你夸人，很少说“厉害”。你说的是他自己没当回事的动作：“你刚才等他说完才接话。”',
    misread: '别人以为你夸人只是嘴甜。轮到你被夸，你第一反应是“哪有”，后面那句“运气好”，是你顺手找的理由。',
    condition: '你把他的动作说出来，他愣了一下，说“这你都知道”。那一下，比他说谢谢更让你想再说。',
    practice: '有人夸你，别急着说“哪有”。先听完，说声“谢谢”就好。',
  },
  fox: {
    verdict: '同一条街，你总能看见别人没留意的那扇门。',
    definition: '你是「寻宝狐」：周末常从一条没走过的巷子开始。',
    signal: '别人还在讨论去哪吃，你已经翻出三条街外那家只有六个座位的店，还知道老板周三休息。',
    mechanism: '听到一个地方、一种做法，你会先想“我试过没有”。没试过的，你记着。',
    misread: '同一件事重复到第三遍，你的眼神就往门口飘。别人以为你不耐烦，其实你只是已经把它看完了。',
    condition: '一个地方还有没被你摸清的角落，你就待得住。全摸清了，你开始看门口。',
    practice: '同一件事听到第三遍，你的眼神往门口飘之前，先问一句“这事儿还有没有别的做法”，不急着走。',
  },
  dolphin_calm: {
    verdict: '一句话快掉地上的时候，你会不动声色地接住。',
    definition: '你是「机灵海豚」：先听，不急着接。谁的话被盖过去，你都听得见。',
    signal: '有人第二次低头看手机，你顺势把话题挪开，动作轻到像本来就要换。',
    mechanism: '你接话先不看内容对不对，先看它会不会让人难堪。能接的接住，接不住的换个话题。',
    misread: '你一直在给别人的话找落点。有一回你自己说到一半卡住，谁也没接，你笑了下，换了个话题。',
    condition: '身边的人会自己把话接住，安静下来也不慌，你就不用一直盯着气氛。',
    practice: '下回你卡住那一下，别急着换话题。停两秒，把那半句说完。',
  },
  spider: {
    verdict: '你进一个门，眼睛会自己去找那个还没人搭话的人。',
    definition: '你是「人脉蛛」：记的是处境，不是名字和头衔。谁缺什么，你心里有数。',
    signal: '饭桌上有人说自己在找工作，你没接话，先看了一眼斜对面。等凉菜转过来，你才说一句：他那边好像在招人。',
    mechanism: '别人说完一件事，你会先看一圈谁合适。看准了也不急着说，等有人真需要。',
    misread: '别人以为你只是爱张罗。散场以后，也没人问一句你今天怎么样。',
    condition: '那两个人后来自己约上了，你比被谢一顿还高兴。',
    practice: '牵完线别急着走。加一句“有事也可以找我”，让对方知道回头能找到你。',
  },
  koala: {
    verdict: '别人跟你说着说着，会突然发现自己说了很多。',
    definition: '你是「树洞考拉」：不急着给办法，先让别人把话说完。',
    signal: '对方停下来，你接一句“然后呢”。接的常常是他刚说漏的那半句。',
    mechanism: '你听得出他绕开了哪一段。你记着，但不追问。',
    misread: '一段话听完，你还没开口，对方已经替你把态度定了。',
    condition: '有一个人不急着给建议，也不急着把话接到自己身上，你才真正松下来。',
    practice: '别人问“你怎么了”，那句“还好”太顺了。换一件具体的事说出来。',
  },
  octopus: {
    verdict: '别人说一句话，你能岔出三条路，还都想走一遍。',
    definition: '你是「脑洞章鱼」：念头比话题跑得快。别人刚跟上，你又拐到别处。',
    signal: '你接话经常先跳到不相干的地方：“这让我想起……”语速快起来，眼睛先亮。',
    mechanism: '一个念头冒出来，你先看它新不新。新的就说。旧的，你早想过了。',
    misread: '你抛出去的念头太多，常常收不回来。桌上一半人在等你讲完，你已经讲到第三条路。',
    condition: '聊到后半夜，桌上剩三四个人，你那些离谱的念头才敢往外放。',
    practice: '第三条路到嘴边，先停一下。问一句“刚才那条你还想听吗”。',
  },
  owl: {
    verdict: '一句轻松的话，你会先想它得在什么条件下才成立。',
    definition: '你是「好奇猫头鹰」：听到结论，会先问它怎么来的。',
    signal: '大家笑着聊，你停一下问“为什么”，问完补一句“那反过来呢”。',
    mechanism: '一个说法，你会再问一层。听着都对的话，你先找它的反例。',
    misread: '你往下拆的时候，对方可能只是想把话说完。他要的是答案，还是有人应一声，你常过一会儿才想到。',
    condition: '对方愿意跟你一起停在原地想，你就不用先掂量“这话会不会太重”。',
    practice: '往下拆之前，先问一句“你是想听我说，还是想让我一起骂两句”。',
  },
  elephant: {
    verdict: '事情还没乱，你已经想好了第二步。',
    definition: '你是「靠谱大象」：重的活先接过来，自己那份先放下。等别人发现，事情已经做完了。',
    signal: '出岔子的时候你说话反而更慢，先问的不是“怎么搞的”，是“现在缺什么”。',
    mechanism: '没把握的地方，你先自己做一遍。交出去的时候，已经是能用的。别人看到的稳，是你提前试过。',
    misread: '活接过来以后，没人问过你手上还剩多少。',
    condition: '有人在你开口之前，就把你那份也算进去，你才不必一直兜底。',
    practice: '那点不确定，你一般自己咽。这次说一句“这个我其实也没底”。',
  },
  turtle: {
    verdict: '前面几十分钟你几乎不开口，最后一句把整件事说清楚。',
    definition: '你是「慢热龟」：开口前，话常在嘴里过一遍。说早了，怕不算数。',
    signal: '一桌人的声音落了半截，你才放下杯子开口。说完那桌静了一秒，然后有人说“对，就是这样”。',
    mechanism: '你先看够才肯下判断。没看够的时候，你宁愿不说，也不想说错再圆。',
    misread: '你还在想，桌上已经问下一个人了。等你说出口，话题过去了。',
    condition: '有人不催，也不在你沉默的时候替你下结论，你才愿意开口。慢一点不是问题。',
    practice: '“其实也行”那句话，你一般不说。这次说一句，不用说得准。',
  },
  cat: {
    verdict: '你能在一屋子人里待一整晚，让谁都没注意到你。',
    definition: '你是「小透明猫」：找一个能看见所有人、又不太被注意到的位置。',
    signal: '你会坐在稍微靠外、能看见所有人的位置。不插话，只在某一句上轻轻笑一下。',
    mechanism: '你进每个场子，先看哪里能待。谁的声音会把你拽进去，哪句话接上就要陪很久。',
    misread: '大家换场的时候，常常走到门口才想起你还在。',
    condition: '三四个人，各干各的，没人一直找话题。这种场你能待一整晚。',
    practice: '你一般不让别人看见你想要什么。这次说一句“这个我也想”。',
  },
};

function getArchetypeReading(archetypeId?: string | null): ArchetypeReading | null {
  if (!archetypeId) return null;
  return ARCHETYPE_READINGS[archetypeId] ?? null;
}

function getConfidenceBand(confidence = 1): {
  band: ConfidenceBand;
  instruction: string;
} {
  if (confidence >= HIGH_CONFIDENCE_THRESHOLD) {
    return {
      band: 'high',
      instruction: '可以笃定地写镜头和判断，不用加“可能”“有时候”；不写“你就是那种…的人”这类鉴定句。',
    };
  }

  if (confidence >= MEDIUM_CONFIDENCE_THRESHOLD) {
    return {
      band: 'medium',
      instruction: '语气有把握，但用“你多半”“常常会”，别把话说死；画面仍然要具体。',
    };
  }

  return {
    band: 'low',
    instruction: '写成两种节奏交界，用“这次更偏这一边”“有时候会”，不下定论。',
  };
}

export function deriveSocialSnapshot(input: ArchetypeAnalysisInput): DerivedSocialSnapshot {
  const scores = Object.fromEntries(
    Object.entries(input.traitScores).map(([key, value]) => [key, normalizeTraitScore(value)])
  ) as Record<keyof ArchetypeAnalysisInput['traitScores'], number>;

  const confidence = getConfidenceBand(input.confidence);

  const derivedStateLabel = (() => {
    // Order matters: the most specific signal wins. Idea-led people are also
    // loud, and quiet people are also steady, so those two bands have to be
    // read before "steady" and "fires up the room".
    if (scores.openness >= IDEA_OPENNESS_THRESHOLD && scores.extraversion >= IDEA_EXTRAVERSION_THRESHOLD) return '灵感破冰型';
    if (scores.extraversion <= LOW_ENERGY_EXTRAVERSION) return '低耗观察型';
    if (
      scores.extraversion <= RESERVED_EXTRAVERSION_CEILING &&
      (scores.affinity >= DEEP_AFFINITY_THRESHOLD || scores.openness >= DEEP_OPENNESS_THRESHOLD)
    ) {
      return '慢热深聊型';
    }
    if (scores.affinity >= WARM_AFFINITY_THRESHOLD && scores.extraversion <= WARM_EXTRAVERSION_CEILING) return '熟了更有火花型';
    if (scores.emotionalStability >= STEADY_STABILITY_THRESHOLD && scores.conscientiousness >= STEADY_CONSCIENTIOUSNESS_THRESHOLD) {
      return '稳场推进型';
    }
    if (scores.extraversion >= HEAT_EXTRAVERSION_THRESHOLD && scores.positivity >= HEAT_POSITIVITY_THRESHOLD) return '快热带动型';
    return '局内升温型';
  })();

  /**
   * Seven behavioural states, each written as a four-layer reading:
   *
   *   sceneLens  — L1 what others perceive first (signal)
   *   mechanism  — L2 why this person runs this way (attention / safety / criteria)
   *   misread    — L3 the cost of the mechanism, or how others misread it
   *   condition  — L4 the relationship condition that makes it work
   *
   * The reading deliberately never says "next time at the event, do X": this
   * surface answers *who this person is*, not *what they should do*. Landing on
   * a tactic is what made the old copy read like an event tip sheet.
   */
  interface StateCopy {
    sceneLens: string;
    mechanism: string;
    misread: string;
    condition: string;
    socialRole: string;
    bestScene: string;
    headlineHint: string;
    shareLineHint: string;
  }

  const snapshotByState: Record<string, StateCopy> = {
    '快热带动型': {
      sceneLens: '你一进门，屋里的音量会先松一下。有人把刚咽回去的那半句话又说出来了，能听见那口气终于顺下来。',
      mechanism: '话题断掉的时候，你会先补一句，哪怕补得不算漂亮。空着的那几秒你会手痒，先填上再说。',
      misread: '“没事”这两个字你说得太顺。久了，别人也就真的信了。到后来你自己也分不清，是真没事，还是不想让人为难。',
      condition: '热要有人接，也要有人回。只有你一个人在托着，你也会累，只是不常说。',
      socialRole: '桌上那个先开口的人。',
      bestScene: '人多一点、节奏松快、不用一上来就交心的场合',
      headlineHint: '你负责把冷场那口气接上',
      shareLineHint: `我是${archetypeToCn(input.archetype)}，那种一进门就能让气氛松下来的人。`,
    },
    '稳场推进型': {
      sceneLens: '你在的时候，房间不会突然散掉。别人说不上为什么，就是待着踏实。',
      mechanism: '别人还在挑话题，你已经在给这件事找落点：下一步做什么，谁去说，什么时候说。',
      misread: '你可能一直在做那个不出声的承重墙。久了，别人把这份稳当成默认配置，坏了才想起来。',
      condition: '有人也替你兜一次底，而不是永远由你收尾，你才松得下来。',
      socialRole: '散场前把事收干净的那个人。',
      bestScene: '有点主题、能边聊边往下推进的小场合',
      headlineHint: '你不抢戏，事情却会跟着你落下来',
      shareLineHint: `我是${archetypeToCn(input.archetype)}，属于不吵、但能把事情稳住的那种。`,
    },
    '熟了更有火花型': {
      sceneLens: '第一眼的你，比真实的你安静半格。别人先记住的是“话不多”，不是“有意思”。',
      mechanism: '你在看人和话对不对得上。对上了，你的回应会比对方预期的多给一层。',
      misread: '前十分钟你可能被记成“不太说话”。等话题换到你在意的，才有人发现你会讲。',
      condition: '你松下来，通常不是因为人更多，是同一个人的第二次。',
      socialRole: '慢热，但熟了最耐聊的那个人。',
      bestScene: '能留出预热时间的小范围场合，两三个人也能聊开',
      headlineHint: '你不是秒热，你是越聊越有戏',
      shareLineHint: `我是${archetypeToCn(input.archetype)}，熟起来比第一眼有意思。`,
    },
    '灵感破冰型': {
      sceneLens: '你说的话常常不是最响的那句，是最让人想接的那句。',
      mechanism: '你听人说话时，会想这个话题还能聊到哪儿。换个方向，会不会更有意思。',
      misread: '聊过的人记得那个角度，不一定记得你。话是你起的头，掌声落在别处。',
      condition: '有人愿意跟着你换话题，而不是把话拉回原处，你才松得下来。',
      socialRole: '把平聊天点着的那个人。',
      bestScene: '能交换想法、允许话题拐弯的场合',
      headlineHint: '你不靠硬聊，你靠一个念头把话头点着',
      shareLineHint: `我是${archetypeToCn(input.archetype)}，普通聊天也能被我聊出点新东西。`,
    },
    '慢热深聊型': {
      sceneLens: '你在人群里的前半小时，看起来像在等什么。',
      mechanism: '你判断一个人值不值得深聊，比开口快。你在等的不是话题，是人。',
      misread: '你错过的人比你以为的多。有些值得的人只出现一次，那一次你没开口。',
      condition: '人多人少不是关键。有一个人能让你把一句话说完，你才松下来。',
      socialRole: '慢，但一开口就是深水区的那个人。',
      bestScene: '人不多、有共同话题可以落脚的小场合',
      headlineHint: '你不是慢，你只对几个人升温',
      shareLineHint: `我是${archetypeToCn(input.archetype)}，看着慢热，聊到点上就很能聊。`,
    },
    '低耗观察型': {
      sceneLens: '进一个房间，你会先花一点时间看，而不是先说。',
      mechanism: '谁和谁熟，谁在硬撑，哪句话是真的，没人教你，你自动在收集。',
      misread: '你的判断需要时间，很多场合不给这个时间。想清楚的时候，桌上已经说到下一件事了。',
      condition: '允许你慢半拍进入，而不是一上来就要表态，你才松得下来。',
      socialRole: '话最少，但常在关键处说到点上的那个人。',
      bestScene: '人不多、可以各自安静一会的场合',
      headlineHint: '你不是掉线，你是先看完再出手',
      shareLineHint: `我是${archetypeToCn(input.archetype)}，习惯先看气场，再决定什么时候出声。`,
    },
    '局内升温型': {
      sceneLens: '有人问你一句，你答得很短。二十分钟后，话最多的是你。',
      mechanism: '头几分钟你在做决定：这桌人值不值得投入。决定一下，你的节奏就变了。',
      misread: '别人常在你已经开始热的时候，才想起来重新看你一眼。那一眼来得有点晚。',
      condition: '能留住你的关系，几乎都跨过了第一次。',
      socialRole: '慢半拍开始，后面越来越对味的那个人。',
      bestScene: '有互动空间、能让人逐步进入状态的场合',
      headlineHint: '你不是没热度，你是热得比别人慢半拍',
      shareLineHint: `我是${archetypeToCn(input.archetype)}，相处越往后，越容易觉得舒服。`,
    },
  };

  /**
   * L0 — the verdict, one line per state.
   *
   * The reading has to *land* before it explains, but it lands with a scene,
   * not a verdict ("你是那种…的人"). The type-statement opener is the exact
   * sentence shape the craft axioms call an AI fingerprint, and the model
   * copied it back verbatim whenever it was offered as a reference. So each
   * opening is now a thing you could have seen happen.
   */
  const verdictByState: Record<string, string> = {
    // 每条都要能被相反类型的人否认、被上周的具体场景支持，且不和共用同一
    // 状态的其它原型打架。所以写镜头，不写人人能认领的夸奖。
    '快热带动型': '你一进门，屋里的音量会先松一下。',
    '稳场推进型': '你在的时候，房间不会突然散掉。',
    '熟了更有火花型': '第一眼的你，比真实的你安静半格。',
    '灵感破冰型': '你说的话常常不是最响的那句，是最让人想接的那句。',
    '慢热深聊型': '你在人群里的前半小时，看起来像在等什么。',
    '低耗观察型': '进一个房间，你会先看一圈，再决定说不说。',
    '局内升温型': '刚开始话不多，后来满桌都在听你说。',
  };

  /**
   * One move per state, phrased as something the reader can say or do once.
   * Naming a pattern without offering an exit leaves people seen but not
   * helped; this is the exit, and it stays inside the same copy contract as the
   * rest of the reading (no 「下次/局/活动/开场/破冰」).
   */
  const practiceByState: Record<string, string> = {
    '快热带动型': '话别说满，留点空给别人。你停两秒，天不会塌。',
    '稳场推进型': '第一次开口就说“这个我需要搭把手”。没人会因此觉得你不行。',
    '熟了更有火花型': '你可以在第一面丢一个没答案的问题给别人，比留联系方式好用。',
    '灵感破冰型': '说完点子加一句“你觉得呢”，让对方接得上。不然大家只记得点子。',
    '慢热深聊型': '早一点说“我慢热，但我想聊”。你说完这句，等你的人就不着急了。',
    '低耗观察型': '看够一圈，挑一个人问一个具体的问题。“你这杯是什么”也算。',
    '局内升温型': '进门先跟一个人说上三句。不用有意思，三句够你先落地。',
  };

  /**
   * Two identity systems meet on this screen: the 12 archetypes (poster, hero
   * title) and these seven behavioural states (the reading). Threshold-only
   * derivation disagreed with the registry's own declaration for 8 of the 12
   * archetypes, so the card printed one name while the reading described
   * another person. Resolution order:
   *
   *   1. A single archetype at medium+ confidence → the registry's declared
   *      stateLabel wins; it was authored with that animal in mind.
   *   2. Blended or low confidence → the threshold derivation wins, because
   *      the registry has no declaration for a mix or a coin-flip.
   */
  const declaredStateLabel = getDeclaredStateLabel(input.archetype);
  const stateLabel =
    declaredStateLabel && snapshotByState[declaredStateLabel] && !isBlendMatch(input) && confidence.band !== 'low'
      ? declaredStateLabel
      : derivedStateLabel;

  const copy = snapshotByState[stateLabel];
  // The name printed on the card is explained for every known archetype, blends
  // included. A blended result still shows one name in the title, and leaving
  // that name undecoded is what made the reading open mid-thought.
  const archetypeReading = getArchetypeReading(input.archetype);
  // The four layers stay single-archetype only: a blend has two animals, and the
  // threshold-derived state copy describes the mix without picking a winner.
  const readingLayers = isBlendMatch(input) ? null : archetypeReading;
  const traitReading = buildTraitReading(input);
  // The exit follows the animal when there is one. A state bucket covers three
  // archetypes, so its advice has to fit all three — which is why the closing
  // line could tell a 慢热 reader "我刚才是慢的" when they were never fast.
  const practiceLine = readingLayers?.practice ?? practiceByState[stateLabel] ?? '';

  return {
    stateLabel,
    confidenceBand: confidence.band,
    confidenceInstruction: confidence.instruction,
    definitionLine: archetypeReading?.definition ?? verdictByState[stateLabel] ?? '',
    verdictLine: archetypeReading?.verdict ?? verdictByState[stateLabel] ?? '',
    sceneLens: readingLayers?.signal ?? copy.sceneLens,
    mechanismLine: readingLayers?.mechanism ?? copy.mechanism,
    misreadLine: readingLayers?.misread ?? copy.misread,
    conditionLine: readingLayers?.condition ?? copy.condition,
    traitLens: traitReading.traitLens,
    tensionLine: traitReading.tensionLine,
    practiceLine,
    // Legacy alias: the API still carries `microAction`, and older consumers
    // render it as one closing line. It now carries the reader's exit line —
    // the same slot the field was originally created for — instead of
    // duplicating conditionLine.
    microAction: practiceLine,
    socialRole: copy.socialRole,
    bestScene: copy.bestScene,
    headlineHint: copy.headlineHint,
    shareLineHint: copy.shareLineHint,
  };
}

function getRankedTraits(input: ArchetypeAnalysisInput): Array<{ name: string; score: number }> {
  return Object.entries(input.traitScores)
    .map(([key, value]) => ({
      name: traitLabels[key as keyof typeof traitLabels],
      score: normalizeTraitScore(value),
    }))
    .sort((a, b) => b.score - a.score);
}

type TraitKey = keyof ArchetypeAnalysisInput['traitScores'];

/** Within-person bands. V4 trait scores are normalised per reader, not against
 *  a population, so an absolute cut told most people they were "in the middle"
 *  three times over and gave them nothing to recognise. The reading now ranks
 *  the six against each other and says what that shape looks like. */
const TRAIT_ALL_HIGH = 68;
const TRAIT_ALL_LOW = 45;

/** Tie-break order comes from the shared trait contract, so the prose and the
 *  grid can never rank the same profile differently. */

/**
 * What each dimension looks like in behaviour, per band.
 *
 * The reading has to touch all six dimensions: the test costs the reader a
 * dozen-plus questions, and a reading that never names what those questions
 * measured feels like it was written before they answered. These glosses are
 * deliberately phrased as observable behaviour ("答应下来的事，你会自己落地")
 * instead of trait vocabulary, so the six-dimension coverage reads as analysis
 * rather than as a score table.
 */
const TRAIT_BEHAVIOUR: Record<TraitKey, Record<'high' | 'mid' | 'low', string>> = {
  affinity: {
    high: '别人有事，常先来找你商量',
    mid: '你先看对方是谁，再决定帮到什么程度',
    low: '不熟的人，你不会先开口',
  },
  openness: {
    high: '没试过的店、没走过的路，你会想去一次',
    mid: '别人推荐的新东西，你会试一半',
    low: '比起没去过的，你更愿意去吃过的那几家',
  },
  conscientiousness: {
    high: '答应下来的事，你会记到做完',
    mid: '该你做的你会做，但不喜欢被催',
    low: '临场看情况再定，比提前排好自在',
  },
  emotionalStability: {
    high: '事情突然变了，你的语速和表情都还在',
    mid: '你会跟着起伏，但很快能回来',
    low: '事情一紧，你的表情先变',
  },
  extraversion: {
    high: '人一多，你通常是先开口的那个',
    mid: '你先听半场，再决定说不说',
    low: '你先听，话留在后面',
  },
  positivity: {
    high: '一件事，你先看见它好的那一面',
    mid: '你不打鸡血，也不泼冷水',
    low: '你先想风险，再想好处',
  },
};

/** What has to happen before the lowest dimension shows up. Never a deficit. */
const TRAIT_LATE_CONDITION: Record<TraitKey, string> = {
  affinity: '跟人熟了',
  openness: '这事有过先例',
  conscientiousness: '截止时间近了',
  emotionalStability: '事情过去了',
  extraversion: '话题落到你熟的',
  positivity: '风险看清了',
};

/**
 * The trait layer of the reading — see buildTraitReading below.
 */

/**
 * The trait layer of the reading — the evidence under the mechanism.
 *
 * Two things changed on 2026-12-01:
 *   1. Each end reads its OWN band. The gloss used to be chosen by the
 *      whole-profile flags (all-high / all-low), so a 63 was handed the mid
 *      gloss while the sentence called that same dimension 最省力 — the card
 *      praised a habit and then described someone lukewarm about it.
 *   2. No deficit ranking. The quiet end is described, not scored: a within-
 *      person ordering is not a verdict against a norm, and 最费劲 turned a
 *      description into one. The ordering itself survives as its own beat,
 *      where it can say something the shape beat did not.
 */
interface RankedTraitEntry {
  key: TraitKey;
  label: string;
  score: number;
}

function getRankedTraitEntries(input: ArchetypeAnalysisInput): RankedTraitEntry[] {
  return READING_TRAIT_ORDER
    .map((key, order) => ({
      key,
      order,
      label: traitLabels[key],
      score: normalizeTraitScore(input.traitScores[key] ?? 50),
    }))
    .sort((a, b) => (b.score - a.score) || (a.order - b.order))
    .map(({ key, label, score }) => ({ key, label, score }));
}

function getTraitBand(score: number): 'high' | 'mid' | 'low' {
  return score >= TRAIT_ALL_HIGH ? 'high' : score <= TRAIT_ALL_LOW ? 'low' : 'mid';
}

interface TraitReadingParts {
  most: RankedTraitEntry;
  second: RankedTraitEntry;
  least: RankedTraitEntry;
  allHigh: boolean;
  allLow: boolean;
}

function getTraitReadingParts(input: ArchetypeAnalysisInput): TraitReadingParts {
  const ranked = getRankedTraitEntries(input);
  const [most, second] = ranked;
  const least = ranked[ranked.length - 1];

  // A profile where every score is high (or every score is low) has no real
  // "weakest" dimension — naming one would invent a deficit.
  return {
    most,
    second,
    least,
    allHigh: least.score >= TRAIT_ALL_HIGH,
    allLow: most.score <= TRAIT_ALL_LOW,
  };
}

function buildTraitReading(input: ArchetypeAnalysisInput): { traitLens: string; tensionLine: string } {
  const { most, second, least, allHigh, allLow } = getTraitReadingParts(input);

  const opener = allHigh
    ? `六项都在高位，${most.label}和${second.label}最明显。`
    : allLow
      ? `六项都没有特别高，${most.label}和${second.label}相对明显。`
      : `六项里，${most.label}和${second.label}最明显。`;

  // Three ends: the top two, then the quiet one. Naming the middle three
  // without describing them was filler — a table of contents for a paragraph
  // that never arrived.
  const traitLens =
    `${opener}${TRAIT_BEHAVIOUR[most.key][getTraitBand(most.score)]}。` +
    `${TRAIT_BEHAVIOUR[second.key][getTraitBand(second.score)]}。` +
    `${TRAIT_BEHAVIOUR[least.key][getTraitBand(least.score)]}。`;

  // Timing, not cause: the test ranks the six against each other, it does not
  // prove that one produced the archetype. All-high has no late dimension, so
  // do not claim one arrives later just to fill the beat.
  const tensionLine = allHigh
    ? `六项都在高位，别人先看见的是你的${most.label}，${least.label}也看得见。`
    : allLow
      ? `六项都没有特别高，别人先看见的是你的${most.label}。`
      : `别人先看见的是你的${most.label}。${least.label}要等${TRAIT_LATE_CONDITION[least.key]}，才看得见。`;

  return { traitLens, tensionLine };
}

/**
 * The prompt used to receive complete curated sentences and was told "use your
 * own words". A model can satisfy that instruction by paraphrasing the sentence
 * skeleton, which is how twelve reports ended up sharing the same cadence.
 * Splitting prose into facts removes the sentence as a unit of imitation.
 *
 * Splits on full stops, semicolons and commas outside Chinese quotes so quoted
 * speech stays intact.
 */
function splitFactFragments(text: string): string[] {
  const fragments: string[] = [];
  let buffer = '';
  let quoteDepth = 0;

  const flush = () => {
    const fragment = buffer.trim();
    if (fragment.length >= 2) {
      fragments.push(fragment);
    }
    buffer = '';
  };

  for (const char of text) {
    if (char === '“' || char === '「') {
      quoteDepth += 1;
    } else if (char === '”' || char === '」') {
      quoteDepth = Math.max(0, quoteDepth - 1);
    }

    if (quoteDepth === 0 && (char === '。' || char === '；' || char === '，')) {
      flush();
      continue;
    }

    buffer += char;
  }

  flush();
  return fragments;
}

function toFactFragments(text: string): string[] {
  const fragments = splitFactFragments(text);
  if (fragments.length > 0) {
    return fragments;
  }
  const trimmed = text.trim();
  return trimmed.length > 0 ? [trimmed] : [];
}

function buildReadingFactCard(
  input: ArchetypeAnalysisInput,
  snapshot: DerivedSocialSnapshot
): ReadingFactCard {
  const { most, second, least, allHigh, allLow } = getTraitReadingParts(input);

  const shapeFacts = [
    ...(allHigh ? ['六项整体都在高位'] : allLow ? ['六项都不太外露'] : []),
    `六项里最明显的：${most.label}、${second.label}`,
    `${most.label}：${TRAIT_BEHAVIOUR[most.key][getTraitBand(most.score)]}`,
    `${second.label}：${TRAIT_BEHAVIOUR[second.key][getTraitBand(second.score)]}`,
    `最少出现的：${least.label}；${TRAIT_BEHAVIOUR[least.key][getTraitBand(least.score)]}`,
  ];

  const beats: ReadingFactCardBeat[] = [
    {
      order: 1,
      key: 'name',
      source: 'archetype',
      label: READING_BEAT_LABELS.name,
      instruction: '写一个具体场景或动作，让读者自己知道这个称呼指什么。不要先解释名字，名字是把手，不是原因。',
      facts: toFactFragments(snapshot.definitionLine),
      constraints: [
        '不要用「这名字」「这个称呼」「这三个字」「四个字」开头',
        '不要用「重点不在……，在……」',
        '不要用「说的不是……，是……」',
        '不要用「「X」不是 A。是 B。」',
        '不要写成「因为你是 X 型所以你…」',
        '第一拍必须让读者知道这个称呼指什么',
      ],
    },
    {
      order: 2,
      key: 'scene',
      source: 'archetype',
      label: READING_BEAT_LABELS.scene,
      instruction: '在人群里，别人先感知到你什么。写一个具体场面，不解释人格。',
      facts: toFactFragments(snapshot.sceneLens),
      constraints: ['不要写成“你给人的感觉是…”这种总结', '不要出现测试、模型、分数'],
    },
    {
      order: 3,
      key: 'reason',
      source: 'archetype',
      label: READING_BEAT_LABELS.reason,
      instruction: '你的注意力放在哪、靠什么决定要不要投入。只写这一层，不要把六个维度塞进来。',
      facts: toFactFragments(snapshot.mechanismLine),
      constraints: ['不要出现六个维度名、分数、排名', '不要用“这套方式”'],
    },
    {
      order: 4,
      key: 'misread',
      source: 'archetype',
      label: READING_BEAT_LABELS.misread,
      instruction: '写代价，或别人容易误读你的地方。',
      facts: toFactFragments(snapshot.misreadLine),
      constraints: ['不要写成自我批评', '不要用“这套方式”开头'],
    },
    {
      order: 5,
      key: 'condition',
      source: 'archetype',
      label: READING_BEAT_LABELS.condition,
      instruction: '什么样的关系条件让它成立。写关系，不写下一步动作。',
      facts: toFactFragments(snapshot.conditionLine),
      constraints: ['不要用「让你…的，是…」', '不要给下一步动作或建议'],
    },
    {
      order: 6,
      key: 'shape',
      source: 'traits',
      label: READING_BEAT_LABELS.shape,
      instruction: '六项里哪两项最明显、最少出现的那一项平时是什么样、中间三项什么时候才看得见。写相处里看得见的样子。',
      facts: shapeFacts,
      constraints: [
        '不要出现分数、数字、排名',
        '不要逐个点名中间三项；只写它们在什么场合才看得见',
        '不要堆维度名，写相处里看得见的样子',
      ],
    },
    {
      order: 7,
      key: 'order',
      source: 'traits',
      label: READING_BEAT_LABELS.order,
      instruction: '这六项里，哪一项先被看见、哪一项要等什么条件才看得见。只写先后，不解释因果。',
      facts: [
        `先被看见：${most.label}`,
        `后看见：${least.label}`,
        `${least.label}要等的条件：${TRAIT_LATE_CONDITION[least.key]}`,
      ],
      constraints: [
        '只写先后顺序，不解释因果',
        '整篇只在这一拍点一次名字',
        '不要写成建议',
        '不要写“默认”“先出来”“收着”“露头”这类说法',
      ],
    },
    {
      order: 8,
      key: 'practice',
      source: 'archetype',
      label: READING_BEAT_LABELS.practice,
      instruction: '给一个能试的做法，一句具体的话或一个具体动作，读者照着就能做。',
      facts: toFactFragments(snapshot.practiceLine),
      constraints: [
        '具体到一句话或一个动作，读者照着能做',
        '不要写成建议清单',
        '不要用「想动一下的话」开头',
      ],
    },
  ];

  return {
    printedName: `「${archetypeToCn(input.archetype)}」`,
    beats,
  };
}

function getTopArchetypeCandidates(input: ArchetypeAnalysisInput): Array<{
  archetype: string;
  score: number;
  confidence?: number;
}> {
  if (!Array.isArray(input.topArchetypes)) {
    return input.secondaryArchetype
      ? [
          { archetype: input.archetype, score: 100, confidence: input.confidence },
          { archetype: input.secondaryArchetype, score: 92 },
        ]
      : [{ archetype: input.archetype, score: 100, confidence: input.confidence }];
  }

  const normalized = input.topArchetypes
    .filter((item): item is { archetype: string; score: number; confidence?: number } =>
      !!item &&
      typeof item.archetype === 'string' &&
      item.archetype.length > 0 &&
      typeof item.score === 'number' &&
      Number.isFinite(item.score)
    )
    .sort((a, b) => b.score - a.score);

  if (normalized.length === 0) {
    return input.secondaryArchetype
      ? [
          { archetype: input.archetype, score: 100, confidence: input.confidence },
          { archetype: input.secondaryArchetype, score: 92 },
        ]
      : [{ archetype: input.archetype, score: 100, confidence: input.confidence }];
  }

  if (!normalized.some((item) => item.archetype === input.archetype)) {
    normalized.unshift({ archetype: input.archetype, score: normalized[0].score + 1, confidence: input.confidence });
  }

  return normalized;
}

function getBlendSecondaryArchetype(input: ArchetypeAnalysisInput): string | null {
  if (input.secondaryArchetype) return input.secondaryArchetype;
  return getTopArchetypeCandidates(input).find((item) => item.archetype !== input.archetype)?.archetype ?? null;
}

function getTopArchetypeGap(input: ArchetypeAnalysisInput): number | null {
  const candidates = getTopArchetypeCandidates(input);
  if (candidates.length < 2) return null;
  return Math.round((candidates[0].score - candidates[1].score) * 10) / 10;
}

function isBlendMatch(input: ArchetypeAnalysisInput): boolean {
  const scoreGap = getTopArchetypeGap(input);
  if (scoreGap !== null) {
    return scoreGap <= 8;
  }

  return !!getBlendSecondaryArchetype(input) && (input.confidence ?? 1) < HIGH_CONFIDENCE_THRESHOLD;
}

function trimSentence(text: string): string {
  return text.replace(/[。！!？?]+$/g, '').trim();
}

function formatSentence(text: string): string {
  const next = trimSentence(text);
  return next ? `${next}。` : '';
}

function deriveSceneTag(bestScene: string): string {
  // These tags render next to the archetype on the results screen, so they
  // carry the same review rules as body copy — no 「局」.
  if (/人不多|小范围|一两个人|两三个人/.test(bestScene)) return '适合小范围深聊';
  if (/人多一点|热场|热闹/.test(bestScene)) return '适合多人热场';
  if (/主题|交换想法|推进/.test(bestScene)) return '有主题更出彩';
  if (/留白|不吵|慢半拍/.test(bestScene)) return '低耗相处更舒服';
  return '越相处越有戏';
}

function buildExpressionTags(input: ArchetypeAnalysisInput, snapshot: DerivedSocialSnapshot): string[] {
  const tagsByState: Record<string, string[]> = {
    '快热带动型': ['一上桌就熟得快', '热场但不压人'],
    '稳场推进型': ['不抢戏但稳全场', '靠谱感很强'],
    '熟了更有火花型': ['第一眼温和型', '熟了会越来越有戏'],
    '灵感破冰型': ['聊天自带新鲜感', '靠点子打开话题'],
    '慢热深聊型': ['慢热但不冷场', '聊到点上停不下'],
    '低耗观察型': ['先观察再发力', '低耗但会看人'],
    '局内升温型': ['越相处越有戏', '慢半拍但耐聊'],
  };

  const tags = [...(tagsByState[snapshot.stateLabel] ?? ['相处有自己的节奏', '相处久了更舒服'])];
  tags.push(deriveSceneTag(snapshot.bestScene));
  tags.push(isBlendMatch(input) && getBlendSecondaryArchetype(input) ? '有点双原型感' : `${archetypeToCn(input.archetype)}气质`);

  return Array.from(new Set(tags)).slice(0, 4);
}

function buildBlendLine(input: ArchetypeAnalysisInput): string {
  const secondaryArchetype = getBlendSecondaryArchetype(input);
  const primary = archetypeToCn(input.archetype);
  if (!secondaryArchetype || secondaryArchetype === input.archetype) {
    return formatSentence(`${primary}这层底色很清楚，几乎没有别的原型混进来`);
  }

  const secondary = archetypeToCn(secondaryArchetype);
  if (isBlendMatch(input)) {
    return formatSentence(`你底色更像${primary}，熟起来或遇到对频的话题时，会露出一点${secondary}那一面`);
  }

  return formatSentence(`你身上也有一点${secondary}的影子，只是这次更稳定地落在${primary}这边`);
}

function buildWhyThisFits(input: ArchetypeAnalysisInput): string {
  // Report register: state the evidence first, then what it adds up to. The old
  // line ("X 和 Y 最明显，名字解释不了全部的你") was a hedge, not a finding.
  const ranked = READING_TRAIT_ORDER
    .map((key, order) => ({
      key,
      order,
      score: normalizeTraitScore(input.traitScores[key] ?? 50),
    }))
    .sort((a, b) => (b.score - a.score) || (a.order - b.order));
  const [first, second, third] = ranked;
  const primary = archetypeToCn(input.archetype);
  const secondaryArchetype = getBlendSecondaryArchetype(input);

  const blend =
    secondaryArchetype && secondaryArchetype !== input.archetype
      ? isBlendMatch(input)
        ? `次高的${archetypeToCn(secondaryArchetype)}那一面也在，所以不归成单一一种路数。`
        : `次高原型是${archetypeToCn(secondaryArchetype)}，没有盖过主底色。`
      : '';

  // Same band rule as buildTraitReading: each dimension gets the gloss for the
  // band it actually landed in. The earlier `score >= 60 ? high : mid` guard
  // still let a 60-ish profile be described with a 70-point habit.
  const behaviourFor = (key: typeof first.key, score: number) => {
    const band = score >= TRAIT_ALL_HIGH ? 'high' : score <= TRAIT_ALL_LOW ? 'low' : 'mid';
    return TRAIT_BEHAVIOUR[key][band];
  };

  return `${formatSentence(
    `判断依据是三条：${traitLabels[first.key]}最高，${traitLabels[second.key]}紧随其后，${traitLabels[third.key]}在中间，换成相处里的样子，就是${behaviourFor(first.key, first.score)}，${behaviourFor(second.key, second.score)}。三条同时出现，才落到「${primary}」`,
  )}${blend}`.trim();
}

function getCacheKey(input: ArchetypeAnalysisInput): string {
  const confidenceBand = getConfidenceBand(input.confidence).band;
  const topArchetypesKey = getTopArchetypeCandidates(input)
    .slice(0, 2)
    .map((item) => `${item.archetype}:${Math.round(item.score)}`)
    .join('|');
  // Bucket normalized trait scores to the nearest 10 so a mid-test prefetch
  // (replayed from a session with fewer answers) hits the same cache entry as
  // the final completion-time call when the profile has only drifted slightly.
  const traitBucketKey = Object.values(input.traitScores)
    .map((value) => Math.round(normalizeTraitScore(value) / 10) * 10)
    .join('_');
  return `${input.archetype}_${input.secondaryArchetype ?? 'none'}_${confidenceBand}_${topArchetypesKey}_${traitBucketKey}_v${XIAOYUE_PERSONA_PROMPT_VERSION}_${XIAOYUE_CRAFT_PROMPT_VERSION}`;
}

export function buildAnalysisPrompt(input: ArchetypeAnalysisInput): string {
  const { archetype, traitScores } = input;
  const archetypeCn = archetypeToCn(archetype);
  const snapshot = deriveSocialSnapshot(input);
  const readingFactCard = buildReadingFactCard(input, snapshot);
  const rankedCandidates = getTopArchetypeCandidates(input).slice(0, 2);
  const secondaryArchetype = getBlendSecondaryArchetype(input);
  const topGap = getTopArchetypeGap(input);

  const traitSummary = Object.entries(traitScores)
    .map(([key, value]) => `- ${traitLabels[key as keyof typeof traitLabels]}: ${normalizeTraitScore(value)}/100`)
    .join('\n');

  const rankedTraits = getRankedTraits(input);

  const topTraits = rankedTraits.slice(0, 2).map((trait) => trait.name);
  const lowTraits = [...rankedTraits].reverse().slice(0, 2).map((trait) => trait.name);

  return `你在为悦聚 personality result 生成"悦仔分析"文案。已有 Pokémon 风格海报承载"原型视觉感"，这次输出必须走"文字版解读"，不能重复海报上的原型卡、编号、限定、收藏感文案。

读者刚做完测试。他不想听"你下次该怎么表现得更好"，他想知道"我为什么会这样"。所以这段文字只做一件事：把他身上那些自动发生的小动作写出来，让他认出自己。它让人被看见，不教人做人。

用户原型：${archetypeCn}
用户六维特质：
${traitSummary}

高特质：${topTraits.join('、')}
出现得最晚的特质：${lowTraits.join('、')}
推断的当下状态：${snapshot.stateLabel}

## 说话的人是谁
不是咨询师，不是测评报告，是一个坐在你对面、看得挺准的朋友。她先给你一个镜头，再说一句你当时没说出口的话，最后可能带一点不太体面的真相。她不解释机制，不下判断，不给你开方子。

六个手法：
1. 每一拍至少有一个具体的东西：倒扣的手机、停在半空的筷子、递过去的杯子、等人的那两分钟。
2. 句子长短不齐。每一段里至少有一个短句，八个字以内。
3. 允许小算盘、小虚荣、小逃避。可信来自代价，不来自夸奖。
4. 不写“你判断……看的是……”“这套方式”“按场合调度”“关系条件”这种说明书句子。
5. 不要每段都收在一句金句上。允许一句没说完，允许自己改口。
6. 引号里的话必须是真人会说的（“你先点”“我都行”“没什么”），不要写“我刚才是慢的”这种台词。

好坏对照（照这个手感写，不要照抄）：
❌ 你判断一段关系值不值得投入，看的是对方有没有回应你的热情。
✅ 你发消息过去，会顺手把手机扣在桌上。响不响，你其实在听。
❌ 这套方式的代价是，别人容易误读你的慢热。
✅ 别人以为你不想说话。你只是还没决定要不要把这个人放进今天。
❌ 越往后，越能让人看到你的好。
✅ 散场的时候，才有人反应过来：刚才那句好笑的，是你说的。

## 八拍事实卡
八拍顺序不能变。facts 是事实片段，不是可以照抄的句子；不要把它们按原顺序粘成一段，也不要用它们的原措辞。constraints 是这一拍的硬边界。第 1、5、8 拍尤其不能共用句式。
${JSON.stringify(readingFactCard, null, 2)}
角色参考：${snapshot.socialRole}
场景参考：${snapshot.bestScene}
分享短句参考：${snapshot.shareLineHint}
次高原型：${secondaryArchetype ? archetypeToCn(secondaryArchetype) : '无明显次高原型'}
前二原型：${rankedCandidates.map((item) => `${archetypeToCn(item.archetype)}(${Math.round(item.score)})`).join(' / ')}
是否属于边界混合：${isBlendMatch(input) ? '是' : '否'}
前二差值：${topGap ?? '未知'}

置信度层级：${snapshot.confidenceBand}
语气要求：${snapshot.confidenceInstruction}

请严格输出 JSON，不要 markdown，不要代码块，不要额外解释，字段如下：
{
  "headline": "一句可晒的身份签名，12-24字，适合结果页顶部文字，不要直接重复原型名",
  "analysis": "共8段，段与段之间用换行分隔，不要写成一整段。每段1到3句，句长要长短不齐，每段至少有一个八字以内的短句。第1段 解释这个名字：把人按字面理解的意思纠正过来，再落一个具体画面，不要用固定句式；第2段 别人先感知到你什么；第3段 你的注意力放在哪、靠什么决定要不要投入；第4段 代价，或别人容易误读你的地方；第5段 什么样的关系让它成立；第6段 六项里哪两项最明显、最少出现的那一项平时是什么样，不要逐个点名中间的项，不要出现数字；第7段 哪一项先被人看见、哪一项要等什么条件才看得见，不要解释因果，不要提这个名字本身，也不写“默认”“先出来”“收着”“露头”；第8段 一个具体到一句话或一个动作的做法。不要出现分数、测试、模型、AI。",
  "socialRole": "一句话说明你在关系里的角色或价值，不要写成岗位描述",
  "bestScene": "一句话说明什么样的相处场合更适合你，保持“我更适合…”能直接接上的短语形态",
  "microAction": "一句话给出读者能试的做法，具体到一句话或一个动作；不要用“下次”，不要写成建议清单",
  "shareLine": "一句适合复制到评论区/聊天框的分享短句，别和 headline 重复",
  "whyThisFits": "2-3句，像报告一样先给依据再下结论：哪三个维度排在最前、换成相处里是什么样子、合起来为什么落在“X”这个称呼上。不要提模型或分数",
  "expressionTags": ["3到4个适合小红书/朋友圈传播的短标签，每个2到8字，不要带#"]
}

硬性要求：
1. 全部使用第二人称“你”或第一人称分享句，不要写“该用户”
2. 保持悦仔的机智、利落、不油腻，不要鸡汤，不要感叹号，不要过度热情
3. 写具体经历和画面：别人看到什么、你心里在做什么判断。少用抽象人格词（“共情力强”“边界感清晰”这类结论不要当句子用）
4. headline 和 shareLine 必须与海报视觉形成互补：更像一句活人会发出去的话，不要写成海报标题
5. analysis 第 1 段用一个具体场景或动作，让读者自己知道这个称呼指什么；不要先解释名字，不要用“你可能”“也许”这类不确定开头，也不要用“你是那种…的人”“说的不是……，是……”“「X」不是 A。是 B。”“这名字/这个称呼/这三个字/四个字”“重点不在……，在……”这些固定句式
6. analysis 第 5 段落在关系条件上（什么样的关系、什么样的相处才让它成立），不要落到下一步动作，不要给建议，也不要用“让你…的，是…”；第 6 段才写六项形状，第 7 段只写先后，不解释因果，第 8 段给一个能试的做法，具体到一句话或一个动作，不要用“想动一下的话”开头
7. expressionTags 要像人会拿去发内容平台的标签，不要写“人格分析”“MBTI感”这种空词
8. 不出现这些词：社交、局、进局、活动、破冰、下次、第一轮、开场。也不要“但是/不过/然而”接否定，需要转折时用“只是”。同样不要出现这几个说法：${READING_BANNED_SCAFFOLDS.map((item) => '“' + item + '”').join('')}。也不要给六项排名打分，不出现这些词：${READING_DEFICIT_WORDS.join('、')}——某一项出现得晚，就写它长什么样、在什么场合才看得见，不要写它差在哪
9. 只写读者能直接读到的人和事。不要出现“这一拍”“跳过”“混合原型”“没有单独的名字”“创作备注”这类写作过程说明，也不要解释你为什么这样写、为什么这里不展开
10. 每一段都要有一个能拍下来的东西：手机、杯子、门口的位子、停下来的筷子。没有具体东西的段落，重写
11. 引号里的话必须是真人会说的短句。不要写“我刚才是慢的”这种为了说明一个道理而编出来的台词
12. 十二份报告会被并排看。不要每份都从同一个词起句，也不要用同一个结尾；第 1、5、8 段尤其不能共用句式。事实卡里的措辞一律重写。
13. facts 只是事实，不是句式。不要把 facts 按原顺序连成句子，也不要复制 facts 的措辞；每一拍都要用自己的句法重写
14. 标点只用逗号和句号。不要分号、破折号、括号；每一拍收在句号，引号里的短句保持完整
15. whyThisFits、headline、shareLine、socialRole、bestScene、microAction 与正文是同一份报告。写结论，不写对仗：不要用“A 和 B 之间，差的是”比较两个原型，不要写“差的就是那一步”“那一步”“这一步”“这一点”这类没有具体所指的指代，也不要用冒号接“一个……，一个……”。尾行由系统按事实卡生成，不要输出 blendLine 字段`;
}

function extractJsonPayload(content: string): string {
  const candidates = [
    content.trim(),
    content.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim(),
  ].filter((candidate): candidate is string => !!candidate);

  for (const candidate of candidates) {
    try {
      JSON.parse(candidate);
      return candidate;
    } catch {
      // Try next candidate.
    }
  }

  const firstBrace = content.indexOf('{');
  if (firstBrace !== -1) {
    for (let end = content.lastIndexOf('}'); end > firstBrace; end = content.lastIndexOf('}', end - 1)) {
      const candidate = content.slice(firstBrace, end + 1).trim();
      try {
        JSON.parse(candidate);
        return candidate;
      } catch {
        // Keep shrinking until a valid JSON object is found.
      }
    }
  }

  return content.trim();
}

function buildFallbackAnalysisPayload(input: ArchetypeAnalysisInput): Omit<XiaoyueAnalysisResult, 'cached'> {
  const snapshot = deriveSocialSnapshot(input);
  // Confidence shows up as a short calibration prefix instead of a separate
  // "你身上这股 X 的感觉" opening line — the eight beats about the person are
  // the reading, not a label plus commentary.
  const confidencePrefix =
    snapshot.confidenceBand === 'medium'
      ? '多数时候，'
      : snapshot.confidenceBand === 'low'
        ? '这次更偏这一边，'
        : '';

  /**
   * The eight beats, each with the polarity its copy actually has.
   *
   * Polarity is what makes emphasis safe: the client may only accent an
   * `affirming` beat, so the cost paragraph can never light up in brand colour.
   * `shape` and `order` stay separate beats because they answer different
   * questions — what the six dimensions look like side by side, and which one
   * comes before which. Merging them produced the longest beat on the card and
   * dropped the only sentence that explained the grid above it.
   */
  const beats = buildReadingBeats({
    name: { text: snapshot.definitionLine },
    scene: { text: snapshot.sceneLens },
    reason: { text: snapshot.mechanismLine },
    misread: { text: snapshot.misreadLine },
    condition: { text: snapshot.conditionLine },
    shape: { text: snapshot.traitLens },
    order: { text: snapshot.tensionLine },
    practice: { text: snapshot.practiceLine },
  });

  // A curated line that ships a banned word is a copy bug, not a runtime
  // failure: log it and keep serving the reading. The guardrail script fails
  // the build on the same linter, so this only ever fires mid-edit.
  for (const beat of beats) {
    const lint = lintReadingCopy(beat.text);
    if (!lint.ok) {
      logger.warn('[XiaoyueAnalysis] Curated reading beat failed copy lint', {
        archetype: input.archetype,
        beat: beat.key,
        issues: lint.issues,
      });
    }
  }

  return {
    headline: snapshot.headlineHint,
    verdict: snapshot.verdictLine,
    analysis: `${confidencePrefix}${beats.map((beat) => beat.text).join('\n')}`,
    reading: { version: READING_VERSION, beats },
    readingVersion: READING_VERSION,
    socialRole: snapshot.socialRole,
    bestScene: snapshot.bestScene,
    microAction: snapshot.microAction,
    shareLine: snapshot.shareLineHint,
    stateLabel: snapshot.stateLabel,
    whyThisFits: buildWhyThisFits(input),
    blendLine: buildBlendLine(input),
    expressionTags: buildExpressionTags(input, snapshot),
    meta: buildFallbackAIMeta('template_fallback', XIAOYUE_CRAFT_PROMPT_VERSION),
  };
}

// The model occasionally echoes a parenthetical writing note into `analysis`
// (for blends it used to read 「（这一拍跳过，因为你是混合原型…）」) because the
// six-beat reference carried one. A reader must never see the workshop, so such
// asides are removed before the payload leaves this module.
const STAGE_DIRECTION_TOKENS = /跳过|这一拍|混合原型|单独的名字|创作备注|此处略|占位|不展开|这一层|写成一句|不要解释/;

function tidyAsideResidue(line: string): string {
  return line
    // An aside between two clauses leaves a doubled separator.
    .replace(/([，、；：])\s*(?:[，、；：])+/g, '$1')
    // An aside at the head or tail leaves a dangling separator.
    .replace(/^[，、；：,;:]+\s*/, '')
    .replace(/[，、；：]+\s*。/, '。')
    .replace(/。\s*[，、；：]+/, '。')
    .replace(/[（(]\s*[）)]/g, '')
    .trim()
}

function stripStageDirections(analysis: string): string {
  const kept: string[] = [];

  for (const rawLine of analysis.split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line) continue;

    // A line that is nothing but an aside is a note to the writer, not copy.
    // startsWith/endsWith rather than a regex so nested brackets still match.
    const isWholeAside =
      (line.startsWith('（') && line.endsWith('）')) ||
      (line.startsWith('(') && line.endsWith(')'));
    if (isWholeAside && STAGE_DIRECTION_TOKENS.test(line)) continue;

    // Inside a real sentence, drop only the offending aside. Nested brackets
    // fall through to the token sweep below.
    line = tidyAsideResidue(
      line.replace(
        /[（(][^（）()]*[）)]/g,
        (aside) => (STAGE_DIRECTION_TOKENS.test(aside) ? '' : aside)
      )
    );

    // Whatever survived still carries the workshop. A sentence is not worth
    // salvaging if it means shipping stage language.
    if (STAGE_DIRECTION_TOKENS.test(line)) continue;

    // Removing an aside can leave a bare 「。」 behind — punctuation is not a
    // reading beat.
    if (!/[\u4e00-\u9fffA-Za-z0-9]/.test(line)) continue;

    kept.push(line);
  }

  return kept.join('\n');
}

export function parseAnalysisResponse(
  content: string,
  input: ArchetypeAnalysisInput
): Omit<XiaoyueAnalysisResult, 'cached'> {
  const fallback = buildFallbackAnalysisPayload(input);

  try {
    const parsed = JSON.parse(extractJsonPayload(content));
    const result = analysisResponseSchema.safeParse(parsed);

    if (!result.success) {
      // A silent fallback is indistinguishable from a model that worked, so
      // every rejection is logged with its reason and the reader's archetype:
      // a rising fallback rate is the only signal that the prompt drifted.
      logger.warn('[XiaoyueAnalysis] Model payload failed schema, serving curated copy', {
        archetype: input.archetype,
        reason: 'schema',
      });
      return fallback;
    }

    const cleanedAnalysis = stripStageDirections(result.data.analysis);

    // If stripping removed most of the body, the model wrote notes instead of a
    // reading; the curated fallback is the better payload.
    if (cleanedAnalysis.length < ANALYSIS_MIN_LENGTH) {
      logger.warn('[XiaoyueAnalysis] Model output emptied by stage-direction strip, serving curated copy', {
        archetype: input.archetype,
        reason: 'stripped',
      });
      return fallback;
    }

    // The curated fallback is linted at build time; model output was not. Without
    // this gate a prompt drift can reintroduce the shared templates the fallback
    // just removed, and every reader gets the same shape again.
    const readingLint = lintReadingCopy(cleanedAnalysis);
    if (!readingLint.ok) {
      logger.warn('[XiaoyueAnalysis] Model output failed reading lint, serving curated copy', {
        archetype: input.archetype,
        reason: 'reading_lint',
        issues: readingLint.issues,
      });
      return fallback;
    }

    // Beats are only attached when the model produced exactly eight paragraphs.
    // A different count means the prompt drifted; slicing it into eight labelled
    // rows would silently drop or merge a beat. Serving the prose path here made
    // a drifted report look live while the client lost the beat contract, so a
    // count mismatch now falls back to curated copy like every other drift.
    const lines = splitReadingLines(cleanedAnalysis);
    if (lines.length !== READING_BEAT_ORDER.length) {
      logger.warn('[XiaoyueAnalysis] Reading payload does not match the beat contract, serving curated copy', {
        archetype: input.archetype,
        reason: 'beat_contract',
        beatCount: lines.length,
        expected: READING_BEAT_ORDER.length,
      });
      return fallback;
    }

    const beats = buildReadingBeats(
      Object.fromEntries(
        READING_BEAT_ORDER.map((key, index) => [key, { text: lines[index] }])
      ) as Partial<Record<ReadingBeatKey, { text: string }>>
    );

    // Every string the model wrote prints beside a beat, so every string is
    // held to the same register. Each field is repaired in place: one rhetorical
    // sentence is not evidence that the eight beats are wrong, and discarding a
    // whole reading over its footer costs the reader more than it protects.
    // `blendLine` is not repaired here because it is no longer model-authored:
    // the secondary archetype is a measured fact, and the sentence that states
    // it is generated from the fact card, never from the model's imagination.
    const curated: Record<string, string> = {
      headline: fallback.headline,
      socialRole: fallback.socialRole,
      bestScene: fallback.bestScene,
      microAction: fallback.microAction,
      shareLine: fallback.shareLine,
      whyThisFits: fallback.whyThisFits,
    };
    const repair = (
      field: keyof typeof curated,
      text: string,
      options: { requireSecondPerson?: boolean; requireTerminalStop?: boolean } = {},
    ): string => {
      const lint = lintReportCopy(text, options);
      if (lint.ok) return text;
      logger.warn('[XiaoyueAnalysis] Model copy failed the report gate, using curated line', {
        archetype: input.archetype,
        reason: 'report_lint',
        field,
        issues: lint.issues,
      });
      return curated[field] ?? text;
    };

    const headline = repair('headline', result.data.headline);
    const socialRole = repair('socialRole', result.data.socialRole);
    const bestScene = repair('bestScene', result.data.bestScene);
    const microAction = repair('microAction', result.data.microAction);
    const shareLine = repair('shareLine', result.data.shareLine);
    const whyThisFits = repair('whyThisFits', result.data.whyThisFits, {
      requireTerminalStop: true,
    });
    // Tags are fragments a reader can copy, so they carry no terminal stop, but
    // they still cannot smuggle in a template or a comparison.
    const tagsOk = result.data.expressionTags.every((tag) => lintReportCopy(tag).ok);
    if (!tagsOk) {
      logger.warn('[XiaoyueAnalysis] Model tags failed the report gate, using curated tags', {
        archetype: input.archetype,
        reason: 'report_lint',
        field: 'expressionTags',
      });
    }
    const expressionTags = tagsOk ? result.data.expressionTags : fallback.expressionTags;

    return {
      ...result.data,
      headline,
      verdict: fallback.verdict,
      analysis: cleanedAnalysis,
      whyThisFits,
      socialRole,
      bestScene,
      microAction,
      shareLine,
      expressionTags,
      blendLine: buildBlendLine(input),
      reading: { version: READING_VERSION, beats },
      readingVersion: READING_VERSION,
      stateLabel: deriveSocialSnapshot(input).stateLabel,
      meta: buildLiveAIMeta('deepseek', XIAOYUE_CRAFT_PROMPT_VERSION),
    };
  } catch {
    logger.warn('[XiaoyueAnalysis] Model payload was not JSON, serving curated copy', {
      archetype: input.archetype,
      reason: 'parse',
    });
    return fallback;
  }
}

export async function generateXiaoyueAnalysis(
  input: ArchetypeAnalysisInput
): Promise<XiaoyueAnalysisResult> {
  const cacheKey = getCacheKey(input);
  const cached = analysisCache.get(cacheKey);

  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    logger.info('[XiaoyueAnalysis] Cache hit', { archetype: input.archetype });
    const hit = { ...cached.result, cached: true };
    if (!hit.meta) {
      // A cache hit with no meta can only come from a record written before the
      // field existed. The text is still model output, so the trace must read
      // "cached", not "fallback": buildFallbackAIMeta() sets fallbackUsed, and
      // buildAIGCMeta() then forces aiGenerated:false — which hid the AIGC
      // label on text the model actually wrote (2026-11-19).
      hit.meta = {
        ...buildCachedAIMeta(
          new Date(cached.timestamp).toISOString(),
          null,
          XIAOYUE_CRAFT_PROMPT_VERSION,
        ),
        aigc: { aiGenerated: true, labelType: 'ai-generated' },
      };
    }
    return hit;
  }

  const inFlight = inFlightAnalysis.get(cacheKey);
  if (inFlight) {
    logger.info('[XiaoyueAnalysis] Reusing in-flight generation', { archetype: input.archetype });
    return inFlight;
  }

  const running = runAnalysisGeneration(input, cacheKey);
  inFlightAnalysis.set(cacheKey, running);
  try {
    return await running;
  } finally {
    inFlightAnalysis.delete(cacheKey);
  }
}

async function runAnalysisGeneration(
  input: ArchetypeAnalysisInput,
  cacheKey: string
): Promise<XiaoyueAnalysisResult> {
  const systemBase = `${XIAOYUE_PERSONA}\n\n${GENDER_NEUTRAL}`;
  const fallback = buildFallbackAnalysisPayload(input);

  try {
    const craftResult = await generateWithCraftQuality({
      buildPrompt: () => ({
        system: systemBase,
        user: buildAnalysisPrompt(input),
      }),
      callLLM: async (systemPrompt, userPrompt) => {
        const response = await getDeepseekClient().chat.completions.create({
          model: getDeepseekModel('flash'),
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
          temperature: 0.7,
          // deepseek-flash reasons by default; an unchecked chain burns
          // 1100+ tokens and stretches generation past 20s. 'low' collapses
          // reasoning to ~30 tokens — measured 2.4s total, full content.
          reasoning_effort: 'low',
          max_tokens: 2500,
          response_format: { type: 'json_object' },
        });
        return response.choices[0]?.message?.content?.trim() || '';
      },
      parseResult: (rawText: string) => {
        if (!rawText) return null;
        const parsed = parseAnalysisResponse(rawText, input);
        // parseAnalysisResponse returns the curated fallback object on schema,
        // lint, or beat-contract failure. Treating that as a successful parse
        // skipped the retry loop entirely (measured retries: 0 across 24 eval
        // runs), so a recoverable model mistake never got a second attempt.
        return parsed.meta?.fallbackUsed ? null : parsed;
      },
      // Eight-beat reading: the condition lives in beat five, the move in beat
      // eight. 'analysis' would penalise that closing move and retry the model
      // away from the beat this surface is built around.
      context: 'reading',
      extractText: (r: Omit<XiaoyueAnalysisResult, 'cached'>) => r.analysis,
      // Cap retries at 1: each LLM round-trip is ~3-7s, and two extra retries
      // can push a cold generation past the client's 15s request timeout
      // (measured 20s on a retried run). The template fallback is the floor.
      maxRetries: 1,
      fallback,
    });

    let result = craftResult.result;

    // Parsed AI responses do not yet carry observability metadata; attach it now.
    if (!result.meta) {
      result.meta = buildLiveAIMeta('deepseek', XIAOYUE_CRAFT_PROMPT_VERSION);
    }

    // Post-generation content safety check before returning to users.
    const moderation = moderateGeneratedContent(
      [
        { field: 'headline', text: result.headline },
        { field: 'analysis', text: result.analysis },
        { field: 'socialRole', text: result.socialRole },
        { field: 'bestScene', text: result.bestScene },
        { field: 'microAction', text: result.microAction },
        { field: 'shareLine', text: result.shareLine },
        { field: 'whyThisFits', text: result.whyThisFits },
        { field: 'blendLine', text: result.blendLine },
        ...result.expressionTags.map((t, i) => ({ field: `expressionTag_${i}`, text: t })),
      ],
      {
        domain: 'xiaoyue_analysis',
        feature: 'generateXiaoyueAnalysis',
        provider: 'deepseek',
        model: getDeepseekModel('flash'),
        latencyMs: 0,
        promptVersion: XIAOYUE_CRAFT_PROMPT_VERSION,
        enforceReviewVocab: true,
      }
    );

    if (!moderation.safe) {
      logger.warn('[XiaoyueAnalysis] Content safety moderation failed, using fallback', {
        archetype: input.archetype,
        field: moderation.field,
      });
      result = fallback;
    }

    result.meta.aigc = buildAIGCMeta({
      fallbackUsed: result.meta.fallbackUsed,
      labelType: 'ai-generated',
    });

    if (craftResult.passed) {
      analysisCache.set(cacheKey, { result, timestamp: Date.now() });
      logger.info('[XiaoyueAnalysis] Generated + craft passed', {
        archetype: input.archetype,
        craftScore: craftResult.craftScore,
        retries: craftResult.retries,
      });
    } else if (craftResult.exhausted) {
      logger.warn('[XiaoyueAnalysis] Craft max retries exhausted, using best effort', {
        archetype: input.archetype,
        craftScore: craftResult.craftScore,
        issues: craftResult.unresolvedIssues,
      });
      analysisCache.set(cacheKey, { result, timestamp: Date.now() });
    }

    return { ...result, cached: false };
  } catch (error) {
    if (error instanceof Error && error.message.includes('DEEPSEEK_API_KEY')) {
      logger.warn('[XiaoyueAnalysis] DeepSeek disabled, using fallback copy because API key is missing');
    }
    logger.error('[XiaoyueAnalysis] API error', { error: error instanceof Error ? error.message : String(error) });
    fallback.meta.aigc = buildAIGCMeta({ fallbackUsed: true });
    return { ...fallback, cached: false };
  }
}

export function peekCachedAnalysis(
  input: ArchetypeAnalysisInput
): Omit<XiaoyueAnalysisResult, 'cached'> | null {
  const cacheKey = getCacheKey(input);
  const cached = analysisCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.result;
  }
  return null;
}

export async function prefetchAnalysisIfReady(
  input: Omit<ArchetypeAnalysisInput, 'confidence'>,
  confidence: number
): Promise<void> {
  if (confidence < 0.7) {
    logger.info('[XiaoyueAnalysis] Skipping prefetch, confidence too low', { confidence });
    return;
  }

  const cacheKey = getCacheKey({ ...input, confidence });
  if (analysisCache.has(cacheKey)) {
    logger.info('[XiaoyueAnalysis] Already cached, skipping prefetch');
    return;
  }

  logger.info('[XiaoyueAnalysis] Starting background prefetch', { archetype: input.archetype });
  generateXiaoyueAnalysis({ ...input, confidence }).catch(err => {
    logger.error('[XiaoyueAnalysis] Background prefetch failed', { error: err instanceof Error ? err.message : String(err) });
  });
}
