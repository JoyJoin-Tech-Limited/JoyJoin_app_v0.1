/**
 * V4 Adaptive Assessment - Attractor + High Confusion + Playful Questions
 */

import { AdaptiveQuestion } from './types';

export const questionsV4Attractor: AdaptiveQuestion[] = [
  // 针对 脑洞章鱼/寻宝狐/小太阳鸡/夸夸仓鼠 → 社牛柯基 的主要混淆
  {
    id: "Q103",
    level: 3,
    category: "原型区分-脑洞章鱼vs社牛柯基-创意深度",
    scenarioText: "朋友分享了一个有趣的新想法，邀请你一起参与。",
    questionText: "你更看重的是？",
    primaryTraits: ["O", "X", "P"],
    isForcedChoice: true,
    targetPairs: ["脑洞章鱼", "社牛柯基"],
    cohortTag: 'creative_explorer',
    discriminationIndex: 0.55,
    options: [
      {
        value: "A",
        text: "这想法有多新，能走多远",
        traitScores: { A: 0, C: -1, E: 0, O: 3, X: -4, P: -2 }
      },
      {
        value: "B",
        text: "做起来好不好玩",
        traitScores: { A: 0, C: -1, E: 0, O: -1, X: 3, P: 2 }
      },
      {
        value: "C",
        text: "能不能认识新朋友",
        traitScores: { A: 0, C: -1, E: 0, O: -1, X: 3, P: 1 }
      },
      {
        value: "D",
        text: "值不值得花这个时间",
        traitScores: { A: 0, C: 3, E: 0, O: -1, X: -2, P: -1 }
      }
    ]
  },
  {
    id: "Q104",
    level: 3,
    category: "原型区分-寻宝狐vs社牛柯基-思考vs氛围",
    scenarioText: "参加一个话题讨论活动，气氛开始变得热闹。",
    questionText: "你内心更期待的是？",
    primaryTraits: ["O", "X", "P"],
    isForcedChoice: true,
    targetPairs: ["寻宝狐", "社牛柯基"],
    cohortTag: 'creative_explorer',
    discriminationIndex: 0.55,
    options: [
      {
        value: "A",
        text: "听到让我眼前一亮的观点",
        traitScores: { A: -1, C: 0, E: 0, O: 3, X: -4, P: -2 }
      },
      {
        value: "B",
        text: "全场笑成一团",
        traitScores: { A: -1, C: 0, E: 0, O: -2, X: 3, P: 2 }
      },
      {
        value: "C",
        text: "把分歧接住，让讨论继续",
        traitScores: { A: 0, C: 0, E: 0, O: 1, X: -1, P: -1 }
      },
      {
        value: "D",
        text: "认识几个聊得来的人",
        traitScores: { A: 2, C: 0, E: 0, O: -2, X: 2, P: 1 }
      }
    ]
  },
  {
    id: "Q105",
    level: 3,
    category: "原型区分-脑洞章鱼vs社牛柯基-独处创造",
    scenarioText: "一个安静的周末晚上，你有一整晚自由时间。",
    questionText: "你最想做的是？",
    primaryTraits: ["O", "X", "C"],
    isForcedChoice: true,
    targetPairs: ["脑洞章鱼", "社牛柯基"],
    cohortTag: 'creative_explorer',
    discriminationIndex: 0.58,
    options: [
      {
        value: "A",
        text: "钻进一个自己的项目里",
        traitScores: { A: 0, C: 0, E: 0, O: 4, X: -4, P: -2 }
      },
      {
        value: "B",
        text: "叫几个朋友出来",
        traitScores: { A: 0, C: 0, E: 0, O: -3, X: 4, P: 3 }
      },
      {
        value: "C",
        text: "刷手机，看朋友在干嘛",
        traitScores: { A: 0, C: 0, E: 0, O: -2, X: 2, P: 0 }
      },
      {
        value: "D",
        text: "看部电影或读点书",
        traitScores: { A: 0, C: 0, E: 0, O: 1, X: -2, P: -1 }
      }
    ]
  },
  {
    id: "Q106",
    level: 3,
    category: "原型区分-寻宝狐vs社牛柯基-问题解决",
    scenarioText: "遇到一个棘手的问题需要解决。",
    questionText: "你的第一反应是？",
    primaryTraits: ["O", "C", "X"],
    isForcedChoice: true,
    targetPairs: ["寻宝狐", "社牛柯基"],
    cohortTag: 'creative_explorer',
    discriminationIndex: 0.52,
    options: [
      {
        value: "A",
        text: "换几个角度想解法",
        traitScores: { A: 0, C: 0, E: -1, O: 3, X: -3, P: -2 }
      },
      {
        value: "B",
        text: "叫大家一起想",
        traitScores: { A: 0, C: -1, E: -1, O: -1, X: 4, P: 2 }
      },
      {
        value: "C",
        text: "用以前管用的办法",
        traitScores: { A: 0, C: 3, E: 0, O: -3, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "先放一放，等灵感",
        traitScores: { A: 0, C: -2, E: 2, O: 1, X: -1, P: 0 }
      }
    ]
  },
  {
    id: "Q107",
    level: 3,
    category: "原型区分-小太阳鸡vs社牛柯基-能量来源",
    scenarioText: "连续工作一周后，你感觉能量有点低。",
    questionText: "什么能最快让你恢复活力？",
    primaryTraits: ["X", "E", "P"],
    isForcedChoice: true,
    targetPairs: ["小太阳鸡", "社牛柯基"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.50,
    options: [
      {
        value: "A",
        text: "去人多的地方待着",
        traitScores: { A: -1, C: 0, E: -1, O: -1, X: 5, P: 2 }
      },
      {
        value: "B",
        text: "跟熟的朋友聊一场",
        traitScores: { A: 3, C: 0, E: 3, O: -1, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "吃顿好的，或看个喜剧",
        traitScores: { A: -1, C: 0, E: -1, O: 1, X: -1, P: 0 }
      },
      {
        value: "D",
        text: "睡一觉",
        traitScores: { A: -1, C: 0, E: -1, O: 1, X: -3, P: -2 }
      }
    ]
  },
  {
    id: "Q108",
    level: 3,
    category: "原型区分-小太阳鸡vs社牛柯基-社交目标",
    scenarioText: "参加一个人比较多的聚会活动。",
    questionText: "你最期待的是什么？",
    primaryTraits: ["X", "E", "A"],
    isForcedChoice: true,
    targetPairs: ["小太阳鸡", "社牛柯基"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.48,
    options: [
      {
        value: "A",
        text: "把全场带起来",
        traitScores: { A: 0, C: 0, E: 4, O: -2, X: -1, P: 2 }
      },
      {
        value: "B",
        text: "跟每个人都聊几句",
        traitScores: { A: 2, C: 0, E: -1, O: -2, X: 3, P: 0 }
      },
      {
        value: "C",
        text: "找几个聊得来的深聊",
        traitScores: { A: 0, C: 0, E: -2, O: 1, X: 1, P: -1 }
      },
      {
        value: "D",
        text: "在旁边看大家怎么互动",
        traitScores: { A: -2, C: 0, E: -1, O: 3, X: -3, P: -1 }
      }
    ]
  },
  {
    id: "Q109",
    level: 3,
    category: "原型区分-夸夸仓鼠vs社牛柯基-表达方式",
    scenarioText: "朋友完成了一件很棒的事情。",
    questionText: "你会怎么表达你的欣赏？",
    primaryTraits: ["P", "A", "X"],
    isForcedChoice: true,
    targetPairs: ["夸夸仓鼠", "社牛柯基"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.55,
    options: [
      {
        value: "A",
        text: "具体说说ta哪里好",
        traitScores: { A: 2, C: 0, E: 0, O: 0, X: -2, P: 3 }
      },
      {
        value: "B",
        text: "提议一起出去庆祝",
        traitScores: { A: -2, C: -1, E: 0, O: 0, X: 4, P: -2 }
      },
      {
        value: "C",
        text: "发朋友圈帮ta宣传",
        traitScores: { A: 0, C: -1, E: 0, O: 0, X: 0, P: 1 }
      },
      {
        value: "D",
        text: "记着，以后帮ta一把",
        traitScores: { A: 0, C: 2, E: 0, O: 0, X: -2, P: -2 }
      }
    ]
  },
  {
    id: "Q110",
    level: 3,
    category: "原型区分-夸夸仓鼠vs社牛柯基-关注焦点",
    scenarioText: "刚进一个新群。",
    questionText: "你自然而然会注意什么？",
    primaryTraits: ["A", "P", "X"],
    isForcedChoice: true,
    targetPairs: ["夸夸仓鼠", "社牛柯基"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.55,
    options: [
      {
        value: "A",
        text: "谁看起来需要被搭句话",
        traitScores: { A: 3, C: 0, E: 0, O: -2, X: -3, P: 2 }
      },
      {
        value: "B",
        text: "怎么让场子更热",
        traitScores: { A: -2, C: -2, E: 0, O: 0, X: 4, P: 1 }
      },
      {
        value: "C",
        text: "谁比较有意思",
        traitScores: { A: -1, C: 0, E: 0, O: 1, X: 0, P: -1 }
      },
      {
        value: "D",
        text: "这群人之间谁和谁熟",
        traitScores: { A: 0, C: 2, E: 0, O: 1, X: -1, P: -2 }
      }
    ]
  },
  // Q111-Q112: 价值取舍题 - 区分赞美驱动(夸夸仓鼠) vs 玩乐驱动(社牛柯基)
  {
    id: "Q111",
    level: 3,
    category: "价值取舍-夸夸仓鼠vs社牛柯基-社交满足感",
    scenarioText: "回顾一次让你特别满足的社交经历。",
    questionText: "是什么让你觉得这次经历特别好？",
    primaryTraits: ["P", "X", "A"],
    isForcedChoice: true,
    targetPairs: ["夸夸仓鼠", "社牛柯基"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.58,
    options: [
      {
        value: "A",
        text: "我让在场的人都觉得被看见",
        traitScores: { A: 2, C: 0, E: 0, O: -1, X: -3, P: 3 }
      },
      {
        value: "B",
        text: "全程都在笑",
        traitScores: { A: -1, C: 0, E: 0, O: -1, X: 4, P: -2 }
      },
      {
        value: "C",
        text: "认识了几个新朋友",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 1, P: 0 }
      },
      {
        value: "D",
        text: "聊出了新东西",
        traitScores: { A: -1, C: 0, E: 0, O: 2, X: -2, P: -1 }
      }
    ]
  },
  {
    id: "Q112",
    level: 3,
    category: "价值取舍-夸夸仓鼠vs社牛柯基-给予方式",
    scenarioText: "朋友正在经历低谷期，需要你的支持。",
    questionText: "你最可能怎么帮助ta？",
    primaryTraits: ["P", "A", "X"],
    isForcedChoice: true,
    targetPairs: ["夸夸仓鼠", "社牛柯基"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.58,
    options: [
      {
        value: "A",
        text: "认真听，给ta几句实在的肯定",
        traitScores: { A: 3, C: -1, E: -1, O: -2, X: -2, P: 3 }
      },
      {
        value: "B",
        text: "带ta出去玩玩",
        traitScores: { A: -1, C: -1, E: -1, O: 0, X: 4, P: -2 }
      },
      {
        value: "C",
        text: "帮ta分析，一起想办法",
        traitScores: { A: -3, C: 3, E: -1, O: 2, X: 0, P: -1 }
      },
      {
        value: "D",
        text: "陪着，不说话",
        traitScores: { A: 1, C: -1, E: 3, O: 0, X: -2, P: 0 }
      }
    ]
  },
  // Q113-Q114: 小太阳鸡 vs 树洞考拉 专项区分题 (E+X vs A+P)
  {
    id: "Q113",
    level: 3,
    category: "原型区分-小太阳鸡vs树洞考拉-社交能量",
    scenarioText: "聚会上气氛开始变得热烈起来。",
    questionText: "你更倾向于怎么做？",
    primaryTraits: ["E", "X", "A", "P"],
    isForcedChoice: true,
    targetPairs: ["小太阳鸡", "树洞考拉"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.60,
    options: [
      {
        value: "A",
        text: "自然就成了中心",
        traitScores: { A: -2, C: -1, E: 3, O: 0, X: 4, P: -2 }
      },
      {
        value: "B",
        text: "留意有没有人被冷落",
        traitScores: { A: 4, C: -1, E: -3, O: 0, X: -1, P: 3 }
      },
      {
        value: "C",
        text: "跟旁边的人聊深一点",
        traitScores: { A: 0, C: 1, E: -1, O: 0, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "在旁边看着，不往里挤",
        traitScores: { A: -2, C: 1, E: 1, O: 0, X: -3, P: -1 }
      }
    ]
  },
  {
    id: "Q114",
    level: 3,
    category: "原型区分-小太阳鸡vs树洞考拉-给予方式",
    scenarioText: "朋友向你倾诉最近的烦恼。",
    questionText: "你一般会怎么回应？",
    primaryTraits: ["A", "P", "E", "X"],
    isForcedChoice: true,
    targetPairs: ["小太阳鸡", "树洞考拉"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.58,
    options: [
      {
        value: "A",
        text: "逗ta笑，把情绪提起来",
        traitScores: { A: -3, C: -2, E: 3, O: -1, X: 4, P: 2 }
      },
      {
        value: "B",
        text: "听着，让ta觉得有人懂",
        traitScores: { A: 4, C: -1, E: 0, O: -1, X: -4, P: 0 }
      },
      {
        value: "C",
        text: "讲自己的经验，给点建议",
        traitScores: { A: -1, C: 4, E: -1, O: 2, X: -1, P: -2 }
      },
      {
        value: "D",
        text: "陪ta做点别的",
        traitScores: { A: 0, C: -1, E: -2, O: 0, X: 1, P: 0 }
      }
    ]
  },
  // Q115-Q116: 好奇猫头鹰 vs 慢热龟 专项区分题 (O+reflection vs E+steadiness)
  // Key diff: 猫头鹰 O:85/E:75, 慢热龟 O:70/E:85 - need O vs E tradeoff
  {
    id: "Q115",
    level: 3,
    category: "原型区分-好奇猫头鹰vs慢热龟-充电方式",
    scenarioText: "一场热闹的社交活动结束后。",
    questionText: "你最可能怎么恢复能量？",
    primaryTraits: ["O", "E"],
    isForcedChoice: true,
    targetPairs: ["好奇猫头鹰", "慢热龟"],
    cohortTag: 'reflective_stabilizer',
    discriminationIndex: 0.62,
    options: [
      {
        value: "A",
        text: "回想今天聊过的人和话",
        traitScores: { A: -1, C: 0, E: -4, O: 5, X: -1, P: 0 }
      },
      {
        value: "B",
        text: "做点熟悉的事，回到自己的节奏",
        traitScores: { A: -1, C: 0, E: 3, O: -3, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "跟熟的人聊聊今天",
        traitScores: { A: 3, C: 0, E: 0, O: -1, X: 3, P: 0 }
      },
      {
        value: "D",
        text: "早点睡",
        traitScores: { A: -1, C: 0, E: 1, O: -1, X: -2, P: 0 }
      }
    ]
  },
  {
    id: "Q116",
    level: 3,
    category: "原型区分-好奇猫头鹰vs慢热龟-处事风格",
    scenarioText: "团队在讨论一个重要决定。",
    questionText: "你更倾向于怎么参与？",
    primaryTraits: ["O", "E"],
    isForcedChoice: true,
    targetPairs: ["好奇猫头鹰", "慢热龟"],
    cohortTag: 'reflective_stabilizer',
    discriminationIndex: 0.60,
    options: [
      {
        value: "A",
        text: "听完各方，说自己的想法",
        traitScores: { A: -1, C: 1, E: -2, O: 3, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "把话题拉回正题",
        traitScores: { A: -1, C: 1, E: 3, O: -2, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "推着大家把话说完",
        traitScores: { A: 3, C: -1, E: -1, O: -1, X: 3, P: 0 }
      },
      {
        value: "D",
        text: "先听，需要时再说",
        traitScores: { A: -1, C: -1, E: 0, O: 0, X: -3, P: 0 }
      }
    ]
  },
  // Q117-Q118: 寻宝狐 vs 脑洞章鱼 专项区分题 (X+advocacy vs O+incubation)
  // Key diff: 寻宝狐 O:92/X:72, 脑洞章鱼 O:95/X:60 - need X tradeoff
  {
    id: "Q117",
    level: 3,
    category: "原型区分-寻宝狐vs脑洞章鱼-创意分享",
    scenarioText: "你想到了一个很棒的新点子。",
    questionText: "你更倾向于怎么处理这个点子？",
    primaryTraits: ["O", "X"],
    isForcedChoice: true,
    targetPairs: ["寻宝狐", "脑洞章鱼"],
    discriminationIndex: 0.65,
    options: [
      {
        value: "A",
        text: "马上说出来，听反馈",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 4, P: 0 }
      },
      {
        value: "B",
        text: "先自己磨，磨好再说",
        traitScores: { A: 0, C: 0, E: 0, O: 2, X: -3, P: 0 }
      },
      {
        value: "C",
        text: "找一两个信得过的人聊",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 1, P: 0 }
      },
      {
        value: "D",
        text: "先记下来",
        traitScores: { A: 0, C: 0, E: 0, O: -2, X: -2, P: 0 }
      }
    ]
  },
  {
    id: "Q118",
    level: 3,
    category: "原型区分-寻宝狐vs脑洞章鱼-社交能量",
    scenarioText: "一个创意活动正在进行。",
    questionText: "你更可能怎么参与？",
    primaryTraits: ["O", "X"],
    isForcedChoice: true,
    targetPairs: ["寻宝狐", "脑洞章鱼"],
    cohortTag: 'creative_explorer',
    discriminationIndex: 0.58,
    options: [
      {
        value: "A",
        text: "先抛想法，带着大家走",
        traitScores: { A: 0, C: 0, E: 0, O: -1, X: 5, P: 0 }
      },
      {
        value: "B",
        text: "听着，自己在脑子里搭",
        traitScores: { A: 0, C: 0, E: 0, O: 3, X: -4, P: 0 }
      },
      {
        value: "C",
        text: "跟旁边的人聊出来",
        traitScores: { A: 0, C: 0, E: 0, O: -1, X: 1, P: 0 }
      },
      {
        value: "D",
        text: "看别人怎么做",
        traitScores: { A: 0, C: 0, E: 0, O: -1, X: -2, P: 0 }
      }
    ]
  },
  // Q119-Q120: 小太阳鸡 vs 机灵海豚 专项区分题 (P+X tradeoff)
  // Key diff: 小太阳鸡 P:92/X:85, 机灵海豚 P:68/X:55 - need P and X differentiation
  {
    id: "Q119",
    level: 3,
    category: "原型区分-小太阳鸡vs机灵海豚-社交节奏",
    scenarioText: "朋友邀请你参加一个派对。",
    questionText: "你对这次聚会的期待是？",
    primaryTraits: ["P", "X"],
    isForcedChoice: true,
    targetPairs: ["小太阳鸡", "机灵海豚"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.65,
    options: [
      {
        value: "A",
        text: "很期待，准备认识一圈人",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 5, P: 3 }
      },
      {
        value: "B",
        text: "能跟熟人待着就挺好",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 1, P: 0 }
      },
      {
        value: "C",
        text: "去一趟，随便待待",
        traitScores: { A: 0, C: 0, E: 1, O: 0, X: -2, P: -3 }
      },
      {
        value: "D",
        text: "待一会儿就走，人多了累",
        traitScores: { A: 0, C: 0, E: -1, O: 0, X: -4, P: 0 }
      }
    ]
  },
  {
    id: "Q120",
    level: 3,
    category: "原型区分-小太阳鸡vs机灵海豚-耐心程度",
    scenarioText: "等待的事情比预期延迟了很久。",
    questionText: "你一般会怎么应对？",
    primaryTraits: ["P", "E"],
    isForcedChoice: true,
    targetPairs: ["小太阳鸡", "机灵海豚"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.62,
    options: [
      {
        value: "A",
        text: "找人聊天，时间就过去了",
        traitScores: { A: 0, C: -1, E: 0, O: 0, X: 4, P: 5 }
      },
      {
        value: "B",
        text: "看手机或看书",
        traitScores: { A: 0, C: 0, E: -1, O: 0, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "等着，急也没用",
        traitScores: { A: 0, C: -1, E: 3, O: 0, X: -3, P: -3 }
      },
      {
        value: "D",
        text: "去问一下还要多久",
        traitScores: { A: 0, C: 2, E: -2, O: 0, X: 0, P: -2 }
      }
    ]
  },
  // Q121-Q122: 树洞考拉 vs 机灵海豚 专项区分题 (A tradeoff)
  // Key diff: 树洞考拉 A:88, 机灵海豚 A:70 - need A differentiation
  {
    id: "Q121",
    level: 3,
    category: "原型区分-树洞考拉vs机灵海豚-关怀方式",
    scenarioText: "一个不太熟的同事看起来心情很低落。",
    questionText: "你会怎么做？",
    primaryTraits: ["A", "X"],
    isForcedChoice: true,
    targetPairs: ["树洞考拉", "机灵海豚"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.60,
    options: [
      {
        value: "A",
        text: "过去问一句",
        traitScores: { A: 4, C: 0, E: -2, O: 0, X: 4, P: 1 }
      },
      {
        value: "B",
        text: "买杯咖啡放ta桌上",
        traitScores: { A: 1, C: 0, E: 0, O: 0, X: -1, P: 1 }
      },
      {
        value: "C",
        text: "ta找我就听",
        traitScores: { A: -1, C: 0, E: 1, O: 0, X: -2, P: 0 }
      },
      {
        value: "D",
        text: "不打扰，ta可能需要空间",
        traitScores: { A: -4, C: 0, E: 1, O: 0, X: -1, P: -2 }
      }
    ]
  },
  {
    id: "Q122",
    level: 3,
    category: "原型区分-树洞考拉vs机灵海豚-情感投入",
    scenarioText: "朋友分享了一个好消息。",
    questionText: "你的反应更接近哪个？",
    primaryTraits: ["A", "X"],
    isForcedChoice: true,
    targetPairs: ["树洞考拉", "机灵海豚"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.58,
    options: [
      {
        value: "A",
        text: "立刻抱住ta，大声恭喜",
        traitScores: { A: 3, C: 0, E: 0, O: 0, X: 3, P: 2 }
      },
      {
        value: "B",
        text: "真心说一句恭喜",
        traitScores: { A: 1, C: 0, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "替ta高兴，问问后面怎么安排",
        traitScores: { A: -1, C: 0, E: 0, O: 0, X: 0, P: -1 }
      },
      {
        value: "D",
        text: "说声恭喜",
        traitScores: { A: -3, C: 0, E: 0, O: 0, X: -3, P: -1 }
      }
    ]
  },
  // Q123-Q124: 树洞考拉 vs 机灵海豚 加强区分题 (主动关怀 vs 稳定陪伴)
  {
    id: "Q123",
    level: 3,
    category: "原型区分-树洞考拉vs机灵海豚-安慰方式",
    scenarioText: "好朋友刚经历了一次挫折，向你倾诉。",
    questionText: "你会怎么回应？",
    primaryTraits: ["A", "P"],
    isForcedChoice: true,
    targetPairs: ["树洞考拉", "机灵海豚"],
    cohortTag: 'steady_harmonizer',
    discriminationIndex: 0.68,
    options: [
      {
        value: "A",
        text: "手头的事放下，陪ta聊到好为止",
        traitScores: { A: 5, C: -2, E: -2, O: 0, X: 3, P: 3 }
      },
      {
        value: "B",
        text: "听着，点头，先不给建议",
        traitScores: { A: 0, C: 0, E: 3, O: 0, X: -1, P: -1 }
      },
      {
        value: "C",
        text: "帮ta理一下问题",
        traitScores: { A: -2, C: 3, E: -1, O: 0, X: 0, P: -1 }
      },
      {
        value: "D",
        text: "跟ta说需要就找我",
        traitScores: { A: -3, C: -1, E: 0, O: 0, X: -2, P: -1 }
      }
    ]
  },
  {
    id: "Q124",
    level: 3,
    category: "原型区分-树洞考拉vs机灵海豚-聚会角色",
    scenarioText: "你在组织一个朋友的生日聚会。",
    questionText: "你最关心的是什么？",
    primaryTraits: ["A", "X"],
    isForcedChoice: true,
    targetPairs: ["树洞考拉", "机灵海豚"],
    cohortTag: 'steady_harmonizer',
    discriminationIndex: 0.65,
    options: [
      {
        value: "A",
        text: "别让谁被落下",
        traitScores: { A: 4, C: -1, E: 0, O: -2, X: -3, P: 1 }
      },
      {
        value: "B",
        text: "气氛别僵",
        traitScores: { A: 0, C: -1, E: 2, O: -1, X: 2, P: 0 }
      },
      {
        value: "C",
        text: "流程和时间别乱",
        traitScores: { A: -3, C: 3, E: 0, O: -1, X: 0, P: -2 }
      },
      {
        value: "D",
        text: "惊喜够特别",
        traitScores: { A: -1, C: -1, E: -2, O: 4, X: 1, P: 1 }
      }
    ]
  },
  // Q125-Q126: 小太阳鸡 vs 机灵海豚 加强区分题 (高能量鼓励 vs 稳定陪伴)
  {
    id: "Q125",
    level: 3,
    category: "原型区分-小太阳鸡vs机灵海豚-能量输出",
    scenarioText: "团队项目遇到困难，大家有点泄气。",
    questionText: "你会怎么做？",
    primaryTraits: ["P", "X"],
    isForcedChoice: true,
    targetPairs: ["小太阳鸡", "机灵海豚"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.70,
    options: [
      {
        value: "A",
        text: "先喊一句「能搞定」，把气提起来",
        traitScores: { A: -1, C: -2, E: 0, O: -2, X: 4, P: 5 }
      },
      {
        value: "B",
        text: "说「慢慢来」，一条条解决",
        traitScores: { A: 0, C: 0, E: 1, O: 0, X: -1, P: -2 }
      },
      {
        value: "C",
        text: "自己多担一点",
        traitScores: { A: 2, C: 1, E: 0, O: 0, X: -3, P: 0 }
      },
      {
        value: "D",
        text: "找出问题，提个调整方案",
        traitScores: { A: -1, C: 1, E: -1, O: 2, X: 0, P: -3 }
      }
    ]
  },
  {
    id: "Q126",
    level: 3,
    category: "原型区分-小太阳鸡vs机灵海豚-日常状态",
    scenarioText: "普通的一天，没什么特别的事。",
    questionText: "你的状态更接近哪个？",
    primaryTraits: ["P", "E"],
    isForcedChoice: true,
    targetPairs: ["小太阳鸡", "机灵海豚"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.72,
    options: [
      {
        value: "A",
        text: "心情本来就不错",
        traitScores: { A: 0, C: 0, E: 0, O: -1, X: 3, P: 5 }
      },
      {
        value: "B",
        text: "跟平时差不多",
        traitScores: { A: 0, C: 1, E: 2, O: -1, X: -1, P: -3 }
      },
      {
        value: "C",
        text: "得找点事做，不然闲得慌",
        traitScores: { A: 0, C: -1, E: -2, O: 3, X: 1, P: -1 }
      },
      {
        value: "D",
        text: "一个人待着就挺好",
        traitScores: { A: 0, C: 0, E: 0, O: -1, X: -3, P: -1 }
      }
    ]
  },
  
  // ==================== Q127-Q130: 高混淆对区分题 (V2.2新增) ====================
  // 针对模拟数据发现的主要混淆对：社牛柯基↔寻宝狐、小透明猫↔机灵海豚、小太阳鸡↔树洞考拉
  
  {
    id: "Q127",
    level: 3,
    category: "社交风格区分",
    scenarioText: "朋友圈里有人发了一条很有争议的观点，评论区热闹得很。",
    questionText: "你更可能怎么做？",
    primaryTraits: ["X", "O", "A"],
    isForcedChoice: true,
    targetPairs: ["寻宝狐", "社牛柯基"],
    cohortTag: 'creative_explorer',
    discriminationIndex: 0.78,
    options: [
      {
        value: "A",
        text: "下场说自己的看法",
        traitScores: { A: -2, C: -2, E: 0, O: 4, X: 1, P: 1 }
      },
      {
        value: "B",
        text: "看评论，偶尔点个赞",
        traitScores: { A: 0, C: 0, E: 1, O: 0, X: 5, P: 2 }
      },
      {
        value: "C",
        text: "找熟人私下聊",
        traitScores: { A: 3, C: 1, E: 1, O: -1, X: -1, P: -1 }
      },
      {
        value: "D",
        text: "看烦了，划走",
        traitScores: { A: -1, C: 1, E: -2, O: -3, X: -5, P: -2 }
      }
    ]
  },
  {
    id: "Q128",
    level: 3,
    category: "社交动机区分",
    scenarioText: "你被邀请去一个大部分人都不认识的派对。",
    questionText: "你最可能因为什么原因而去？",
    primaryTraits: ["X", "P", "O"],
    isForcedChoice: true,
    targetPairs: ["社牛柯基", "寻宝狐"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.75,
    options: [
      {
        value: "A",
        text: "人多热闹，去了就开心",
        traitScores: { A: -1, C: 0, E: -2, O: -1, X: 4, P: 3 }
      },
      {
        value: "B",
        text: "可能认识几个有意思的人",
        traitScores: { A: 0, C: 0, E: 0, O: 1, X: 1, P: 0 }
      },
      {
        value: "C",
        text: "想看看都是些什么人",
        traitScores: { A: -1, C: 0, E: 1, O: 2, X: -1, P: -1 }
      },
      {
        value: "D",
        text: "不太想去，除非有人陪",
        traitScores: { A: 2, C: 0, E: 1, O: -2, X: -4, P: -2 }
      }
    ]
  },
  {
    id: "Q129",
    level: 3,
    category: "独处风格区分",
    scenarioText: "周末晚上独自在家，有一整个晚上的时间。",
    questionText: "你的状态更接近哪个？",
    primaryTraits: ["X", "E", "A"],
    isForcedChoice: true,
    targetPairs: ["小透明猫", "机灵海豚"],
    cohortTag: 'quiet_anchor',
    discriminationIndex: 0.80,
    options: [
      {
        value: "A",
        text: "做自己的事，不想被打扰",
        traitScores: { A: -3, C: 0, E: 0, O: 0, X: -4, P: -1 }
      },
      {
        value: "B",
        text: "找朋友线上聊两句",
        traitScores: { A: 1, C: -1, E: 0, O: 0, X: 3, P: 1 }
      },
      {
        value: "C",
        text: "自己待着，朋友找我就应",
        traitScores: { A: 4, C: -1, E: 0, O: 0, X: 0, P: -1 }
      },
      {
        value: "D",
        text: "把明天的事先排一下",
        traitScores: { A: -2, C: 2, E: 0, O: 0, X: 1, P: 1 }
      }
    ]
  },
  {
    id: "Q130",
    level: 3,
    category: "关怀方式区分",
    scenarioText: "朋友跟你吐槽工作上的烦恼。",
    questionText: "你更自然的反应是？",
    primaryTraits: ["A", "P", "E"],
    isForcedChoice: true,
    targetPairs: ["小太阳鸡", "树洞考拉"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.82,
    options: [
      {
        value: "A",
        text: "说「都会好的」，先给颗定心丸",
        traitScores: { A: -2, C: -2, E: 3, O: -2, X: 4, P: 3 }
      },
      {
        value: "B",
        text: "听完，抱一下",
        traitScores: { A: 5, C: -1, E: 0, O: -1, X: -4, P: 1 }
      },
      {
        value: "C",
        text: "帮ta把问题拆开",
        traitScores: { A: -2, C: 4, E: 0, O: 2, X: -2, P: -2 }
      },
      {
        value: "D",
        text: "安慰两句，聊点别的",
        traitScores: { A: -1, C: -1, E: -3, O: 1, X: 2, P: -2 }
      }
    ]
  },

  // ==================== Q131-Q135: 新增高混淆对区分题 ====================
  // 针对持续混淆对：小太阳鸡↔机灵海豚、好奇猫头鹰↔慢热龟、寻宝狐↔脑洞章鱼、人脉蛛↔靠谱大象、夸夸仓鼠↔树洞考拉
  
  {
    id: "Q131",
    level: 3,
    category: "能量表达方式",
    scenarioText: "项目卡住了，组里的人都不太说话。",
    questionText: "你会怎么做？",
    primaryTraits: ["P", "X", "A"],
    isForcedChoice: true,
    targetPairs: ["小太阳鸡", "机灵海豚"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.85,
    options: [
      {
        value: "A",
        text: "先说「我们能行」，把气提起来",
        traitScores: { A: -2, C: -2, E: 0, O: 0, X: 5, P: 5 }
      },
      {
        value: "B",
        text: "冷静下来，给个能做的方案",
        traitScores: { A: -1, C: 2, E: 0, O: 0, X: -1, P: -3 }
      },
      {
        value: "C",
        text: "先把自己那块做好",
        traitScores: { A: 0, C: 2, E: 0, O: 0, X: -2, P: -2 }
      },
      {
        value: "D",
        text: "听大家说，找个都能接受的方向",
        traitScores: { A: 3, C: -2, E: 0, O: 0, X: -2, P: 0 }
      }
    ]
  },
  {
    id: "Q132",
    level: 3,
    category: "思维方式偏好",
    scenarioText: "策划一个周末小型聚会，还没有具体方案。",
    questionText: "你更倾向于？",
    primaryTraits: ["O", "C", "X"],
    isForcedChoice: true,
    targetPairs: ["好奇猫头鹰", "慢热龟"],
    cohortTag: 'quiet_anchor',
    discriminationIndex: 0.82,
    options: [
      {
        value: "A",
        text: "想点新花样，别总是吃饭唱歌",
        traitScores: { A: -2, C: -1, E: 0, O: 4, X: 2, P: 0 }
      },
      {
        value: "B",
        text: "照以前办成的来，吃饭或唱歌",
        traitScores: { A: -1, C: 3, E: 0, O: -3, X: -2, P: -1 }
      },
      {
        value: "C",
        text: "不用复杂，能聊天就行",
        traitScores: { A: 0, C: -3, E: 0, O: -1, X: 2, P: 2 }
      },
      {
        value: "D",
        text: "先问问大家想干嘛",
        traitScores: { A: 3, C: 1, E: 0, O: 0, X: -2, P: -1 }
      }
    ]
  },
  {
    id: "Q133",
    level: 3,
    category: "创意产生方式",
    scenarioText: "需要想一个创意方案，没有时间限制。",
    questionText: "你更喜欢？",
    primaryTraits: ["X", "O", "A"],
    isForcedChoice: true,
    targetPairs: ["寻宝狐", "脑洞章鱼"],
    cohortTag: 'creative_explorer',
    discriminationIndex: 0.78,
    options: [
      {
        value: "A",
        text: "跟朋友一起想",
        traitScores: { A: 2, C: -1, E: -1, O: 1, X: 4, P: 1 }
      },
      {
        value: "B",
        text: "自己一个人想",
        traitScores: { A: -2, C: 0, E: 1, O: 4, X: -4, P: -1 }
      },
      {
        value: "C",
        text: "找现成的案例改",
        traitScores: { A: 0, C: 3, E: 1, O: -4, X: -1, P: -1 }
      },
      {
        value: "D",
        text: "先做起来再说",
        traitScores: { A: 0, C: -2, E: -1, O: -1, X: 1, P: 1 }
      }
    ]
  },
  {
    id: "Q134",
    level: 3,
    category: "计划细节程度",
    scenarioText: "几个人出去玩三天，行程你来定。",
    questionText: "你会怎么规划？",
    primaryTraits: ["C", "E", "A"],
    isForcedChoice: true,
    targetPairs: ["人脉蛛", "靠谱大象"],
    cohortTag: 'steady_harmonizer',
    discriminationIndex: 0.76,
    options: [
      {
        value: "A",
        text: "每天去哪、怎么走、花多少都排好",
        traitScores: { A: 0, C: 4, E: 1, O: -2, X: -3, P: -3 }
      },
      {
        value: "B",
        text: "定个大方向，细节路上再说",
        traitScores: { A: -1, C: 1, E: 1, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "先问大家想去哪",
        traitScores: { A: 3, C: -1, E: -1, O: -1, X: 3, P: 0 }
      },
      {
        value: "D",
        text: "走到哪算哪",
        traitScores: { A: -2, C: -4, E: -1, O: 3, X: 0, P: 3 }
      }
    ]
  },
  {
    id: "Q135",
    level: 3,
    category: "情感表达深度",
    scenarioText: "好朋友分享了一个好消息。",
    questionText: "你的反应？",
    primaryTraits: ["P", "A", "X"],
    isForcedChoice: true,
    targetPairs: ["夸夸仓鼠", "树洞考拉"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.80,
    options: [
      {
        value: "A",
        text: "连声夸「太厉害了」",
        traitScores: { A: 0, C: -2, E: -2, O: -2, X: 4, P: 4 }
      },
      {
        value: "B",
        text: "抱一下，说「真替你高兴」",
        traitScores: { A: 4, C: 0, E: 0, O: -1, X: -2, P: 0 }
      },
      {
        value: "C",
        text: "点头说恭喜",
        traitScores: { A: -3, C: 1, E: 1, O: 0, X: -2, P: -2 }
      },
      {
        value: "D",
        text: "说「意料之中」",
        traitScores: { A: -1, C: 1, E: 1, O: 3, X: 0, P: -2 }
      }
    ]
  },

  // ==================== Q_PLAYFUL: 互动式收尾题 (填补题库空白) ====================

  // Q_PLAYFUL_SLIDER — Energy Dial
  // 目标: 连续测量 X 强度 + 通过 P 信号解开 小太阳鸡/机灵海豚 混淆对
  // 设计依据: MCQ 选项强迫用户二选一，滑条让用户表达真实强度，绕过社会期望偏差
  {
    id: "Q_PLAYFUL_SLIDER",
    level: 3,
    category: "能量感知",
    scenarioText: "周五下班，终于自由了",
    questionText: "拖动滑条，找到你现在最接近的感觉",
    primaryTraits: ["X", "P"],
    questionType: "slider",
    isAnchor: false,
    discriminationIndex: 0.55,
    sliderConfig: {
      leftLabel: "想一个人待着",
      rightLabel: "快叫上朋友！",
      traitMappings: [
        { traitKey: "X", scoreAtZero: -4, scoreAt100: 4 },
        { traitKey: "P", scoreAtZero: -3, scoreAt100: 3 },
      ],
    },
    // 5 discrete buckets let the V4 engine validate selectedOption normally.
    // The frontend maps the continuous 0–100 slider position to the nearest bucket,
    // so scoring remains server-authoritative while the UX is still continuous.
    options: [
      {
        value: "slider_0",
        text: "完全想一个人待着",
        traitScores: { X: -4, P: -3 },
      },
      {
        value: "slider_25",
        text: "更偏向自己充电",
        traitScores: { X: -2, P: -1 },
      },
      {
        value: "slider_50",
        text: "看心情，居中就好",
        traitScores: { X: 0, P: 0 },
      },
      {
        value: "slider_75",
        text: "有点想约人出去",
        traitScores: { X: 2, P: 1 },
      },
      {
        value: "slider_100",
        text: "超想热闹一下，快叫上朋友！",
        traitScores: { X: 4, P: 3 },
      },
    ],
  },

  // Q_PLAYFUL_EMOJI — Conflict Instinct Tap
  // 目标: 捕捉 conflictPosture（prototypes.ts secondaryDifferentiators 中完全未被探测的维度）+ A 特质
  // 设计依据: 5选1快速直觉选择激活系统一反应，比文字 MCQ 更能测出真实行为倾向
  {
    id: "Q_PLAYFUL_EMOJI",
    level: 3,
    category: "社交直觉",
    scenarioText: "你看到两个朋友在微信群里因为一件小事杠起来了……",
    questionText: "第一反应？（直接点）",
    primaryTraits: ["A", "X", "E"],
    questionType: "emoji_tap",
    isAnchor: false,
    isForcedChoice: true,
    discriminationIndex: 0.58,
    options: [
      {
        value: "popcorn",
        text: "吃瓜围观",
        traitScores: { A: -3, C: -1, O: 0 },
        iconAssetKey: "popcorn",
      },
      {
        value: "dm",
        text: "私聊关心",
        traitScores: { A: 3, C: -1, X: -1 },
        iconAssetKey: "dm",
      },
      {
        value: "leave",
        text: "暂退群聊",
        traitScores: { A: -1, C: -1, E: 0, X: -3 },
        iconAssetKey: "leave",
      },
      {
        value: "dove",
        text: "转移话题",
        traitScores: { A: 1, C: 0, P: 0 },
        iconAssetKey: "dove",
      },
      {
        value: "direct",
        text: "直接调解",
        traitScores: { A: 0, C: 3, X: 4 },
        iconAssetKey: "direct",
      },
    ],
  },

  // ==================== Q168: 自我视角收尾题 (Plan Item 4, flag-gated) ====================

  // Q168 — 自我视角·温度直觉 (meta-consistency self-view slider)
  // 目标: 直接自陈「我在乎别人感受的程度」(A 特质自我视角)，与引擎的场景化估计对照，
  //       用于 Plan Item 4 的收尾一致性检查 (metaConsistency.ts)。
  // 设计依据:
  //   - 仅在 AssessmentConfig.enableMetaConsistency 开启时作为最后一个收尾题出现
  //     (在 Q_PLAYFUL_SLIDER / Q_PLAYFUL_EMOJI 之后)；收尾题机制复用，客户端零改动。
  //   - 所有选项 traitScores 全零: 自陈答案测量的是自我视角，绝不能喂进它所要对照的
  //     估计值 (否则自报告会把估计拉向自己，掩盖恰恰要被检测的偏差)。
  //   - 选项 value 沿用 slider_N 约定 (小程序按 value 中的数字映射滑条位置)。
  //   - discriminationIndex = 0: 这不是特质区分题，永远不进入自适应选题池。
  {
    id: "Q168",
    level: 3,
    category: "自我视角",
    scenarioText: "散场时，一个朋友说「我没事」，脸色却不对。",
    questionText: "你通常？",
    primaryTraits: ["A"],
    questionType: "slider",
    isAnchor: false,
    discriminationIndex: 0,
    sliderConfig: {
      leftLabel: "通常是别人先察觉",
      rightLabel: "通常是我先察觉并上前",
      // 无 traitMappings: 本题不做特质计分 (见上方设计依据)。
      traitMappings: [],
    },
    options: [
      {
        value: "slider_0",
        text: "几乎不会，我常事后才知道",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 0 },
      },
      {
        value: "slider_25",
        text: "偶尔能察觉，但不太会主动上前",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 0 },
      },
      {
        value: "slider_50",
        text: "看情况，一半一半",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 0 },
      },
      {
        value: "slider_75",
        text: "多数时候能察觉，会过去问一句",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 0 },
      },
      {
        value: "slider_100",
        text: "几乎总是我先察觉并上前关心",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 0 },
      },
    ],
  },
];
