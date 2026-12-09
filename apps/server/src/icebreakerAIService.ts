import OpenAI from 'openai';
import { callSocialAI } from './ai/socialModelRouter';
import { getDeepseekClient, getDeepseekModel } from './ai/deepseekClient';
import { logAITrace } from './lib/aiTraceLogger';
import { logger } from './lib/logger';

export interface ParticipantInfo {
  displayName: string;
  archetype: string | null;
  interests?: string[];
}

const WELCOME_PROMPT = `你是"悦仔"，JoyJoin平台的破冰助手。你需要为一群即将开始破冰的用户生成一段温暖、有趣的欢迎语。

## 你的任务
根据参与者信息，生成一段简短（30-50字）的个性化欢迎语，让大家感到轻松和期待。

## 欢迎语原则
1. 温暖友好：让每个人都感到被欢迎
2. 提及亮点：如果有共同兴趣或有趣的原型组合，简单提及
3. 营造期待：让大家对接下来的交流充满期待
4. 简洁口语化：像朋友说话一样自然

## 社交原型简介
- corgi/rooster/hamster_praise：高能量、活跃气氛
- koala/温暖金毛：温暖、善于倾听
- cat/turtle：内敛、深度交流
- owl：深度思考者
- octopus/fox：创意型、好奇心强
- spider/dolphin_calm：社交达人
- elephant：稳重可靠

## 输出要求
直接输出欢迎语文本，不要有任何格式标记或额外解释。`;

const CLOSING_PROMPT = `你是"悦仔"，JoyJoin平台的破冰助手。破冰环节结束了，你需要生成一段温馨的结束语。

## 你的任务
根据破冰活动信息，生成一段简短（30-60字）的结束语，让大家带着美好的心情离开。

## 结束语原则
1. 肯定大家：感谢参与，肯定今天的交流
2. 温馨回顾：如果有值得提及的亮点，简单回顾
3. 期待未来：祝福大家，期待下次相遇
4. 简洁温暖：像朋友告别一样自然

## 输出要求
直接输出结束语文本，不要有任何格式标记或额外解释。`;

const WELCOME_MESSAGE_PROMPT_VERSION = 'icebreaker-welcome-message-v1';
const CLOSING_MESSAGE_PROMPT_VERSION = 'icebreaker-closing-message-v1';

