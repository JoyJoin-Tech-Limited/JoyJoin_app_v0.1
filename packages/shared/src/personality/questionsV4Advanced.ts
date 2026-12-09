/**
 * V4 Adaptive Assessment - Advanced Questions (O dimension + forced choice + confusion pairs)
 */

import { AdaptiveQuestion } from './types';

export const questionsV4Advanced: AdaptiveQuestion[] = [
  {
    id: "Q75",
    level: 2,
    category: "新观点接纳",
    scenarioText: "朋友说了个你没听过、还挺颠覆的观点。",
    questionText: "你的第一反应是？",
    primaryTraits: ["O", "C", "E"],
    discriminationIndex: 0.46,
    options: [
      {
        value: "A",
        text: "这个角度有意思",
        traitScores: { A: 0, C: -2, E: -1, O: 4, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "有意思，但我想先查证一下",
        traitScores: { A: 0, C: 2, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "这个...我需要时间消化一下",
        traitScores: { A: 0, C: 0, E: 1, O: -1, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "听起来不太靠谱吧？",
        traitScores: { A: 0, C: 0, E: 0, O: -3, X: 0, P: 0 }
      }
    ]
  },
  {
    id: "Q76",
    level: 2,
    category: "艺术体验",
    scenarioText: "朋友带你看先锋艺术展，作品很抽象。",
    questionText: "你的感觉是？",
    primaryTraits: ["O", "A", "P"],
    discriminationIndex: 0.43,
    options: [
      {
        value: "A",
        text: "有意思，想知道ta想说什么",
        traitScores: { A: -1, C: 0, E: 0, O: 4, X: 0, P: 1 }
      },
      {
        value: "B",
        text: "不太懂，但氛围挺特别的",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "有点困惑，但陪朋友看看",
        traitScores: { A: 2, C: 0, E: 0, O: -1, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "真的欣赏不来，想早点走",
        traitScores: { A: -1, C: 0, E: 0, O: -3, X: 0, P: -1 }
      }
    ]
  },
  {
    id: "Q77",
    level: 2,
    category: "探索欲望",
    scenarioText: "旅行时，你有半天自由活动时间。",
    questionText: "你更想怎么安排？",
    primaryTraits: ["O", "C", "X"],
    discriminationIndex: 0.47,
    options: [
      {
        value: "A",
        text: "随便走走，看到有趣的就进去",
        traitScores: { A: 0, C: -1, E: -1, O: 2, X: -1, P: 0 }
      },
      {
        value: "B",
        text: "查好几个小众地方，按顺序走",
        traitScores: { A: 0, C: 1, E: -1, O: 1, X: 1, P: 0 }
      },
      {
        value: "C",
        text: "去大众点评上评分最高的地方",
        traitScores: { A: 0, C: 1, E: 0, O: -1, X: 1, P: 0 }
      },
      {
        value: "D",
        text: "找个舒服的咖啡馆待着，不想到处跑",
        traitScores: { A: 0, C: -1, E: 2, O: -2, X: -1, P: 0 }
      }
    ]
  },

  // 注意力检查题
  {
    id: "Q69",
    level: 2,
    category: "注意力检查",
    scenarioText: "这是一道用于确保你认真作答的检测题。",
    questionText: "请选择下方第三个选项。",
    primaryTraits: ["C"],
    isAttentionCheck: true,
    options: [
      {
        value: "A",
        text: "我选择这个选项",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "我选择这个选项",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "我选择这个选项",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "我选择这个选项",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 0 }
      }
    ]
  },

  // ==================== 强制选择权衡题 (Q84-Q89) ====================
  // 这类题目强制用户在两个积极特质之间做选择，帮助区分相似原型
  
  {
    id: "Q84",
    level: 2,
    category: "权衡选择-亲和vs开放",
    scenarioText: "朋友想尝试一家评价两极分化的新餐厅，你内心更倾向...",
    questionText: "",
    primaryTraits: ["A", "O"],
    isForcedChoice: true,
    options: [
      {
        value: "A",
        text: "顺着朋友，ta开心比较重要",
        traitScores: { A: 3, C: -1, E: -1, O: -1, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "建议去另一家更稳妥的选择，避免踩雷",
        traitScores: { A: 0, C: 3, E: 0, O: -2, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "好奇心驱动！评价两极反而更想亲自验证",
        traitScores: { A: -2, C: -1, E: -1, O: 3, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "无所谓，反正是一起吃饭，去哪都行",
        traitScores: { A: -1, C: -1, E: 2, O: 0, X: 0, P: 0 }
      }
    ]
  },
  {
    id: "Q85",
    level: 2,
    category: "权衡选择-外向vs情绪稳定",
    scenarioText: "连着三天都有局，第四天又有一场重要的。",
    questionText: "你会？",
    primaryTraits: ["X", "E"],
    isForcedChoice: true,
    options: [
      {
        value: "A",
        text: "去，人越多我越起劲",
        traitScores: { A: 0, C: 0, E: -3, O: 0, X: 3, P: 3 }
      },
      {
        value: "B",
        text: "去，但早点走",
        traitScores: { A: 0, C: 2, E: 1, O: 0, X: -1, P: -1 }
      },
      {
        value: "C",
        text: "推掉，得缓缓",
        traitScores: { A: 0, C: 0, E: 4, O: 0, X: -3, P: -2 }
      },
      {
        value: "D",
        text: "硬撑也去，怕错过",
        traitScores: { A: 0, C: -2, E: -2, O: 0, X: 1, P: 0 }
      }
    ]
  },
  {
    id: "Q86",
    level: 2,
    category: "权衡选择-亲和vs正能量",
    scenarioText: "同一件事，朋友已经抱怨第三次了。",
    questionText: "你通常？",
    primaryTraits: ["A", "P"],
    isForcedChoice: true,
    options: [
      {
        value: "A",
        text: "接着听，ta需要有人听",
        traitScores: { A: 3, C: -1, E: 1, O: 0, X: 0, P: -2 }
      },
      {
        value: "B",
        text: "有点烦，但表面还应付着",
        traitScores: { A: -1, C: -1, E: 1, O: 0, X: 0, P: -3 }
      },
      {
        value: "C",
        text: "慢慢把话题岔开",
        traitScores: { A: 0, C: 0, E: -1, O: 0, X: 0, P: 1 }
      },
      {
        value: "D",
        text: "说：要不我们想想怎么解决",
        traitScores: { A: -2, C: 2, E: -1, O: 0, X: 0, P: 4 }
      }
    ]
  },
  {
    id: "Q87",
    level: 2,
    category: "权衡选择-开放vs责任心",
    scenarioText: "团队项目快到deadline，这时有个很吸引你的新想法冒出来。",
    questionText: "你会？",
    primaryTraits: ["O", "C"],
    isForcedChoice: true,
    options: [
      {
        value: "A",
        text: "先做完手头的，新想法记下来",
        traitScores: { A: 0, C: 3, E: 0, O: -2, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "立刻跟团队分享，说不定能让项目更出彩",
        traitScores: { A: 0, C: -3, E: -1, O: 4, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "自己先快速验证可行性，再决定是否提出",
        traitScores: { A: 0, C: 0, E: -1, O: 1, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "觉得现阶段改动太冒险，放弃这个想法",
        traitScores: { A: 0, C: 0, E: 2, O: -3, X: 0, P: 0 }
      }
    ]
  },
  {
    id: "Q88",
    level: 2,
    category: "权衡选择-外向vs亲和",
    scenarioText: "聚会上你发现一个人独自站在角落，看起来有点格格不入。",
    questionText: "你会？",
    primaryTraits: ["X", "A"],
    isForcedChoice: true,
    options: [
      {
        value: "A",
        text: "过去搭话，把ta拉进来",
        traitScores: { A: 3, C: 0, E: -1, O: 0, X: 2, P: 0 }
      },
      {
        value: "B",
        text: "继续跟熟人热闹，ta可能想静静",
        traitScores: { A: -2, C: 0, E: -1, O: 0, X: 2, P: 0 }
      },
      {
        value: "C",
        text: "等合适的时机再搭话，不想显得太刻意",
        traitScores: { A: 0, C: 0, E: 1, O: 0, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "注意到了但不会主动，我自己也有点社恐",
        traitScores: { A: -1, C: 0, E: 1, O: 0, X: -4, P: 0 }
      }
    ]
  },
  {
    id: "Q89",
    level: 2,
    category: "权衡选择-正能量vs情绪稳定",
    scenarioText: "今天运气很背，连续遇到好几件倒霉事。",
    questionText: "你的心态是？",
    primaryTraits: ["P", "E"],
    isForcedChoice: true,
    options: [
      {
        value: "A",
        text: "烦归烦，明天会好些",
        traitScores: { A: 0, C: 0, E: 1, O: 0, X: 0, P: 4 }
      },
      {
        value: "B",
        text: "得缓一缓才能过去",
        traitScores: { A: 0, C: 0, E: 2, O: 0, X: 0, P: -2 }
      },
      {
        value: "C",
        text: "主动找朋友吐槽发泄，然后就能释怀",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 1 }
      },
      {
        value: "D",
        text: "心情会受影响很久，很难快速调节",
        traitScores: { A: 0, C: 0, E: -3, O: 0, X: 0, P: -3 }
      }
    ]
  },
  // === 针对易混淆原型的精准区分题 ===
  // Q90-Q92: 针对社牛柯基vs小太阳鸡、寻宝狐vs脑洞章鱼、机灵海豚vs夸夸仓鼠/树洞考拉
  {
    id: "Q90",
    level: 2,
    category: "原型区分-社牛柯基vs小太阳鸡",
    scenarioText: "朋友聚会上，气氛有点冷场。",
    questionText: "你的第一反应是？",
    primaryTraits: ["X", "E", "C"],
    isForcedChoice: true,
    targetPairs: ["社牛柯基", "小太阳鸡"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.80,
    options: [
      {
        value: "A",
        text: "先开个玩笑把场子热起来",
        traitScores: { A: -1, C: -2, E: -2, O: 0, X: 3, P: 2 }
      },
      {
        value: "B",
        text: "找个人人接得上的话题",
        traitScores: { A: 1, C: 1, E: 1, O: 0, X: 1, P: 0 }
      },
      {
        value: "C",
        text: "张罗吃喝，照应大家",
        traitScores: { A: 1, C: 1, E: 1, O: 0, X: -1, P: -1 }
      },
      {
        value: "D",
        text: "等别人开口，我不擅长起头",
        traitScores: { A: -1, C: 0, E: 0, O: 0, X: -3, P: -1 }
      }
    ]
  },
  {
    id: "Q91",
    level: 2,
    category: "原型区分-寻宝狐vs脑洞章鱼",
    scenarioText: "你有一个很棒的创意想法，需要把它变成现实。",
    questionText: "你一般会？",
    primaryTraits: ["C", "O"],
    isForcedChoice: true,
    targetPairs: ["寻宝狐", "脑洞章鱼"],
    cohortTag: 'creative_explorer',
    discriminationIndex: 0.75,
    options: [
      {
        value: "A",
        text: "先列计划和时间表",
        traitScores: { A: -1, C: 3, E: 1, O: -3, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "趁热直接做，边做边改",
        traitScores: { A: -1, C: -2, E: 1, O: 2, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "先找人聊聊，听听反馈",
        traitScores: { A: 2, C: 0, E: -1, O: 0, X: 2, P: 0 }
      },
      {
        value: "D",
        text: "想法太多，最后可能没动手",
        traitScores: { A: 0, C: -1, E: -1, O: 1, X: -1, P: 0 }
      }
    ]
  },
  {
    id: "Q92",
    level: 2,
    category: "原型区分-机灵海豚vs夸夸仓鼠vs树洞考拉",
    scenarioText: "好朋友最近工作压力大，向你倾诉烦恼。",
    questionText: "你更愿意？",
    primaryTraits: ["A", "C", "E"],
    isForcedChoice: true,
    targetPairs: ["机灵海豚", "夸夸仓鼠", "树洞考拉"],
    cohortTag: 'steady_harmonizer',
    options: [
      {
        value: "A",
        text: "给ta打气，讲点提神的话",
        traitScores: { A: -1, C: -2, E: -2, O: 0, X: 3, P: 4 }
      },
      {
        value: "B",
        text: "陪着聊，让ta好受点",
        traitScores: { A: 3, C: -1, E: 1, O: 0, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "帮ta把问题理清楚",
        traitScores: { A: -2, C: 4, E: 0, O: 0, X: 0, P: -2 }
      },
      {
        value: "D",
        text: "不说话，就在旁边坐着",
        traitScores: { A: 0, C: -1, E: 1, O: 0, X: -2, P: -2 }
      }
    ]
  },
  {
    id: "Q93",
    level: 2,
    category: "原型区分-树洞考拉vs靠谱大象vs人脉蛛",
    scenarioText: "朋友遇上麻烦，来找你帮忙。",
    questionText: "你更倾向于？",
    primaryTraits: ["A", "C", "X"],
    isForcedChoice: true,
    targetPairs: ["树洞考拉", "靠谱大象", "人脉蛛"],
    cohortTag: 'steady_harmonizer',
    options: [
      {
        value: "A",
        text: "手头的事先放下，马上过去",
        traitScores: { A: 4, C: -2, E: 0, O: -1, X: 1, P: 3 }
      },
      {
        value: "B",
        text: "先问清楚，再想怎么帮",
        traitScores: { A: -2, C: 2, E: 0, O: 0, X: 0, P: -1 }
      },
      {
        value: "C",
        text: "顺手拉上能帮上忙的人",
        traitScores: { A: 0, C: 1, E: 0, O: 1, X: 1, P: -1 }
      },
      {
        value: "D",
        text: "想帮，但不知道从哪下手",
        traitScores: { A: -2, C: -1, E: 0, O: 0, X: -2, P: -1 }
      }
    ]
  },
  {
    id: "Q94",
    level: 2,
    category: "原型区分-好奇猫头鹰vs慢热龟vs脑洞章鱼",
    scenarioText: "要学一样新东西。",
    questionText: "你一般怎么学？",
    primaryTraits: ["O", "C", "X"],
    isForcedChoice: true,
    targetPairs: ["好奇猫头鹰", "慢热龟", "脑洞章鱼"],
    cohortTag: 'quiet_anchor',
    options: [
      {
        value: "A",
        text: "把原理弄透再动手",
        traitScores: { A: 0, C: 1, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "按顺序一点点学",
        traitScores: { A: 0, C: 2, E: 2, O: -2, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "哪有趣从哪学，跳着来",
        traitScores: { A: 0, C: -3, E: -1, O: 3, X: -1, P: 0 }
      },
      {
        value: "D",
        text: "边做边学",
        traitScores: { A: 0, C: 0, E: -1, O: -1, X: 2, P: 0 }
      }
    ]
  },
  {
    id: "Q95",
    level: 2,
    category: "原型区分-好奇猫头鹰vs慢热龟",
    scenarioText: "有个复杂的问题等你拍板。",
    questionText: "你更倾向于？",
    primaryTraits: ["O", "E"],
    isForcedChoice: true,
    targetPairs: ["好奇猫头鹰", "慢热龟"],
    cohortTag: 'quiet_anchor',
    options: [
      {
        value: "A",
        text: "把各种可能都过一遍",
        traitScores: { A: 0, C: 1, E: -1, O: 2, X: 1, P: 0 }
      },
      {
        value: "B",
        text: "不急，按步骤处理",
        traitScores: { A: 0, C: 1, E: 2, O: -3, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "看这件事和别的什么有关",
        traitScores: { A: 0, C: -1, E: -3, O: 2, X: -1, P: 0 }
      },
      {
        value: "D",
        text: "先放着，总会有办法",
        traitScores: { A: 0, C: -1, E: 2, O: -1, X: 1, P: 0 }
      }
    ]
  },
  {
    id: "Q96",
    level: 2,
    category: "原型区分-寻宝狐vs人脉蛛",
    scenarioText: "团队遇到一个棘手问题，需要有人来推动解决。",
    questionText: "你会？",
    primaryTraits: ["A", "O", "X"],
    isForcedChoice: true,
    targetPairs: ["寻宝狐", "人脉蛛"],
    cohortTag: 'creative_explorer',
    options: [
      {
        value: "A",
        text: "想几个新路子试试",
        traitScores: { A: -1, C: -1, E: -1, O: 2, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "把相关的人拉在一起",
        traitScores: { A: 3, C: 0, E: -1, O: -2, X: 2, P: 0 }
      },
      {
        value: "C",
        text: "先看看，等时机",
        traitScores: { A: -1, C: 0, E: 1, O: 0, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "先自己琢磨清楚",
        traitScores: { A: -1, C: 1, E: 1, O: 0, X: -2, P: 0 }
      }
    ]
  },
  {
    id: "Q97",
    level: 2,
    category: "原型区分-社牛柯基vs夸夸仓鼠",
    scenarioText: "朋友考试/面试取得了好成绩，发消息告诉你。",
    questionText: "你的第一反应是？",
    primaryTraits: ["X", "A", "P"],
    isForcedChoice: true,
    targetPairs: ["社牛柯基", "夸夸仓鼠"],
    cohortTag: 'social_catalyst',
    options: [
      {
        value: "A",
        text: "发一堆表情包，跟着高兴",
        traitScores: { A: -1, C: -1, E: 0, O: 0, X: 2, P: -1 }
      },
      {
        value: "B",
        text: "认真夸ta哪里做得好",
        traitScores: { A: 2, C: 0, E: 0, O: 0, X: -2, P: 3 }
      },
      {
        value: "C",
        text: "约ta出来吃一顿",
        traitScores: { A: -1, C: 0, E: -1, O: 0, X: 2, P: 0 }
      },
      {
        value: "D",
        text: "说恭喜，问接下来怎么打算",
        traitScores: { A: 0, C: 1, E: 1, O: 0, X: -2, P: -2 }
      }
    ]
  },
  {
    id: "Q98",
    level: 3,
    category: "原型区分-脑洞章鱼vs社牛柯基",
    scenarioText: "周末有两场邀请撞了：朋友的派对，和小众艺术展。",
    questionText: "你更想去哪一场？",
    primaryTraits: ["O", "X", "P"],
    isForcedChoice: true,
    targetPairs: ["脑洞章鱼", "社牛柯基"],
    cohortTag: 'creative_explorer',
    discriminationIndex: 0.55,
    options: [
      {
        value: "A",
        text: "去派对，热闹",
        traitScores: { A: 0, C: -1, E: 0, O: -2, X: 2, P: 2 }
      },
      {
        value: "B",
        text: "去艺术展，图个新鲜",
        traitScores: { A: 0, C: 1, E: 0, O: 2, X: -2, P: -1 }
      },
      {
        value: "C",
        text: "先看展，再赶去派对",
        traitScores: { A: 0, C: 0, E: 0, O: 1, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "看哪边熟人更多",
        traitScores: { A: 0, C: 0, E: 0, O: -1, X: 0, P: -1 }
      }
    ]
  },
  {
    id: "Q99",
    level: 3,
    category: "原型区分-小透明猫vs靠谱大象",
    scenarioText: "刚搬进新小区，楼栋群里有人张罗周末在楼下聚一次。",
    questionText: "你会怎么参与？",
    primaryTraits: ["X", "C", "A"],
    isForcedChoice: true,
    targetPairs: ["小透明猫", "靠谱大象"],
    cohortTag: 'quiet_anchor',
    discriminationIndex: 0.52,
    options: [
      {
        value: "A",
        text: "找个借口不去，私下认识就行",
        traitScores: { A: -1, C: -2, E: 0, O: 0, X: -3, P: 0 }
      },
      {
        value: "B",
        text: "去，但保持低调，先看情况",
        traitScores: { A: -1, C: 0, E: 1, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "准时到，帮着张罗",
        traitScores: { A: 2, C: 0, E: 0, O: 0, X: 1, P: 0 }
      },
      {
        value: "D",
        text: "去，尽量记住每个人的名字",
        traitScores: { A: 0, C: 2, E: -1, O: 0, X: 2, P: 0 }
      }
    ]
  },
  {
    id: "Q100",
    level: 3,
    category: "原型区分-寻宝狐vs社牛柯基",
    scenarioText: "团队头脑风暴会议上，你有一个很棒的点子。",
    questionText: "你会怎么提这个点子？",
    primaryTraits: ["O", "X", "C"],
    isForcedChoice: true,
    targetPairs: ["寻宝狐", "社牛柯基"],
    cohortTag: 'creative_explorer',
    discriminationIndex: 0.50,
    options: [
      {
        value: "A",
        text: "马上说出来，让大家一起改",
        traitScores: { A: 0, C: -2, E: -1, O: -1, X: 2, P: 1 }
      },
      {
        value: "B",
        text: "先想好怎么说再开口",
        traitScores: { A: 0, C: 3, E: 0, O: 1, X: -1, P: -1 }
      },
      {
        value: "C",
        text: "用玩笑的方式说出来",
        traitScores: { A: 0, C: -1, E: 0, O: 0, X: 1, P: 1 }
      },
      {
        value: "D",
        text: "先跟熟的人商量，再一起提",
        traitScores: { A: 0, C: 0, E: 1, O: 0, X: -2, P: -1 }
      }
    ]
  },
  {
    id: "Q101",
    level: 3,
    category: "原型区分-脑洞章鱼vs好奇猫头鹰",
    scenarioText: "发现一个很有深度的话题，你想深入了解。",
    questionText: "你打算怎么了解？",
    primaryTraits: ["O", "C", "X"],
    isForcedChoice: true,
    targetPairs: ["脑洞章鱼", "好奇猫头鹰"],
    cohortTag: 'creative_explorer',
    discriminationIndex: 0.48,
    options: [
      {
        value: "A",
        text: "想到哪查到哪",
        traitScores: { A: 0, C: -3, E: -1, O: 1, X: -1, P: 0 }
      },
      {
        value: "B",
        text: "把资料按顺序整理清楚",
        traitScores: { A: 0, C: 2, E: 0, O: 0, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "找懂的人聊",
        traitScores: { A: 0, C: -1, E: -1, O: 0, X: 4, P: 0 }
      },
      {
        value: "D",
        text: "找本书从头读完",
        traitScores: { A: 0, C: 2, E: 2, O: -1, X: -2, P: 0 }
      }
    ]
  },
  {
    id: "Q102",
    level: 3,
    category: "原型区分-小透明猫vs慢热龟",
    scenarioText: "被邀请在小型聚会上分享自己的专业经验。",
    questionText: "你会怎么回应？",
    primaryTraits: ["X", "E", "C"],
    isForcedChoice: true,
    targetPairs: ["小透明猫", "慢热龟"],
    cohortTag: 'quiet_anchor',
    discriminationIndex: 0.45,
    options: [
      {
        value: "A",
        text: "推掉，我不适合上台",
        traitScores: { A: 0, C: -1, E: 0, O: 0, X: -2, P: -1 }
      },
      {
        value: "B",
        text: "接，但提前准备好",
        traitScores: { A: 0, C: 2, E: 0, O: 0, X: 1, P: 1 }
      },
      {
        value: "C",
        text: "提议改成小范围聊",
        traitScores: { A: 0, C: 0, E: 3, O: 0, X: 0, P: 1 }
      },
      {
        value: "D",
        text: "硬着头皮答应，心里发慌",
        traitScores: { A: 0, C: -1, E: -3, O: 0, X: 1, P: -1 }
      }
    ]
  },
];
