/**
 * V4 Adaptive Assessment - L2 Core Exploration Questions (Q16-Q50)
 */

import { AdaptiveQuestion } from './types';

export const questionsV4L2: AdaptiveQuestion[] = [
  {
    id: "Q16",
    level: 2,
    category: "情感回应",
    scenarioText: "聚会上，朋友拉你到一边，说最近很难受。",
    questionText: "你会怎么接？",
    primaryTraits: ["A", "C", "P"],
    options: [
      {
        value: "A",
        text: "认真听，说「我懂你」",
        traitScores: { A: 4, C: -1, E: 0, O: 0, X: -1, P: 0 }
      },
      {
        value: "B",
        text: "等ta说完，帮ta把问题拆开想办法",
        traitScores: { A: -1, C: 4, E: 3, O: 0, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "讲讲自己类似的经历",
        traitScores: { A: 1, C: -1, E: -1, O: 0, X: 0, P: 1 }
      },
      {
        value: "D",
        text: "有点烦，觉得这种场合不该说这些",
        traitScores: { A: -3, C: -1, E: -1, O: 0, X: -1, P: -3 }
      },
      {
        value: "E",
        text: "拉ta去做点别的",
        traitScores: { A: -1, C: -1, E: -1, O: 0, X: 3, P: 2 }
      }
    ]
  },
  {
    id: "Q17",
    level: 2,
    category: "新奇发现",
    scenarioText: "你在小巷里撞见一家很特别的咖啡店。",
    questionText: "接下来你最可能做什么？",
    primaryTraits: ["O", "X", "A"],
    options: [
      {
        value: "A",
        text: "拍照发群里，约人周末一起去",
        traitScores: { A: -1, C: -2, E: -1, O: 0, X: 4, P: 2 }
      },
      {
        value: "B",
        text: "回去查它的来历和店主故事",
        traitScores: { A: -1, C: 1, E: -1, O: 2, X: -1, P: -1 }
      },
      {
        value: "C",
        text: "先收藏，等合适的人再带过来",
        traitScores: { A: 3, C: 1, E: 0, O: -1, X: -1, P: 0 }
      },
      {
        value: "D",
        text: "自己先去一次，再决定说不说",
        traitScores: { A: -1, C: 0, E: 2, O: -1, X: -2, P: -1 }
      }
    ]
  },
  {
    id: "Q18",
    level: 2,
    category: "能量恢复",
    scenarioText: "一场四小时的活动结束，你已经没什么力气说话。",
    questionText: "接下来你最想做什么？",
    primaryTraits: ["E", "X"],
    options: [
      {
        value: "A",
        text: "直接回家，一个人待着",
        traitScores: { A: -2, C: 0, E: 1, O: 0, X: -2, P: -2 }
      },
      {
        value: "B",
        text: "在群里接着聊，发照片",
        traitScores: { A: 0, C: -2, E: -2, O: 0, X: 4, P: 2 }
      },
      {
        value: "C",
        text: "和一两个熟的人找个安静地方坐坐",
        traitScores: { A: 3, C: 1, E: 0, O: 0, X: -1, P: 0 }
      },
      {
        value: "D",
        text: "看看书、听听播客，安静但不完全独处",
        traitScores: { A: -1, C: 1, E: 1, O: 0, X: -1, P: 0 }
      }
    ]
  },
  {
    id: "Q19",
    level: 2,
    category: "助人行为",
    scenarioText: "活动群里，有人问一个你恰好知道答案的问题。",
    questionText: "你会怎么回？",
    primaryTraits: ["A", "C", "X"],
    options: [
      {
        value: "A",
        text: "直接把答案说清楚",
        traitScores: { A: 0, C: 2, E: -1, O: 0, X: 2, P: -1 }
      },
      {
        value: "B",
        text: "先鼓励两句，再@更懂的人",
        traitScores: { A: 1, C: -1, E: -1, O: 0, X: 0, P: 3 }
      },
      {
        value: "C",
        text: "私聊告诉提问者，避免刷屏",
        traitScores: { A: 1, C: 0, E: 0, O: 0, X: -1, P: -1 }
      },
      {
        value: "D",
        text: "看到已经有人回答了，就默默点赞",
        traitScores: { A: -2, C: -1, E: 2, O: 0, X: -1, P: -1 }
      }
    ]
  },
  {
    id: "Q20",
    level: 2,
    category: "纠错倾向",
    scenarioText: "聊电影时，有人把一件事实说错了。",
    questionText: "你会怎么处理？",
    primaryTraits: ["C", "E", "A"],
    options: [
      {
        value: "A",
        text: "把对的说法讲清楚，顺便给出处",
        traitScores: { A: 1, C: 1, E: -1, O: 0, X: -1, P: 0 }
      },
      {
        value: "B",
        text: "不影响结论就算了，笑一下带过",
        traitScores: { A: 1, C: -1, E: 3, O: 0, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "私下跟ta说，免得ta当众尴尬",
        traitScores: { A: 2, C: 0, E: 0, O: 0, X: -1, P: 0 }
      },
      {
        value: "D",
        text: "当场纠正，尴尬也没办法",
        traitScores: { A: -4, C: 1, E: -1, O: 0, X: 0, P: -2 }
      },
      {
        value: "E",
        text: "顺着开个玩笑，把话头岔开",
        traitScores: { A: 0, C: -1, E: -1, O: 0, X: 3, P: 2 }
      }
    ]
  },
  {
    id: "Q21",
    level: 2,
    category: "规则利用",
    scenarioText: "玩桌游时，你发现一条没人用的规则，用了能翻盘。",
    questionText: "你会用吗？",
    primaryTraits: ["O", "C", "A"],
    options: [
      {
        value: "A",
        text: "马上用起来，赢下这局",
        traitScores: { A: -1, C: 0, E: -1, O: 4, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "先问大家这条规则是不是这么算",
        traitScores: { A: 0, C: 2, E: 0, O: -1, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "有点犹豫，怕对手不高兴",
        traitScores: { A: 2, C: -1, E: -1, O: -1, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "不提这个规则，继续正常玩",
        traitScores: { A: -1, C: -1, E: 2, O: -2, X: 0, P: 0 }
      }
    ]
  },
  {
    id: "Q21_v1",
    level: 2,
    category: "规则利用",
    scenarioText: "群里抢红包时，你发现一个能提高成功率的小技巧。",
    questionText: "你会怎么用？",
    primaryTraits: ["O", "C", "A"],
    variantOf: "Q21",
    options: [
      {
        value: "A",
        text: "自己用，先抢到再说。",
        traitScores: { A: -3, C: 0, E: -1, O: 1, X: 0, P: -2 }
      },
      {
        value: "B",
        text: "发到群里，大家一起抢。",
        traitScores: { A: 4, C: -1, E: -1, O: 1, X: 2, P: 2 }
      },
      {
        value: "C",
        text: "懒得折腾，随缘抢。",
        traitScores: { A: -1, C: -1, E: 2, O: -1, X: -1, P: 0 }
      },
      {
        value: "D",
        text: "怕不合规矩，还是不用。",
        traitScores: { A: 0, C: 2, E: 0, O: -1, X: -1, P: 0 }
      }
    ]
  },
  {
    id: "Q22",
    level: 2,
    category: "意见保留",
    scenarioText: "朋友力荐一部电影，你看完没什么感觉。",
    questionText: "下次聊起时，你会？",
    primaryTraits: ["A", "O", "E"],
    options: [
      {
        value: "A",
        text: "说不太是我的菜",
        traitScores: { A: -2, C: 0, E: -1, O: 2, X: 1, P: -1 }
      },
      {
        value: "B",
        text: "说画面挺好看",
        traitScores: { A: 1, C: 0, E: 0, O: -1, X: 0, P: 2 }
      },
      {
        value: "C",
        text: "问ta是不是特别爱这类型",
        traitScores: { A: 1, C: 0, E: -1, O: 0, X: 0, P: -1 }
      },
      {
        value: "D",
        text: "含糊过去，等话题自己转开",
        traitScores: { A: 0, C: 0, E: 2, O: -1, X: -1, P: 0 }
      }
    ]
  },
  {
    id: "Q22_v1",
    level: 2,
    category: "意见保留",
    scenarioText: "朋友带你去ta心中全城最好吃的店，你觉得一般。",
    questionText: "ta问你怎么样，你会说？",
    primaryTraits: ["A", "O", "E"],
    variantOf: "Q22",
    options: [
      {
        value: "A",
        text: "直说一般，讲清楚哪里不行。",
        traitScores: { A: -2, C: 0, E: -1, O: 3, X: 1, P: -1 }
      },
      {
        value: "B",
        text: "夸装修和服务，不提味道。",
        traitScores: { A: 0, C: 0, E: 0, O: -1, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "夸ta会找店，问怎么发现的。",
        traitScores: { A: 3, C: 0, E: -1, O: 0, X: 1, P: 2 }
      },
      {
        value: "D",
        text: "点头说不错，不想扫兴。",
        traitScores: { A: -1, C: 0, E: 2, O: -2, X: -2, P: -1 }
      }
    ]
  },
  {
    id: "Q23",
    level: 2,
    category: "账单处理",
    scenarioText: "一起吃饭结账，金额除不尽。",
    questionText: "你一般的处理方式是？",
    primaryTraits: ["C", "A", "X"],
    options: [
      {
        value: "A",
        text: "零头我出，别算了",
        traitScores: { A: 0, C: -1, E: -1, O: 0, X: 1, P: 1 }
      },
      {
        value: "B",
        text: "算到个位，一人一份",
        traitScores: { A: -1, C: 3, E: -1, O: 0, X: 0, P: -1 }
      },
      {
        value: "C",
        text: "下次谁请客抵掉算了",
        traitScores: { A: 2, C: -1, E: 0, O: 0, X: 0, P: 1 }
      },
      {
        value: "D",
        text: "别人怎么付我怎么付",
        traitScores: { A: -1, C: -1, E: 2, O: 0, X: -1, P: -1 }
      }
    ]
  },
  {
    id: "Q23_v1",
    level: 2,
    category: "账单处理",
    scenarioText: "几个人租车出去玩，油费凑不齐整数。",
    questionText: "你会？",
    primaryTraits: ["A", "C", "E"],
    variantOf: "Q23",
    options: [
      {
        value: "A",
        text: "我发起的，这点钱我出。",
        traitScores: { A: 2, C: -1, E: -1, O: -1, X: 1, P: 2 }
      },
      {
        value: "B",
        text: "用小程序算，一人一份。",
        traitScores: { A: -2, C: 3, E: -1, O: 0, X: -1, P: -1 }
      },
      {
        value: "C",
        text: "大概分一下就行，不用算那么细。",
        traitScores: { A: 1, C: -3, E: 1, O: 2, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "先记着，最后一起算。",
        traitScores: { A: -1, C: 1, E: 1, O: -1, X: 0, P: -1 }
      }
    ]
  },
  {
    id: "Q24",
    level: 2,
    category: "信息来源",
    scenarioText: "组织聚会前，你需要确定一家餐厅。",
    questionText: "你一般怎么找？",
    primaryTraits: ["O", "C", "X"],
    options: [
      {
        value: "A",
        text: "问群里有没有人去过或有推荐",
        traitScores: { A: 2, C: -1, E: -1, O: -1, X: 2, P: 0 }
      },
      {
        value: "B",
        text: "刷点评，看评分和人均",
        traitScores: { A: -1, C: 3, E: -1, O: 0, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "回忆自己去过或听说过的地方",
        traitScores: { A: 0, C: 1, E: 1, O: -1, X: -1, P: 0 }
      },
      {
        value: "D",
        text: "随便挑一家，到了再说",
        traitScores: { A: -1, C: -3, E: 1, O: 2, X: 0, P: 0 }
      }
    ]
  },
  {
    id: "Q25",
    level: 2,
    category: "技能教授",
    scenarioText: "别人请你教一个你擅长的技能。",
    questionText: "你的教学风格是？",
    primaryTraits: ["C", "A", "O"],
    options: [
      {
        value: "A",
        text: "先做一遍给ta看，再让ta上手",
        traitScores: { A: 0, C: -1, E: -1, O: 2, X: 1, P: 0 }
      },
      {
        value: "B",
        text: "先讲原理和步骤，讲完再动手",
        traitScores: { A: -1, C: 3, E: -1, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "带着ta一步步做",
        traitScores: { A: 2, C: -1, E: -1, O: -1, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "发几个教程，让ta自己看",
        traitScores: { A: -1, C: -1, E: 3, O: -1, X: -1, P: 0 }
      }
    ]
  },
  {
    id: "Q26",
    level: 2,
    category: "圈子定位",
    scenarioText: "朋友组的局来了十来个人，大半你不熟。",
    questionText: "你觉得自己最常扮演的角色是？",
    primaryTraits: ["X", "A", "O", "C"],
    options: [
      {
        value: "A",
        text: "负责热场，张罗大家玩起来。",
        traitScores: { A: -1, C: 0, E: 0, O: 0, X: 3, P: 2 }
      },
      {
        value: "B",
        text: "张罗人、对接资源，让局顺起来。",
        traitScores: { A: 3, C: 1, E: 0, O: -1, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "聊得深，顺便给大家科普。",
        traitScores: { A: -1, C: 1, E: 0, O: 4, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "先在边上看着，偶尔搭两句。",
        traitScores: { A: -2, C: -2, E: 0, O: -2, X: -2, P: -2 }
      },
      {
        value: "E",
        text: "照顾落单的人。",
        traitScores: { A: 1, C: 0, E: 0, O: -1, X: -1, P: 0 }
      }
    ]
  },
  {
    id: "Q27",
    level: 2,
    category: "创意产出",
    scenarioText: "开会头脑风暴，领导说想什么都行。",
    questionText: "你通常会给出什么？",
    primaryTraits: ["O", "C", "X"],
    options: [
      {
        value: "A",
        text: "一堆点子，好坏都有",
        traitScores: { A: 0, C: -3, E: 0, O: 1, X: 2, P: 0 }
      },
      {
        value: "B",
        text: "几个能落地的方案",
        traitScores: { A: 0, C: 3, E: 0, O: -2, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "一个大而完整的想法",
        traitScores: { A: -1, C: 0, E: 0, O: 3, X: -2, P: 0 }
      },
      {
        value: "D",
        text: "在别人的想法上补两句",
        traitScores: { A: 1, C: 0, E: 0, O: -2, X: 0, P: 0 }
      }
    ]
  },
  {
    id: "Q28",
    level: 2,
    category: "社交焦虑",
    scenarioText: "群里你发了条消息，半天没人回。",
    questionText: "你心里更接近？",
    primaryTraits: ["E", "X"],
    options: [
      {
        value: "A",
        text: "有点尴尬，想是不是说错了话",
        traitScores: { A: 0, C: -1, E: -3, O: 0, X: -2, P: 0 }
      },
      {
        value: "B",
        text: "没往心里去，大家可能在忙",
        traitScores: { A: 0, C: -1, E: 3, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "@一个可能感兴趣的人",
        traitScores: { A: 0, C: -1, E: 0, O: 0, X: 2, P: 0 }
      },
      {
        value: "D",
        text: "回头看看是不是自己没说清楚",
        traitScores: { A: 0, C: 3, E: 0, O: 0, X: 0, P: 0 }
      }
    ]
  },
  {
    id: "Q29",
    level: 2,
    category: "惊喜反应",
    scenarioText: "推开门，一屋子人齐声喊生日快乐。",
    questionText: "你的第一反应是？",
    primaryTraits: ["A", "X", "E"],
    options: [
      {
        value: "A",
        text: "愣住，然后去抱最近的朋友",
        traitScores: { A: 2, C: 0, E: -1, O: 0, X: 0, P: 1 }
      },
      {
        value: "B",
        text: "大叫一声，笑得最响",
        traitScores: { A: -1, C: 0, E: -2, O: 0, X: 3, P: 1 }
      },
      {
        value: "C",
        text: "有点懵，跟着笑，说谢谢",
        traitScores: { A: 0, C: 0, E: 3, O: 0, X: 0, P: -1 }
      },
      {
        value: "D",
        text: "高兴，但被这么多人看着有点累",
        traitScores: { A: -1, C: 0, E: 0, O: 0, X: -3, P: -1 }
      }
    ]
  },
  {
    id: "Q30",
    level: 2,
    category: "反馈行为",
    scenarioText: "活动结束后，组织者在群里发起匿名反馈问卷。",
    questionText: "你一般会？",
    primaryTraits: ["C", "P", "E", "A"],
    options: [
      {
        value: "A",
        text: "认真填，好的坏的都写",
        traitScores: { A: 0, C: 4, E: -1, O: 0, X: 0, P: -1 }
      },
      {
        value: "B",
        text: "多写好的，建议说得客气",
        traitScores: { A: 2, C: -1, E: -1, O: 0, X: 0, P: 3 }
      },
      {
        value: "C",
        text: "打分，评论写两句",
        traitScores: { A: -1, C: -1, E: 1, O: 0, X: 0, P: -1 }
      },
      {
        value: "D",
        text: "没什么想说的就不填",
        traitScores: { A: -1, C: -2, E: 1, O: 0, X: 0, P: -1 }
      }
    ]
  },
  {
    id: "Q31",
    level: 2,
    category: "集体决策",
    scenarioText: "一群朋友计划出去玩，去哪儿还没定。",
    questionText: "讨论时你通常？",
    primaryTraits: ["X", "A", "C", "E"],
    options: [
      {
        value: "A",
        text: "把自己想去的那条讲清楚",
        traitScores: { A: -2, C: -1, E: -1, O: 2, X: 4, P: 0 }
      },
      {
        value: "B",
        text: "听大家怎么说，找个折中",
        traitScores: { A: 4, C: 0, E: 0, O: -1, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "算一下每条路线的预算和时间",
        traitScores: { A: -1, C: 2, E: -1, O: 0, X: -1, P: 0 }
      },
      {
        value: "D",
        text: "随便，定好了告诉我",
        traitScores: { A: -1, C: -1, E: 2, O: -1, X: -2, P: 0 }
      }
    ]
  },
  {
    id: "Q32",
    level: 2,
    category: "游戏偏好",
    scenarioText: "玩真心话大冒险，轮到你了。",
    questionText: "你更倾向于？",
    primaryTraits: ["X", "A", "E"],
    options: [
      {
        value: "A",
        text: "大冒险",
        traitScores: { A: -1, C: -2, E: -2, O: 0, X: 3, P: 3 }
      },
      {
        value: "B",
        text: "真心话，但别问太私人的",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: -1 }
      },
      {
        value: "C",
        text: "看在场都是谁",
        traitScores: { A: 2, C: 1, E: 0, O: 0, X: -1, P: -1 }
      },
      {
        value: "D",
        text: "哪边轻松选哪边",
        traitScores: { A: -1, C: 1, E: 2, O: 0, X: -2, P: -1 }
      }
    ]
  },
  {
    id: "Q33",
    level: 2,
    category: "意外冲突",
    scenarioText: "过道里不小心撞到人，对方皱着眉嘟囔了一句。",
    questionText: "你的第一反应是？",
    primaryTraits: ["E", "A", "C"],
    options: [
      {
        value: "A",
        text: "赶紧说声不好意思，先走开。",
        traitScores: { A: 1, C: -1, E: 2, O: 0, X: -2, P: 0 }
      },
      {
        value: "B",
        text: "心里不爽，但忍住了没接话。",
        traitScores: { A: -1, C: 1, E: 0, O: 0, X: 0, P: -1 }
      },
      {
        value: "C",
        text: "回一句「明明是你先撞的」。",
        traitScores: { A: -3, C: -1, E: -3, O: 0, X: 2, P: -2 }
      },
      {
        value: "D",
        text: "道个歉，再看看对方有没有事。",
        traitScores: { A: 3, C: 1, E: 1, O: 0, X: 0, P: 3 }
      }
    ]
  },
  {
    id: "Q34",
    level: 2,
    category: "信息分享",
    scenarioText: "刷到一篇长文，正好是你朋友那行的干货。",
    questionText: "你会怎么处理这篇长文？",
    primaryTraits: ["A", "O", "C", "X"],
    options: [
      {
        value: "A",
        text: "直接转给ta，说这个你会喜欢",
        traitScores: { A: 1, C: -1, E: -1, O: 1, X: 3, P: 0 }
      },
      {
        value: "B",
        text: "看完整理几条重点，再发给ta",
        traitScores: { A: 3, C: 2, E: -1, O: 2, X: 0, P: 1 }
      },
      {
        value: "C",
        text: "先存着，见面再聊",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: -1, P: 2 }
      },
      {
        value: "D",
        text: "不操这个心，ta自己会刷到",
        traitScores: { A: -3, C: -1, E: 0, O: -2, X: 0, P: -3 }
      },
      {
        value: "E",
        text: "怕打扰ta，最后没发",
        traitScores: { A: -1, C: 0, E: 2, O: -1, X: -2, P: 0 }
      }
    ]
  },
  {
    id: "Q35",
    level: 2,
    category: "计划变动",
    scenarioText: "周末出游因天气取消，改成了室内聚会。",
    questionText: "你的心态是？",
    primaryTraits: ["E", "O", "P"],
    options: [
      {
        value: "A",
        text: "挺失望，室内聚会也不想去了",
        traitScores: { A: -1, C: -1, E: -4, O: -2, X: 0, P: -3 }
      },
      {
        value: "B",
        text: "有点可惜，转头去找室内能玩的",
        traitScores: { A: 0, C: 1, E: 1, O: 3, X: 2, P: 1 }
      },
      {
        value: "C",
        text: "室内也挺好，能安静聊天",
        traitScores: { A: 2, C: -1, E: 3, O: 0, X: 0, P: 2 }
      },
      {
        value: "D",
        text: "不去了，在家待着",
        traitScores: { A: -1, C: 1, E: 0, O: -1, X: -2, P: 0 }
      }
    ]
  },
  {
    id: "Q36",
    level: 2,
    category: "接受新事物",
    scenarioText: "朋友推荐一个你没接触过的活动。",
    questionText: "你的第一反应是？",
    primaryTraits: ["O", "C", "A"],
    options: [
      {
        value: "A",
        text: "听起来很有趣，我很愿意尝试一下",
        traitScores: { A: 0, C: -1, E: -1, O: 2, X: -1, P: 0 }
      },
      {
        value: "B",
        text: "先了解一下细节再决定",
        traitScores: { A: -1, C: 2, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "如果朋友陪我一起去，我可能愿意试一试",
        traitScores: { A: 2, C: -1, E: -1, O: 0, X: 2, P: 0 }
      },
      {
        value: "D",
        text: "不太感兴趣，我还是喜欢做自己熟悉的事",
        traitScores: { A: -1, C: 0, E: 2, O: -2, X: -1, P: 0 }
      }
    ]
  },
  {
    id: "Q37",
    level: 2,
    category: "重大建议",
    scenarioText: "朋友来问你一个很难的决定。",
    questionText: "你一般怎么回应？",
    primaryTraits: ["C", "A", "P"],
    options: [
      {
        value: "A",
        text: "帮ta把利弊一条条列出来。",
        traitScores: { A: -1, C: 3, E: 0, O: 0, X: -1, P: -1 }
      },
      {
        value: "B",
        text: "先问ta到底怎么想，不急着给建议。",
        traitScores: { A: 3, C: -1, E: 0, O: 0, X: -1, P: -1 }
      },
      {
        value: "C",
        text: "讲讲自己或别人的类似经历。",
        traitScores: { A: 0, C: -1, E: 0, O: 0, X: 3, P: 0 }
      },
      {
        value: "D",
        text: "直接说我的看法，不绕弯子。",
        traitScores: { A: -3, C: 0, E: 0, O: 0, X: 0, P: -2 }
      },
      {
        value: "E",
        text: "让ta跟着感觉走，我都支持。",
        traitScores: { A: 1, C: -1, E: 0, O: 0, X: -1, P: 4 }
      }
    ]
  },
  {
    id: "Q38",
    level: 2,
    category: "高强度社交",
    scenarioText: "派对音乐很响，人挤人。",
    questionText: "一小时后，你感觉如何？",
    primaryTraits: ["X", "E"],
    options: [
      {
        value: "A",
        text: "越玩越起劲",
        traitScores: { A: -1, C: 0, E: -3, O: 0, X: 3, P: 3 }
      },
      {
        value: "B",
        text: "有点累，想找个安静角落待会儿",
        traitScores: { A: -1, C: 0, E: 1, O: 0, X: -1, P: -1 }
      },
      {
        value: "C",
        text: "找到几个人聊得挺深",
        traitScores: { A: 3, C: 0, E: 0, O: 0, X: 1, P: -1 }
      },
      {
        value: "D",
        text: "在想什么时候能走",
        traitScores: { A: -1, C: 0, E: 2, O: 0, X: -3, P: -1 }
      }
    ]
  },
  {
    id: "Q39",
    level: 2,
    category: "展示偏好",
    scenarioText: "项目做完，要派一个人上台总结。",
    questionText: "你更希望？",
    primaryTraits: ["X", "C", "E"],
    options: [
      {
        value: "A",
        text: "我来讲",
        traitScores: { A: -1, C: -1, E: -2, O: 0, X: 3, P: 0 }
      },
      {
        value: "B",
        text: "我准备内容，别人去讲",
        traitScores: { A: -1, C: 2, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "我配合，做提示补充",
        traitScores: { A: 3, C: 0, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "我尽量不参与展示环节",
        traitScores: { A: -1, C: -1, E: 2, O: 0, X: -3, P: 0 }
      }
    ]
  },
  {
    id: "Q40",
    level: 2,
    category: "关系深度",
    scenarioText: "你加入了一个每周活动的社团，已经三个月。",
    questionText: "三个月下来，你认识了多少人？",
    primaryTraits: ["A", "E", "X"],
    options: [
      {
        value: "A",
        text: "大半能叫出名字，有几个熟的",
        traitScores: { A: 3, C: 0, E: -1, O: 0, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "只和一两个人熟",
        traitScores: { A: -1, C: 0, E: 1, O: 0, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "谁都能聊两句",
        traitScores: { A: 0, C: 0, E: -1, O: 0, X: 3, P: 0 }
      },
      {
        value: "D",
        text: "主要顾着活动，人没太记住",
        traitScores: { A: -2, C: 0, E: 1, O: 0, X: -2, P: 0 }
      }
    ]
  },
  {
    id: "Q41",
    level: 2,
    category: "事后讨论",
    scenarioText: "电影散场，你和朋友走出影院。",
    questionText: "你一般会？",
    primaryTraits: ["O", "A", "E", "X"],
    options: [
      {
        value: "A",
        text: "马上聊剧情，聊着聊着争起来",
        traitScores: { A: -1, C: 0, E: -1, O: 3, X: 2, P: 0 }
      },
      {
        value: "B",
        text: "先问ta觉得怎么样",
        traitScores: { A: 3, C: 0, E: 0, O: -1, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "说两句感受，ta想深聊再说",
        traitScores: { A: -1, C: 0, E: 1, O: -1, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "还在戏里，一时不想说话",
        traitScores: { A: -1, C: 0, E: 0, O: -1, X: -2, P: 0 }
      }
    ]
  },
  {
    id: "Q42",
    level: 2,
    category: "介绍朋友",
    scenarioText: "你介绍两个朋友认识，结果冷场了。",
    questionText: "你会？",
    primaryTraits: ["A", "E", "X"],
    options: [
      {
        value: "A",
        text: "抛一个两人都熟的话题",
        traitScores: { A: 2, C: 0, E: -1, O: 0, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "觉得是自己的责任，硬找话题",
        traitScores: { A: 1, C: 3, E: -1, O: 0, X: -1, P: -2 }
      },
      {
        value: "C",
        text: "不管，聊不起来就算了",
        traitScores: { A: -2, C: -1, E: 3, O: 0, X: -2, P: 0 }
      },
      {
        value: "D",
        text: "开个玩笑，或者换个活动",
        traitScores: { A: -1, C: -2, E: -1, O: 0, X: 3, P: 2 }
      }
    ]
  },
  {
    id: "Q43",
    level: 2,
    category: "日程风格",
    scenarioText: "你的周末通常是什么样？",
    questionText: "",
    primaryTraits: ["X", "E", "A", "C"],
    options: [
      {
        value: "A",
        text: "提前几周就把周末排满",
        traitScores: { A: 0, C: 0, E: -2, O: 0, X: 3, P: 3 }
      },
      {
        value: "B",
        text: "有一两项固定活动",
        traitScores: { A: 0, C: 1, E: 0, O: 0, X: 0, P: -1 }
      },
      {
        value: "C",
        text: "尽量留白，需要独处时间",
        traitScores: { A: -1, C: -1, E: 3, O: 0, X: -2, P: -1 }
      },
      {
        value: "D",
        text: "主动攒局，约小范围见面",
        traitScores: { A: 1, C: 0, E: -1, O: 0, X: -1, P: -1 }
      }
    ]
  },
  {
    id: "Q44",
    level: 2,
    category: "求助方式",
    scenarioText: "你需要找一个朋友帮你一个不大不小的忙。",
    questionText: "你一般会如何开口？",
    primaryTraits: ["A", "C", "X"],
    options: [
      {
        value: "A",
        text: "直接开口，说不行也没关系",
        traitScores: { A: -1, C: -1, E: 1, O: 0, X: 2, P: 0 }
      },
      {
        value: "B",
        text: "先聊两句，再提，说会还这个人情",
        traitScores: { A: 1, C: 0, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "想很久，确认不麻烦才开口",
        traitScores: { A: 0, C: -1, E: -1, O: 0, X: -2, P: 0 }
      },
      {
        value: "D",
        text: "先在心里过一遍谁最合适",
        traitScores: { A: 0, C: 2, E: 0, O: 0, X: 0, P: 0 }
      }
    ]
  },
  {
    id: "Q45",
    level: 2,
    category: "创造力表达",
    scenarioText: "参加一个手工DIY工作坊，老师讲解了基本步骤后让大家自由发挥。",
    questionText: "你会？",
    primaryTraits: ["C", "O", "A"],
    options: [
      {
        value: "A",
        text: "按老师教的做，做到标准",
        traitScores: { A: -1, C: 2, E: 1, O: -2, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "在老师的基础上改出自己的版本",
        traitScores: { A: -1, C: 0, E: -1, O: 4, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "跟旁边的人聊，互相看看",
        traitScores: { A: 3, C: -1, E: -1, O: -1, X: 2, P: 0 }
      },
      {
        value: "D",
        text: "有点没头绪，想再听老师讲",
        traitScores: { A: -1, C: -1, E: 1, O: -1, X: -1, P: 0 }
      }
    ]
  },
  {
    id: "Q46",
    level: 2,
    category: "观点冲突",
    scenarioText: "你刚说完一个观点，就被人强烈反对。",
    questionText: "你的第一反应是？",
    primaryTraits: ["X", "E", "O"],
    options: [
      {
        value: "A",
        text: "被激起来了，把理由讲得更足",
        traitScores: { A: 0, C: 1, E: -1, O: 0, X: 2, P: 0 }
      },
      {
        value: "B",
        text: "有点不自在，想快点过去",
        traitScores: { A: 0, C: -1, E: -1, O: -1, X: -2, P: 0 }
      },
      {
        value: "C",
        text: "想知道ta为什么这么想",
        traitScores: { A: 0, C: 1, E: -1, O: 2, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "觉得正常，本来就会有分歧",
        traitScores: { A: 0, C: -1, E: 3, O: -1, X: 0, P: 0 }
      }
    ]
  },
  {
    id: "Q47",
    level: 2,
    category: "祝贺方式",
    scenarioText: "朋友取得了一个很棒的成就，在朋友圈公布。",
    questionText: "你一般会如何表示祝贺？",
    primaryTraits: ["P", "A", "E", "X"],
    options: [
      {
        value: "A",
        text: "马上点赞，评论写一长段",
        traitScores: { A: 0, C: -1, E: -2, O: 0, X: 3, P: 3 }
      },
      {
        value: "B",
        text: "私聊，说点只属于我们的话",
        traitScores: { A: 2, C: 0, E: -1, O: 0, X: -1, P: -1 }
      },
      {
        value: "C",
        text: "点个赞，或者留句恭喜",
        traitScores: { A: -2, C: 0, E: 3, O: 0, X: 0, P: -1 }
      },
      {
        value: "D",
        text: "记着，见面再说",
        traitScores: { A: 0, C: 1, E: 0, O: 0, X: -2, P: -1 }
      }
    ]
  },
  {
    id: "Q48",
    level: 2,
    category: "知识探索",
    scenarioText: "你最近对某个话题上了头。",
    questionText: "你会怎么往下查？",
    primaryTraits: ["O", "C", "A"],
    options: [
      {
        value: "A",
        text: "刷视频、翻短文，看一堆",
        traitScores: { A: -1, C: -2, E: 0, O: 1, X: 1, P: 0 }
      },
      {
        value: "B",
        text: "找本书或长报道，从头读完",
        traitScores: { A: -1, C: 2, E: 0, O: 2, X: -2, P: 0 }
      },
      {
        value: "C",
        text: "找感兴趣的朋友一起聊",
        traitScores: { A: 2, C: 0, E: -2, O: 0, X: 1, P: 0 }
      },
      {
        value: "D",
        text: "过几天可能就淡了",
        traitScores: { A: 0, C: 0, E: 2, O: -3, X: 0, P: 0 }
      }
    ]
  },
  {
    id: "Q49",
    level: 2,
    category: "探索行为",
    scenarioText: "一个大型节日市集，有各种小吃、手作和表演。",
    questionText: "你怎么逛？",
    primaryTraits: ["X", "C", "E", "O"],
    options: [
      {
        value: "A",
        text: "每个摊位都看看，尝尝小吃",
        traitScores: { A: -1, C: -2, E: -2, O: 3, X: 3, P: 1 }
      },
      {
        value: "B",
        text: "先绕场一周了解全貌，再有选择地重点逛",
        traitScores: { A: -1, C: 4, E: 0, O: -1, X: -1, P: -1 }
      },
      {
        value: "C",
        text: "和朋友一边逛一边聊天，逛什么是次要的",
        traitScores: { A: 3, C: -1, E: 0, O: -1, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "人多就不去，找些人少的角落",
        traitScores: { A: -1, C: -1, E: 2, O: -1, X: -2, P: 0 }
      }
    ]
  },
  {
    id: "Q50",
    level: 2,
    category: "秘密处理",
    scenarioText: "你无意中知道了一个朋友的秘密，不是什么坏事。",
    questionText: "你会怎么办？",
    primaryTraits: ["A", "C", "E"],
    options: [
      {
        value: "A",
        text: "烂在肚子里，当不知道",
        traitScores: { A: 0, C: 2, E: 1, O: 0, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "可能跟最信得过的人提一句",
        traitScores: { A: -1, C: -2, E: 0, O: 0, X: 1, P: 0 }
      },
      {
        value: "C",
        text: "找机会从关心的角度问ta",
        traitScores: { A: 2, C: 0, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "有点负担，见面都不知道怎么开口",
        traitScores: { A: -1, C: 0, E: -1, O: 0, X: -1, P: 0 }
      }
    ]
  },

  // ── Pure calibration questions (Q51-Q54) ──────────────────────────
  // Deterministic single-trait items injected after anchors based on
  // cohort detection.  Each option loads on exactly ONE trait at ±2
  // magnitude (gentler than standard ±3 to avoid overpowering adaptive
  // measurements).  Control: config.enableCalibrationQuestions.

  {
    id: "Q51_PureX",
    level: 2,
    category: "纯X矩阵",
    scenarioText: "周末独自看展，几个陌生人来搭话，问你要不要加入一起逛。",
    questionText: "你的真实感受是？",
    primaryTraits: ["X"],
    isForcedChoice: true,
    cohortTag: "social_catalyst",
    options: [
      { value: "A", text: "太好了，正好认识新朋友", traitScores: { A: 0, C: 0, E: 0, O: 0, X: 2, P: 0 } },
      { value: "B", text: "行，一起逛，但别太久", traitScores: { A: 0, C: 0, E: 0, O: 0, X: 1, P: 0 } },
      { value: "C", text: "有点犹豫，怕融不进去", traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 0 } },
      { value: "D", text: "不去，跟陌生人待着太累", traitScores: { A: 0, C: 0, E: 0, O: 0, X: -3, P: 0 } }
    ]
  },
  {
    id: "Q52_PureO",
    level: 2,
    category: "纯O矩阵",
    scenarioText: "朋友推荐了一本关于冷门历史事件的非虚构书籍。",
    questionText: "你会？",
    primaryTraits: ["O"],
    isForcedChoice: true,
    cohortTag: "creative_explorer",
    options: [
      { value: "A", text: "马上下单，就爱看这种", traitScores: { A: 0, C: 0, E: 0, O: 2, X: 0, P: 0 } },
      { value: "B", text: "加进书单，有空再说", traitScores: { A: 0, C: 0, E: 0, O: 1, X: 0, P: 0 } },
      { value: "C", text: "不是特别相关就不看", traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 0 } },
      { value: "D", text: "没兴趣，不如看部电影", traitScores: { A: 0, C: 0, E: 0, O: -3, X: 0, P: 0 } }
    ]
  },
  {
    id: "Q53_PureC",
    level: 2,
    category: "纯C矩阵",
    scenarioText: "你答应帮朋友策划一个活动，离截止日期还有两周。",
    questionText: "你一般会？",
    primaryTraits: ["C"],
    isForcedChoice: true,
    cohortTag: "quiet_anchor",
    options: [
      { value: "A", text: "当天列清单，拆到每天", traitScores: { A: 0, C: 2, E: 0, O: 0, X: 0, P: 0 } },
      { value: "B", text: "提前一周开始，按顺序做", traitScores: { A: 0, C: 1, E: 0, O: 0, X: 0, P: 0 } },
      { value: "C", text: "拖到最后两天突击", traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 0 } },
      { value: "D", text: "常忘截止日，得有人催", traitScores: { A: 0, C: -3, E: 0, O: 0, X: 0, P: 0 } }
    ]
  },
  {
    id: "Q54_PureP",
    level: 2,
    category: "纯P矩阵",
    scenarioText: "你特别期待的一场户外活动因为天气原因临时取消了。",
    questionText: "你内心的第一反应更接近？",
    primaryTraits: ["P"],
    isForcedChoice: true,
    cohortTag: "social_catalyst",
    options: [
      { value: "A", text: "没事，改天去可能更好", traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 2 } },
      { value: "B", text: "失望一下，换个室内的也行", traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 1 } },
      { value: "C", text: "郁闷半天，别的事也不想做", traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 0 } },
      { value: "D", text: "烦，整个周末都毁了", traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: -3 } }
    ]
  },
];