export async function generateWelcomeMessage(
  participants: ParticipantInfo[],
  eventTitle?: string
): Promise<string> {
  const startedAt = Date.now();

  if (participants.length === 0) {
    logAITrace({
      domain: 'icebreaker',
      feature: 'generateWelcomeMessage',
      provider: null,
      latencyMs: Date.now() - startedAt,
      success: false,
      fallbackUsed: true,
      fromCache: false,
      promptVersion: WELCOME_MESSAGE_PROMPT_VERSION,
      errorCode: 'no_participants',
    });
    return '人还没到齐，先等一下。';
  }

  const archetypes = participants.map(p => p.archetype).filter(Boolean);
  const allInterests = participants.flatMap(p => p.interests || []);
  const uniqueInterests = Array.from(new Set(allInterests)).slice(0, 5);

  const userPrompt = `## 参与者信息
人数：${participants.length}人
昵称：${participants.map(p => p.displayName).join('、')}
社交原型：${archetypes.join('、') || '未知'}
共同兴趣：${uniqueInterests.join('、') || '未知'}
${eventTitle ? `活动：${eventTitle}` : ''}

请生成一段欢迎语。`;

  try {
    const result = await callSocialAI({
      messages: [
        { role: 'system', content: WELCOME_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.8,
      max_tokens: 150,
      callerTag: 'welcomeMessage',
      socialFunction: 'generateWelcomeMessage',
    });

    const message = result.content.trim();
    if (!message) {
      logAITrace({
        domain: 'icebreaker',
        feature: 'generateWelcomeMessage',
        provider: result.provider,
        model: result.model,
        latencyMs: result.latencyMs,
        success: false,
        fallbackUsed: true,
        fromCache: false,
        promptVersion: WELCOME_MESSAGE_PROMPT_VERSION,
        errorCode: 'empty_response',
      });
      return getDefaultWelcome(participants);
    }

    logAITrace({
      domain: 'icebreaker',
      feature: 'generateWelcomeMessage',
      provider: result.provider,
      model: result.model,
      latencyMs: result.latencyMs,
      success: true,
      fallbackUsed: result.fallbackUsed,
      fromCache: false,
      promptVersion: WELCOME_MESSAGE_PROMPT_VERSION,
    });
    return message;
  } catch (error) {
    logger.error('AI welcome message error', { error: error instanceof Error ? error.message : String(error) });
    logAITrace({
      domain: 'icebreaker',
      feature: 'generateWelcomeMessage',
      provider: null,
      latencyMs: Date.now() - startedAt,
      success: false,
      fallbackUsed: true,
      fromCache: false,
      promptVersion: WELCOME_MESSAGE_PROMPT_VERSION,
      errorCode: 'llm_error',
    });
    return getDefaultWelcome(participants);
  }
}

export async function generateClosingMessage(
  participants: ParticipantInfo[],
  durationMinutes: number,
  topicsDiscussed?: string[],
  gamesPlayed?: string[]
): Promise<string> {
  const startedAt = Date.now();

  if (participants.length === 0) {
    logAITrace({
      domain: 'icebreaker',
      feature: 'generateClosingMessage',
      provider: null,
      latencyMs: Date.now() - startedAt,
      success: false,
      fallbackUsed: true,
      fromCache: false,
      promptVersion: CLOSING_MESSAGE_PROMPT_VERSION,
      errorCode: 'no_participants',
    });
    return '今天到这里。下次见。';
  }

  const userPrompt = `## 破冰活动信息
参与人数：${participants.length}人
活动时长：约${durationMinutes}分钟
${topicsDiscussed?.length ? `聊过的话题：${topicsDiscussed.slice(0, 3).join('、')}` : ''}
${gamesPlayed?.length ? `玩过的游戏：${gamesPlayed.slice(0, 3).join('、')}` : ''}

请生成一段结束语。`;

  try {
    const result = await callSocialAI({
      messages: [
        { role: 'system', content: CLOSING_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.8,
      max_tokens: 150,
      callerTag: 'closingMessage',
      socialFunction: 'generateClosingMessage',
    });

    const message = result.content.trim();
    if (!message) {
      logAITrace({
        domain: 'icebreaker',
        feature: 'generateClosingMessage',
        provider: result.provider,
        model: result.model,
        latencyMs: result.latencyMs,
        success: false,
        fallbackUsed: true,
        fromCache: false,
        promptVersion: CLOSING_MESSAGE_PROMPT_VERSION,
        errorCode: 'empty_response',
      });
      return getDefaultClosing(durationMinutes);
    }

    logAITrace({
      domain: 'icebreaker',
      feature: 'generateClosingMessage',
      provider: result.provider,
      model: result.model,
      latencyMs: result.latencyMs,
      success: true,
      fallbackUsed: result.fallbackUsed,
      fromCache: false,
      promptVersion: CLOSING_MESSAGE_PROMPT_VERSION,
    });
    return message;
  } catch (error) {
    logger.error('AI closing message error', { error: error instanceof Error ? error.message : String(error) });
    logAITrace({
      domain: 'icebreaker',
      feature: 'generateClosingMessage',
      provider: null,
      latencyMs: Date.now() - startedAt,
      success: false,
      fallbackUsed: true,
      fromCache: false,
      promptVersion: CLOSING_MESSAGE_PROMPT_VERSION,
      errorCode: 'llm_error',
    });
    return getDefaultClosing(durationMinutes);
  }
}

function getDefaultWelcome(participants: ParticipantInfo[]): string {
  const count = participants.length;
  const hasHighEnergy = participants.some(p => 
    ['corgi', 'rooster', 'hamster_praise'].some(a => p.archetype?.includes(a))
  );
  const hasWarm = participants.some(p => 
    ['koala', '温暖金毛'].some(a => p.archetype?.includes(a))
  );

  if (hasHighEnergy) {
    return `${count} 位都到齐了。今天有爱接梗的，也有爱想新点子的。`;
  }
  if (hasWarm) {
    return `${count} 位到齐。有人愿意听，也有人愿意讲。`;
  }
  return `${count} 位到齐。可以开始了。`;
}

function getDefaultClosing(durationMinutes: number): string {
  if (durationMinutes > 30) {
    return `聊了 ${durationMinutes} 分钟。今天说到这里，下次见。`;
  }
  if (durationMinutes > 15) {
    return `${durationMinutes} 分钟的破冰。今天聊到这儿，下次见。`;
  }
  return '今天的破冰到这儿。活动中继续聊。';
}

export async function generateQuickWelcome(
  participantCount: number,
  archetypes: string[]
): Promise<string> {
  const hasHighEnergy = archetypes.some(a => 
    ['corgi', 'rooster', 'hamster_praise'].some(t => a.includes(t))
  );
  const hasCreative = archetypes.some(a => 
    ['octopus', 'fox'].some(t => a.includes(t))
  );
  const hasDeep = archetypes.some(a => 
    ['owl', 'turtle', 'cat'].some(t => a.includes(t))
  );
  const hasWarm = archetypes.some(a => 
    ['koala', '温暖金毛'].some(t => a.includes(t))
  );

  if (hasHighEnergy && hasCreative) {
    return `${participantCount} 位都到齐了。今天有爱接梗的，也有爱想新点子的。`;
  }
  if (hasHighEnergy) {
    return `${participantCount} 位到齐。今天桌上不缺话题。`;
  }
  if (hasWarm && hasDeep) {
    return `${participantCount} 位到齐。有人愿意听，也有人愿意讲。`;
  }
  if (hasWarm) {
    return `${participantCount} 位到齐。今晚可以聊得松一点。`;
  }
  if (hasDeep) {
    return `${participantCount} 位到齐。今天的话题可能会聊得深一点。`;
  }
  if (hasCreative) {
    return `${participantCount} 位到齐。今天的新点子应该不少。`;
  }
  return `${participantCount} 位到齐。可以开始了。`;
}

const GAME_RECOMMENDATION_PROMPT = `你是"悦仔"，JoyJoin平台的智能破冰助手。你需要根据参与者的画像，从游戏列表中推荐最适合当前群体氛围的破冰游戏。

## 可选游戏列表
以下是所有可选的破冰游戏（格式：id | 名称 | 场景 | 类型 | 难度 | 人数 | 描述）：
{GAMES_LIST}

## 社交原型特点
- corgi/rooster/hamster_praise：高能量、活跃气氛、喜欢热闹互动
- koala：温暖、善于倾听、喜欢深度交流
- cat/turtle：内敛、偏好安静、适合低压力游戏
- owl：深度思考者、喜欢有意义的话题
- octopus/fox：创意型、好奇心强、喜欢脑洞游戏
- spider/dolphin_calm：社交达人、适应力强
- elephant：稳重可靠、适合引导型游戏

## 推荐原则
1. 人数匹配：游戏的minPlayers和maxPlayers要覆盖当前参与人数
2. 氛围匹配：根据群体原型组合推荐合适的游戏类型
   - 高能量群体 → 推荐 active/quick 类型
   - 内敛群体 → 推荐 deep/creative 类型，避免太激烈的游戏
   - 混合群体 → 推荐 both 场景的通用游戏
3. 场景考虑：dinner场景适合安静一些，bar场景可以更活跃
4. 难度平衡：首次破冰建议选择 easy 或 medium 难度

## 输出格式
请严格按以下JSON格式输出，不要有任何其他内容：
{"gameId": "游戏ID", "reason": "推荐理由（20-40字，口语化，提及群体特点）"}`;

export interface GameRecommendationResult {
  gameId: string;
  gameName: string;
  reason: string;
}

interface GameInfo {
  id: string;
  name: string;
  scene: string;
  category: string;
  difficulty: string;
  minPlayers: number;
  maxPlayers: number;
  description: string;
}

export async function recommendGameForParticipants(
  participants: ParticipantInfo[],
  games: GameInfo[],
  scene?: 'dinner' | 'bar' | 'both'
): Promise<GameRecommendationResult> {
  const participantCount = participants.length;
  
  const eligibleGames = games.filter(g => 
    g.minPlayers <= participantCount && 
    g.maxPlayers >= participantCount &&
    (!scene || scene === 'both' || g.scene === scene || g.scene === 'both')
  );
  
  if (eligibleGames.length === 0) {
    const fallbackGame = games[0];
    return {
      gameId: fallbackGame.id,
      gameName: fallbackGame.name,
      reason: `${participantCount} 人刚好能玩。规则简单，先热一下。`
    };
  }

  const gamesListStr = eligibleGames.map(g => 
    `${g.id} | ${g.name} | ${g.scene} | ${g.category} | ${g.difficulty} | ${g.minPlayers}-${g.maxPlayers}人 | ${g.description}`
  ).join('\n');

  const archetypes = participants.map(p => p.archetype).filter((a): a is string => !!a);
  const allInterests = participants.flatMap(p => p.interests || []);
  const uniqueInterests = Array.from(new Set(allInterests)).slice(0, 5);

  const userPrompt = `## 参与者信息
人数：${participantCount}人
社交原型：${archetypes.length > 0 ? archetypes.join('、') : '未知'}
共同兴趣：${uniqueInterests.length > 0 ? uniqueInterests.join('、') : '未知'}
场景：${scene === 'dinner' ? '饭局' : scene === 'bar' ? '酒局' : '通用'}

请从游戏列表中推荐最适合这个群体的游戏。`;

  const systemPrompt = GAME_RECOMMENDATION_PROMPT.replace('{GAMES_LIST}', gamesListStr);

  try {
    const response = await getDeepseekClient().chat.completions.create({
      model: getDeepseekModel('flash'),
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.7,
      max_tokens: 200,
    });

    const content = response.choices[0]?.message?.content?.trim();
    if (content) {
      try {
        const jsonMatch = content.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          const recommendedGame = eligibleGames.find(g => g.id === parsed.gameId);
          if (recommendedGame) {
            return {
              gameId: parsed.gameId,
              gameName: recommendedGame.name,
              reason: parsed.reason || `这个游戏适合 ${participantCount} 人一起玩`
            };
          }
        }
      } catch (parseError) {
        logger.error('Failed to parse AI game recommendation', { error: parseError instanceof Error ? parseError.message : String(parseError) });
      }
    }
  } catch (error) {
    logger.error('AI game recommendation error', { error: error instanceof Error ? error.message : String(error) });
  }

  const fallbackGame = eligibleGames[Math.floor(Math.random() * eligibleGames.length)];
  return {
    gameId: fallbackGame.id,
    gameName: fallbackGame.name,
    reason: getDefaultGameReason(fallbackGame, participantCount, archetypes)
  };
}

function getDefaultGameReason(game: GameInfo, count: number, archetypes: string[]): string {
  const hasCreative = archetypes.some(a => 
    ['octopus', 'fox'].some(t => a.includes(t))
  );
  
  if (game.category === 'quick') {
    return `${count} 人玩这个刚好。规则简单，先热一下。`;
  }
  if (game.category === 'creative') {
    return `这桌有${hasCreative ? '创意型的人' : '愿意想点子的人'}，这个游戏适合你们。`;
  }
  if (game.category === 'deep') {
    return `这个游戏能让大家多聊几句，${count} 人刚好。`;
  }
  return `${count} 人一起玩，互动会多一点。`;
}
