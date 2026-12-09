/**
 * V4 Adaptive Assessment - L1 Foundation Questions (Q1-Q15)
 */

import { AdaptiveQuestion } from './types';

export const questionsV4L1: AdaptiveQuestion[] = [
  {
    id: "Q1",
    level: 1,
    category: "社交启动",
    scenarioText: "搬来第一周，同层邻居拎着菜进电梯：晚上几家凑一桌，你也来？",
    questionText: "你会怎么回？",
    primaryTraits: ["X", "C", "E"],
    isAnchor: true,
    discriminationIndex: 0.42,
    options: [
      {
        value: "A",
        text: "好，我放个包就来",
        traitScores: { A: -1, C: -1, E: -2, O: 3, X: 3, P: 1 }
      },
      {
        value: "B",
        text: "行，加个微信，有局叫我",
        traitScores: { A: 1, C: 2, E: 0, O: -1, X: -1, P: -1 }
      },
      {
        value: "C",
        text: "今晚有约了，改天我请",
        traitScores: { A: 2, C: 0, E: 1, O: -1, X: 0, P: 1 }
      },
      {
        value: "D",
        text: "谢谢，我今晚想自己待会儿",
        traitScores: { A: -2, C: -1, E: 1, O: -1, X: -2, P: -1 }
      }
    ]
  },
  {
    id: "Q2",
    level: 1,
    category: "决策参与",
    scenarioText: "部门团建去哪，群里列了几个去处，还没定。",
    questionText: "你会在群里说什么？",
    primaryTraits: ["O", "C", "X"],
    isAnchor: true,
    discriminationIndex: 0.45,
    options: [
      {
        value: "A",
        text: "我都行，你们定",
        traitScores: { A: 1, C: -2, E: -1, O: 2, X: 0, P: 1 }
      },
      {
        value: "B",
        text: "我查下距离和评分，列个表",
        traitScores: { A: 0, C: 4, E: -1, O: -2, X: 0, P: -1 }
      },
      {
        value: "C",
        text: "要不试试最特别的那个？",
        traitScores: { A: -1, C: -2, E: -1, O: 2, X: 0, P: 1 }
      },
      {
        value: "D",
        text: "我想去能安静聊天的地方",
        traitScores: { A: 0, C: 0, E: 3, O: -2, X: 0, P: -1 }
      }
    ]
  },
  {
    id: "Q3",
    level: 1,
    category: "能量优先级",
    scenarioText: "周末你给自己排了件事，朋友的聚会邀请正好撞上。",
    questionText: "你会怎么选？",
    primaryTraits: ["X", "C", "E"],
    isAnchor: true,
    discriminationIndex: 0.48,
    options: [
      {
        value: "A",
        text: "行，计划挪到明天，今晚去凑热闹",
        traitScores: { A: -1, C: -2, E: -1, O: 0, X: 4, P: 2 }
      },
      {
        value: "B",
        text: "这次不去了，按原计划来",
        traitScores: { A: -1, C: 3, E: 4, O: 0, X: -2, P: 0 }
      },
      {
        value: "C",
        text: "要不你们来我这边？或者改天再约",
        traitScores: { A: 3, C: 0, E: 0, O: 0, X: -1, P: 0 }
      },
      {
        value: "D",
        text: "有点烦，先缓一缓再回他",
        traitScores: { A: -1, C: -1, E: -3, O: 0, X: -1, P: -2 }
      }
    ]
  },
  {
    id: "Q4",
    level: 1,
    category: "学习偏好",
    scenarioText: "朋友教你玩一个规则复杂的新桌游。",
    questionText: "你想让他怎么教？",
    primaryTraits: ["O", "C", "X"],
    isAnchor: true,
    discriminationIndex: 0.44,
    options: [
      {
        value: "A",
        text: "快讲完，直接开一局",
        traitScores: { A: 0, C: -1, E: 0, O: 1, X: 3, P: 0 }
      },
      {
        value: "B",
        text: "一步一步来，不懂就问",
        traitScores: { A: 0, C: 3, E: -2, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "我先看你们玩一局",
        traitScores: { A: 0, C: -1, E: 1, O: 0, X: -1, P: 0 }
      },
      {
        value: "D",
        text: "别让我打头，看懂再上",
        traitScores: { A: 0, C: -1, E: 1, O: -1, X: -2, P: 0 }
      }
    ]
  },
  {
    id: "Q5",
    level: 1,
    category: "团体形象",
    scenarioText: "难得聚齐，长辈要拍全家福。",
    questionText: "你会做什么？",
    primaryTraits: ["X", "A", "E"],
    isAnchor: true,
    discriminationIndex: 0.52,
    options: [
      {
        value: "A",
        text: "主动当摄影师，指挥大家站位",
        traitScores: { A: -2, C: -1, E: -2, O: 0, X: 3, P: 2 }
      },
      {
        value: "B",
        text: "把站在边上的人拉进来",
        traitScores: { A: 4, C: 1, E: -1, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "找个位置站好，配合大家",
        traitScores: { A: -1, C: 1, E: 3, O: 0, X: -1, P: 0 }
      },
      {
        value: "D",
        text: "站最边上，尽量不抢镜",
        traitScores: { A: -1, C: -1, E: 0, O: 0, X: -2, P: -2 }
      }
    ]
  },
  {
    id: "Q6",
    level: 1,
    category: "优化倾向",
    scenarioText: "群里刚商量好聚餐的店，你刷到附近一家评分更高的新店。",
    questionText: "你会怎么做？",
    primaryTraits: ["O", "A", "C"],
    isAnchor: true,
    discriminationIndex: 0.46,
    options: [
      {
        value: "A",
        text: "直接在群里@组织者，说换这家",
        traitScores: { A: -1, C: 0, E: 0, O: 3, X: 1, P: 0 }
      },
      {
        value: "B",
        text: "私聊组织者，提一句有个新选择",
        traitScores: { A: 2, C: 2, E: -1, O: -1, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "算了，按大家的来",
        traitScores: { A: -1, C: -1, E: 1, O: -1, X: -1, P: 0 }
      },
      {
        value: "D",
        text: "只告诉身边一两个人",
        traitScores: { A: 0, C: -1, E: 0, O: -1, X: 0, P: 0 }
      }
    ]
  },
  {
    id: "Q9",
    level: 2,
    category: "观点表达",
    scenarioText: "群里话题聊得正热，你有个截然不同但有趣的角度。",
    questionText: "你会怎么说？",
    cohortTag: 'creative_explorer',
    primaryTraits: ["X", "O", "E"],
    options: [
      {
        value: "A",
        text: "直接抛出来，带起新话题",
        traitScores: { A: -2, C: -2, E: -1, O: 3, X: 0, P: 1 }
      },
      {
        value: "B",
        text: "先看大家反应，合适再说",
        traitScores: { A: 0, C: 2, E: 2, O: -1, X: 0, P: -1 }
      },
      {
        value: "C",
        text: "私下和聊得最投入的人说",
        traitScores: { A: 2, C: 0, E: -1, O: -1, X: 0, P: 1 }
      },
      {
        value: "D",
        text: "想了想，算了",
        traitScores: { A: 0, C: 0, E: 0, O: -1, X: 0, P: -1 }
      }
    ]
  },
  {
    id: "Q10",
    level: 2,
    category: "延迟反应",
    scenarioText: "活动晚了半小时还没开始。",
    questionText: "这半小时，你更像哪种状态？",
    cohortTag: 'quiet_anchor',
    primaryTraits: ["E", "A", "C"],
    options: [
      {
        value: "A",
        text: "有点焦躁，希望有人推动一下",
        traitScores: { A: -1, C: 0, E: -3, O: 0, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "没关系，正好和旁边的人聊聊",
        traitScores: { A: 3, C: -1, E: 1, O: 0, X: 1, P: 0 }
      },
      {
        value: "C",
        text: "在心里过一遍，哪里没安排好",
        traitScores: { A: -1, C: 2, E: 1, O: 0, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "刷手机，等通知",
        traitScores: { A: -1, C: -1, E: 1, O: 0, X: -1, P: 0 }
      }
    ]
  },
  {
    id: "Q11",
    level: 2,
    category: "自我展示",
    scenarioText: "活动有个需要才艺展示的环节，自愿参与。",
    questionText: "你会怎么做？",
    primaryTraits: ["X", "E", "P"],
    cohortTag: 'social_catalyst',
    discriminationIndex: 0.48,
    options: [
      {
        value: "A",
        text: "第一个举手",
        traitScores: { A: 0, C: 0, E: -2, O: 0, X: 3, P: 1 }
      },
      {
        value: "B",
        text: "等别人先上，有人陪就上",
        traitScores: { A: 0, C: 0, E: 1, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "被点名才上，不主动",
        traitScores: { A: 0, C: 0, E: 1, O: 0, X: -3, P: -2 }
      },
      {
        value: "D",
        text: "起哄让别人上，自己鼓掌",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: 0, P: 1 }
      }
    ]
  },
  {
    id: "Q12",
    level: 2,
    category: "应变态度",
    scenarioText: "户外活动当天早晨，发现天气可能变坏。",
    questionText: "你第一个念头是什么？",
    cohortTag: 'creative_explorer',
    primaryTraits: ["O", "C", "E", "P"],
    options: [
      {
        value: "A",
        text: "也行，雨中玩一次挺特别",
        traitScores: { A: 0, C: -1, E: 0, O: 3, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "先找好室内备用方案",
        traitScores: { A: 0, C: 4, E: -1, O: -1, X: 1, P: 0 }
      },
      {
        value: "C",
        text: "组织者会管，等通知",
        traitScores: { A: 0, C: -2, E: 1, O: -1, X: 1, P: 0 }
      },
      {
        value: "D",
        text: "正好，那就不去了",
        traitScores: { A: 0, C: -1, E: 0, O: -1, X: -2, P: 0 }
      }
    ]
  },
  {
    id: "Q13",
    level: 2,
    category: "入群行为",
    scenarioText: "你被拉进一个全是陌生人的活动预备群。",
    questionText: "入群后，你一般会做什么？",
    cohortTag: 'quiet_anchor',
    primaryTraits: ["X", "C", "E"],
    options: [
      {
        value: "A",
        text: "改好群昵称，发个自我介绍",
        traitScores: { A: 0, C: -1, E: -1, O: -1, X: 3, P: 0 }
      },
      {
        value: "B",
        text: "先不说话，看大家聊什么",
        traitScores: { A: 0, C: 2, E: 1, O: -1, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "点开几个活跃的人头像，看看资料",
        traitScores: { A: 0, C: 0, E: -1, O: 3, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "设置免打扰，等活动当天再看",
        traitScores: { A: 0, C: -1, E: 1, O: -1, X: -2, P: 0 }
      }
    ]
  },
  {
    id: "Q14",
    level: 2,
    category: "决策风格",
    scenarioText: "朋友群里讨论周五去哪吃饭，推荐了好几家。",
    questionText: "你会在群里说什么？",
    cohortTag: 'steady_harmonizer',
    primaryTraits: ["O", "C", "X"],
    discriminationIndex: 0.38,
    options: [
      {
        value: "A",
        text: "都行，你们定",
        traitScores: { A: 0, C: -1, E: 3, O: -1, X: -1, P: 0 }
      },
      {
        value: "B",
        text: "查点评，对比评分",
        traitScores: { A: 0, C: 2, E: -1, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "推荐一家新开的店，去试试",
        traitScores: { A: 0, C: -1, E: -1, O: 1, X: 1, P: 0 }
      },
      {
        value: "D",
        text: "问最懂吃的朋友",
        traitScores: { A: 0, C: 0, E: -1, O: 0, X: 0, P: 0 }
      }
    ]
  },
  {
    id: "Q7",
    level: 1,
    category: "赠礼思维",
    scenarioText: "新朋友下周生日，你想送个小礼物。",
    questionText: "你会送什么？",
    primaryTraits: ["A", "O", "C"],
    isAnchor: true,
    discriminationIndex: 0.41,
    options: [
      {
        value: "A",
        text: "找对方提过喜欢的东西",
        traitScores: { A: 4, C: 1, E: -1, O: -1, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "送我喜欢的小众好物",
        traitScores: { A: -2, C: -1, E: -1, O: 1, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "买个实用的，不踩雷",
        traitScores: { A: -1, C: 1, E: 3, O: -1, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "发个红包，省事又不出错",
        traitScores: { A: -2, C: -1, E: 0, O: -3, X: 0, P: 0 }
      },
      {
        value: "E",
        text: "手写一张卡片",
        traitScores: { A: 1, C: 0, E: -1, O: 4, X: 0, P: 0 }
      }
    ]
  },
  {
    id: "Q15",
    level: 2,
    category: "关系推进",
    scenarioText: "通过活动认识的新朋友，第二天在微信上找你闲聊。",
    questionText: "你会怎么回？",
    cohortTag: 'social_catalyst',
    primaryTraits: ["A", "E", "X"],
    options: [
      {
        value: "A",
        text: "开心，正好还想再聊",
        traitScores: { A: 2, C: -1, E: 0, O: 0, X: 2, P: 3 }
      },
      {
        value: "B",
        text: "跟其他朋友一样聊",
        traitScores: { A: 0, C: -1, E: 2, O: 0, X: 0, P: -1 }
      },
      {
        value: "C",
        text: "有点意外，会想一下怎么回",
        traitScores: { A: -1, C: 3, E: 0, O: 0, X: -1, P: -1 }
      },
      {
        value: "D",
        text: "有点压力，希望对方先说想聊什么",
        traitScores: { A: -1, C: -1, E: -2, O: 0, X: -1, P: -1 }
      }
    ]
  },
  {
    id: "Q8",
    level: 1,
    category: "胜负反应",
    scenarioText: "团队游戏你们这组赢了，对方组有些失落。",
    questionText: "你更可能怎么做？",
    primaryTraits: ["P", "A", "E", "X"],
    isAnchor: true,
    discriminationIndex: 0.45,
    options: [
      {
        value: "A",
        text: "欢呼庆祝，享受赢的感觉",
        traitScores: { A: -1, C: -1, E: 0, O: 0, X: 2, P: 3 }
      },
      {
        value: "B",
        text: "过去和对方击掌，说打得不错",
        traitScores: { A: 3, C: -1, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "分析我们赢在哪，对方输在哪",
        traitScores: { A: -2, C: 3, E: 0, O: 0, X: 0, P: -2 }
      },
      {
        value: "D",
        text: "收着点，别让对方更难受",
        traitScores: { A: 0, C: -1, E: 0, O: 0, X: -2, P: -1 }
      }
    ]
  }

];
