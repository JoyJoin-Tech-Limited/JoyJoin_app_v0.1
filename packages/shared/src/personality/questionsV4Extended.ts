/**
 * V4 Adaptive Assessment - Extended Questions (L2 supplement + L3 + reverse scoring + P dimension)
 */

import { AdaptiveQuestion } from './types';
import { questionsV4ExtendedPart2 } from './questionsV4ExtendedPart2';

export const questionsV4Extended: AdaptiveQuestion[] = [
  {
    id: "Q78",
    level: 2,
    category: "独处偏好",
    scenarioText: "周五晚上，你独自一人待在家，突然收到多个朋友的邀约。",
    questionText: "你的真实想法是？",
    primaryTraits: ["X", "A", "P"],
    discriminationIndex: 0.55,
    options: [
      {
        value: "A",
        text: "终于有人约了，立刻出门",
        traitScores: { A: -1, C: -1, E: -1, O: 0, X: 4, P: 3 }
      },
      {
        value: "B",
        text: "看是谁、去做什么，合适就去",
        traitScores: { A: 0, C: 1, E: 0, O: 0, X: 1, P: -1 }
      },
      {
        value: "C",
        text: "挺享受一个人的时间，但不好意思拒绝",
        traitScores: { A: 3, C: -1, E: -1, O: 0, X: -2, P: -1 }
      },
      {
        value: "D",
        text: "今晚就想一个人，直接说有事不去",
        traitScores: { A: -2, C: 1, E: 2, O: 0, X: -3, P: -1 }
      }
    ]
  },
  {
    id: "Q79",
    level: 2,
    category: "创意类型",
    scenarioText: "头脑风暴环节，大家在想活动创意。",
    questionText: "你更擅长贡献什么类型的想法？",
    primaryTraits: ["O", "C", "X"],
    discriminationIndex: 0.52,
    options: [
      {
        value: "A",
        text: "天马行空的脑洞，可能不太现实但很有趣",
        traitScores: { A: -1, C: -3, E: -1, O: 4, X: 0, P: 1 }
      },
      {
        value: "B",
        text: "结合现实条件的创意，可行性高",
        traitScores: { A: 0, C: 1, E: 1, O: 0, X: 1, P: -1 }
      },
      {
        value: "C",
        text: "在别人的想法上改两笔",
        traitScores: { A: 1, C: 1, E: -1, O: -2, X: 0, P: 1 }
      },
      {
        value: "D",
        text: "不太主动提想法，但会认真评估每个方案",
        traitScores: { A: 0, C: 1, E: 1, O: -2, X: -1, P: -1 }
      }
    ]
  },
  {
    id: "Q80",
    level: 2,
    category: "社交动机",
    scenarioText: "聚会上，你主动跟不认识的人搭话。",
    questionText: "多半因为？",
    primaryTraits: ["A", "X", "C"],
    discriminationIndex: 0.58,
    options: [
      {
        value: "A",
        text: "单纯觉得有意思，想认识更多人",
        traitScores: { A: -2, C: -1, E: -1, O: 1, X: 3, P: 3 }
      },
      {
        value: "B",
        text: "ta有点落单，想让ta自在点",
        traitScores: { A: 3, C: -1, E: 1, O: 0, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "觉得ta和我朋友合得来，想牵个线",
        traitScores: { A: 1, C: 3, E: -1, O: -1, X: 1, P: -1 }
      },
      {
        value: "D",
        text: "我一般不会主动找人搭话",
        traitScores: { A: -2, C: -1, E: 1, O: 0, X: -3, P: -2 }
      }
    ]
  },
  {
    id: "Q81",
    level: 2,
    category: "帮助边界",
    scenarioText: "朋友半夜发消息说心情不好想聊聊。",
    questionText: "你会怎么做？",
    primaryTraits: ["A", "E", "P"],
    discriminationIndex: 0.55,
    options: [
      {
        value: "A",
        text: "马上回，聊到几点都行",
        traitScores: { A: 4, C: -1, E: -1, O: 0, X: 3, P: 3 }
      },
      {
        value: "B",
        text: "安慰两句，约明天聊",
        traitScores: { A: 1, C: 2, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "睡了没看到，明天再说",
        traitScores: { A: -1, C: 0, E: 1, O: 0, X: -1, P: -1 }
      },
      {
        value: "D",
        text: "看到也不想回",
        traitScores: { A: -4, C: -1, E: 0, O: 0, X: -2, P: -2 }
      }
    ]
  },
  {
    id: "Q82",
    level: 2,
    category: "活力状态",
    scenarioText: "周末早上醒来，天气很好。",
    questionText: "你的第一反应是？",
    primaryTraits: ["X", "P", "O"],
    discriminationIndex: 0.52,
    options: [
      {
        value: "A",
        text: "叫上朋友出去玩",
        traitScores: { A: 0, C: 0, E: -1, O: 1, X: 4, P: 4 }
      },
      {
        value: "B",
        text: "自己出门走走，享受阳光",
        traitScores: { A: 0, C: 0, E: 1, O: 1, X: 1, P: 0 }
      },
      {
        value: "C",
        text: "在家待着，开窗晒太阳",
        traitScores: { A: 0, C: 0, E: 1, O: -1, X: -2, P: -1 }
      },
      {
        value: "D",
        text: "继续睡，天气跟我无关",
        traitScores: { A: 0, C: 0, E: -1, O: -1, X: -3, P: -3 }
      }
    ]
  },
  {
    id: "Q83",
    level: 2,
    category: "观点态度",
    scenarioText: "朋友分享了一个你觉得有问题的观点。",
    questionText: "你一般会怎么反应？",
    primaryTraits: ["A", "O", "E"],
    discriminationIndex: 0.54,
    options: [
      {
        value: "A",
        text: "直接说，不怕争",
        traitScores: { A: -2, C: 0, E: 3, O: 3, X: 1, P: 0 }
      },
      {
        value: "B",
        text: "委婉说，注意措辞",
        traitScores: { A: 2, C: 1, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "想说又懒得说",
        traitScores: { A: 0, C: 0, E: -1, O: -1, X: -1, P: 0 }
      },
      {
        value: "D",
        text: "表面附和，心里不认同",
        traitScores: { A: 0, C: -1, E: -2, O: -2, X: 0, P: 0 }
      }
    ]
  },

  // ==================== L3 精准决胜题 (Q51-Q60) ====================
  {
    id: "Q51",
    level: 3,
    category: "自我价值认知",
    scenarioText: "散场时，有人说「有你在真好」。",
    questionText: "你觉得你提供的是什么？",
    primaryTraits: ["P", "A", "O", "C"],
    options: [
      {
        value: "A",
        text: "让气氛松下来",
        traitScores: { A: 0, C: -1, E: -1, O: 0, X: 2, P: 3 }
      },
      {
        value: "B",
        text: "听人说话，让人被理解",
        traitScores: { A: 3, C: -1, E: -1, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "给出别人没想到的角度",
        traitScores: { A: 0, C: -1, E: -1, O: 3, X: -1, P: 0 }
      },
      {
        value: "D",
        text: "没想过，我就是来玩的",
        traitScores: { A: -3, C: -1, E: 3, O: -3, X: -1, P: -3 }
      },
      {
        value: "E",
        text: "把事情安排妥当",
        traitScores: { A: 0, C: 4, E: 0, O: 0, X: 0, P: 0 }
      }
    ]
  },
  {
    id: "Q52",
    level: 3,
    category: "负向恐惧",
    scenarioText: "刚进一个不熟的饭局。",
    questionText: "你最怕的是？",
    primaryTraits: ["P", "X", "E", "A"],
    options: [
      {
        value: "A",
        text: "冷场",
        traitScores: { A: 0, C: -1, E: -1, O: 0, X: 1, P: 3 }
      },
      {
        value: "B",
        text: "说错话，让人印象变差",
        traitScores: { A: 0, C: 1, E: -1, O: 0, X: 0, P: -1 }
      },
      {
        value: "C",
        text: "被推上去讲话或表演",
        traitScores: { A: 0, C: -1, E: 2, O: 0, X: -1, P: -1 }
      },
      {
        value: "D",
        text: "被卷进别人的矛盾里",
        traitScores: { A: 0, C: 1, E: 0, O: 0, X: 0, P: -1 }
      }
    ]
  },
  {
    id: "Q53",
    level: 3,
    category: "隐喻认知",
    scenarioText: "哪个比喻更像你？",
    questionText: "",
    primaryTraits: ["X", "A", "C", "O"],
    options: [
      {
        value: "A",
        text: "火花塞",
        traitScores: { A: -1, C: -2, E: -2, O: -1, X: 3, P: 2 }
      },
      {
        value: "B",
        text: "粘合剂",
        traitScores: { A: 3, C: 0, E: -1, O: -2, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "指南针",
        traitScores: { A: -1, C: 2, E: 0, O: 0, X: 0, P: -1 }
      },
      {
        value: "D",
        text: "观察者",
        traitScores: { A: -1, C: 0, E: 3, O: 3, X: -2, P: -1 }
      }
    ]
  },
  {
    id: "Q54",
    level: 3,
    category: "价值观权衡",
    scenarioText: "做真实的自己，还是让在场的人都舒服",
    questionText: "哪个更重要？",
    primaryTraits: ["X", "A", "E"],
    options: [
      {
        value: "A",
        text: "做自己，不为了迎合别人改",
        traitScores: { A: -3, C: -1, E: 0, O: 1, X: 3, P: -2 }
      },
      {
        value: "B",
        text: "让大家舒服，自己让一点",
        traitScores: { A: 3, C: 0, E: -2, O: -1, X: -2, P: 1 }
      },
      {
        value: "C",
        text: "看场合，熟人面前真一点",
        traitScores: { A: 0, C: 3, E: 2, O: 0, X: -1, P: 0 }
      },
      {
        value: "D",
        text: "不冲突，我做自己就让人舒服",
        traitScores: { A: 0, C: -2, E: 0, O: 0, X: 0, P: 1 }
      }
    ]
  },
  {
    id: "Q55",
    level: 3,
    category: "历史模式",
    scenarioText: "回想过去一年，你在各种局里的样子。",
    questionText: "你更常是哪个角色？",
    primaryTraits: ["X", "A", "E"],
    options: [
      {
        value: "A",
        text: "组局、招呼人的那个",
        traitScores: { A: 0, C: 1, E: -2, O: -1, X: 3, P: 1 }
      },
      {
        value: "B",
        text: "到场就认真参与",
        traitScores: { A: 1, C: 1, E: 0, O: -1, X: 1, P: 1 }
      },
      {
        value: "C",
        text: "只去人少的场合",
        traitScores: { A: 1, C: -1, E: 0, O: 1, X: -1, P: -1 }
      },
      {
        value: "D",
        text: "在旁边看着，偶尔搭话",
        traitScores: { A: -2, C: -1, E: 2, O: 1, X: -3, P: -1 }
      }
    ]
  },
  {
    id: "Q56",
    level: 2,
    category: "助人天赋",
    scenarioText: "朋友跟你倒苦水，你更擅长？",
    questionText: "",
    primaryTraits: ["A", "C", "P"],
    options: [
      {
        value: "A",
        text: "听着，让ta觉得被理解",
        traitScores: { A: 3, C: -1, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "帮ta理清思路，找到办法",
        traitScores: { A: 0, C: 4, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "逗ta笑，先缓一缓",
        traitScores: { A: 0, C: -1, E: 0, O: 0, X: 2, P: 3 }
      },
      {
        value: "D",
        text: "说实话，我不太会接这些",
        traitScores: { A: -4, C: -1, E: 0, O: 0, X: -3, P: -4 }
      },
      {
        value: "E",
        text: "讲自己的类似经历",
        traitScores: { A: 1, C: -1, E: 0, O: 0, X: 1, P: 1 }
      }
    ]
  },
  {
    id: "Q57",
    level: 3,
    category: "高精度区分",
    scenarioText: "朋友手一滑，饮料全洒在自己身上，一桌人笑翻。",
    questionText: "这时你会做什么？",
    primaryTraits: ["X", "A", "P", "E"],
    options: [
      {
        value: "A",
        text: "补一句，把这个梗做实",
        traitScores: { A: -1, C: 0, E: -1, O: 0, X: 3, P: 2 }
      },
      {
        value: "B",
        text: "笑着递纸巾，说没事没事",
        traitScores: { A: 3, C: 0, E: -1, O: 0, X: 0, P: 2 }
      },
      {
        value: "C",
        text: "先看对方尴不尴尬，尴尬就岔开",
        traitScores: { A: 2, C: 0, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "觉得没意思，低头玩手机",
        traitScores: { A: -4, C: 0, E: 0, O: 0, X: -3, P: -4 }
      },
      {
        value: "E",
        text: "跟着笑两声，等话题过去",
        traitScores: { A: 0, C: 0, E: 2, O: 0, X: 0, P: 0 }
      }
    ]
  },
  {
    id: "Q58",
    level: 2,
    category: "助人消耗",
    scenarioText: "帮朋友这件事，哪一步最让你累？",
    questionText: "",
    primaryTraits: ["A", "C", "P"],
    options: [
      {
        value: "A",
        text: "长时间听ta倒情绪",
        traitScores: { A: -2, C: 1, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "一直想怎么帮ta解决",
        traitScores: { A: 1, C: -2, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "都不累，我挺愿意帮",
        traitScores: { A: 1, C: 1, E: 1, O: 0, X: 0, P: 2 }
      },
      {
        value: "D",
        text: "帮了半天没效果，最没劲",
        traitScores: { A: 0, C: 0, E: -1, O: 0, X: 0, P: -2 }
      }
    ]
  },
  {
    id: "Q59",
    level: 3,
    category: "情绪敏感度",
    scenarioText: "有人说：我总能先察觉到桌上气氛的变化。",
    questionText: "这话像你吗？",
    primaryTraits: ["A", "E", "O"],
    options: [
      {
        value: "A",
        text: "像，我常常最先感觉到",
        traitScores: { A: 3, C: 1, E: -1, O: 0, X: 1, P: 0 }
      },
      {
        value: "B",
        text: "有点像，但有时顾不上",
        traitScores: { A: 1, C: -1, E: 0, O: 0, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "不太像，我更在意大家在做什么",
        traitScores: { A: -1, C: 1, E: 0, O: 0, X: 1, P: 0 }
      },
      {
        value: "D",
        text: "不像，我很少注意这些",
        traitScores: { A: -3, C: -1, E: 1, O: 0, X: -1, P: 0 }
      }
    ]
  },
  {
    id: "Q60",
    level: 3,
    category: "终极价值观",
    scenarioText: "回想最近一次玩得最开心的局。",
    questionText: "最让你满意的是什么？",
    primaryTraits: ["A", "O", "P", "C", "E"],
    options: [
      {
        value: "A",
        text: "聊得真诚，彼此都懂",
        traitScores: { A: 5, C: -1, E: -1, O: 0, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "有新鲜的东西冒出来",
        traitScores: { A: -1, C: -1, E: -1, O: 3, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "全场笑个不停",
        traitScores: { A: -1, C: -1, E: -1, O: 0, X: 3, P: 3 }
      },
      {
        value: "D",
        text: "安排得顺，谁都自在",
        traitScores: { A: 0, C: 5, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "E",
        text: "早点结束，回家歇着",
        traitScores: { A: -2, C: -1, E: 1, O: -3, X: -2, P: -3 }
      },
      {
        value: "F",
        text: "能做自己，不用端着",
        traitScores: { A: -1, C: -1, E: 2, O: 0, X: 0, P: 0 }
      }
    ]
  },

  // ==================== 新增题目：反向计分题、E维度题、工作场景题、注意力检查题 ====================
  
  // 反向计分题1 - 用于检测作答一致性
  {
    id: "Q61",
    level: 2,
    category: "社交回避",
    scenarioText: "周五晚上你刚放松下来，朋友突然喊你出去。",
    questionText: "你心里最真实的想法是？",
    primaryTraits: ["X", "E"],
    isReversed: true,
    options: [
      {
        value: "A",
        text: "有点烦，怎么又是临时",
        traitScores: { A: 0, C: -1, E: 1, O: 0, X: -3, P: -2 }
      },
      {
        value: "B",
        text: "犹豫一下，但还是会去",
        traitScores: { A: 0, C: -1, E: -1, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "正好想出去，一个人待着可以改天",
        traitScores: { A: 0, C: -1, E: -1, O: 0, X: 4, P: 2 }
      },
      {
        value: "D",
        text: "看是谁、去哪儿",
        traitScores: { A: 0, C: 3, E: 1, O: 0, X: -1, P: 0 }
      }
    ]
  },

  // 反向计分题2 - 与Q5团体形象形成对照
  {
    id: "Q62",
    level: 2,
    category: "注意力分配",
    scenarioText: "聚会上大家都在自拍、发动态，气氛热闹。",
    questionText: "你更可能在做什么？",
    primaryTraits: ["X", "E", "A"],
    isReversed: true,
    options: [
      {
        value: "A",
        text: "专注和身边的人聊天，手机放一边",
        traitScores: { A: 0, C: 0, E: 2, O: 0, X: 0, P: 0 }
      },
      {
        value: "B",
        text: "帮大家拍照，自己不入镜",
        traitScores: { A: 2, C: 0, E: 0, O: 0, X: -1, P: 0 }
      },
      {
        value: "C",
        text: "积极参与合影和互动，顺便也发几条动态",
        traitScores: { A: -1, C: 0, E: -1, O: 0, X: 3, P: 2 }
      },
      {
        value: "D",
        text: "找个安静角落休息一会儿",
        traitScores: { A: -1, C: 0, E: -1, O: 0, X: -2, P: -2 }
      }
    ]
  },

  // E维度直接测量题1 - 情绪稳定性
  {
    id: "Q63",
    level: 2,
    category: "情绪调节",
    scenarioText: "活动中有人无意中说了一句让你不太舒服的话。",
    questionText: "你一般需要多久才能释怀？",
    primaryTraits: ["E", "A", "P"],
    options: [
      {
        value: "A",
        text: "几秒钟就过去了",
        traitScores: { A: 0, C: 0, E: 4, O: 0, X: 2, P: 3 }
      },
      {
        value: "B",
        text: "当时会有点介意，但活动结束前就忘了",
        traitScores: { A: 0, C: 0, E: 1, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "可能会影响接下来一段时间的心情",
        traitScores: { A: 0, C: 0, E: -2, O: 0, X: -1, P: -1 }
      },
      {
        value: "D",
        text: "会反复想这件事，甚至回家后还在琢磨",
        traitScores: { A: 0, C: 0, E: -3, O: 0, X: -1, P: -2 }
      }
    ]
  },

  // E维度直接测量题2 - 压力应对
  {
    id: "Q64",
    level: 2,
    category: "压力应对",
    scenarioText: "活动当天出现了意外状况，需要临时调整计划。",
    questionText: "你的典型反应是？",
    primaryTraits: ["E", "C", "P"],
    options: [
      {
        value: "A",
        text: "先稳住，想办法",
        traitScores: { A: 0, C: 2, E: 3, O: 0, X: 0, P: 2 }
      },
      {
        value: "B",
        text: "虽然有点紧张，但还是能正常处理",
        traitScores: { A: 0, C: 0, E: 1, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "会感到焦虑，需要一点时间来调整情绪",
        traitScores: { A: 0, C: -1, E: -1, O: 0, X: 0, P: -1 }
      },
      {
        value: "D",
        text: "觉得很烦躁，这种意外让我很不舒服",
        traitScores: { A: 0, C: -1, E: -3, O: 0, X: 0, P: -1 }
      }
    ]
  },

  // E维度直接测量题3 - 情绪恢复
  {
    id: "Q65",
    level: 2,
    category: "情绪恢复",
    scenarioText: "一次期待已久的活动因故取消了。",
    questionText: "你的情绪恢复速度通常是？",
    primaryTraits: ["E", "P", "O"],
    options: [
      {
        value: "A",
        text: "很快就能调整过来，开始想其他替代方案",
        traitScores: { A: 0, C: 0, E: 3, O: 0, X: 0, P: 3 }
      },
      {
        value: "B",
        text: "会失落一会儿，但不会影响其他安排",
        traitScores: { A: 0, C: 0, E: 1, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "找人聊聊，或者做点别的",
        traitScores: { A: 0, C: 0, E: -1, O: 0, X: 1, P: -1 }
      },
      {
        value: "D",
        text: "整天心情都会受影响，很难振作起来",
        traitScores: { A: 0, C: 0, E: -3, O: 0, X: -1, P: -2 }
      }
    ]
  },

  // 工作场景题1
  {
    id: "Q66",
    level: 2,
    category: "工作协作",
    scenarioText: "要和一个不太熟的同事合作一个项目。",
    questionText: "你更倾向？",
    primaryTraits: ["A", "C", "X"],
    options: [
      {
        value: "A",
        text: "先摸清对方怎么做事",
        traitScores: { A: 4, C: -1, E: -3, O: 0, X: 1, P: 0 }
      },
      {
        value: "B",
        text: "先把分工说清",
        traitScores: { A: -2, C: 1, E: 1, O: -1, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "边做边磨合，遇到问题再沟通",
        traitScores: { A: 0, C: -2, E: 1, O: 2, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "希望流程写清楚",
        traitScores: { A: -2, C: 2, E: 1, O: -1, X: -1, P: 0 }
      }
    ]
  },

  // 工作场景题2
  {
    id: "Q67",
    level: 2,
    category: "会议表现",
    scenarioText: "在一个重要的工作会议上，主持人请大家分享想法。",
    questionText: "你一般的表现是？",
    primaryTraits: ["X", "C", "E"],
    options: [
      {
        value: "A",
        text: "积极发言，分享自己的观点和建议",
        traitScores: { A: 0, C: -1, E: -1, O: 0, X: 3, P: 0 }
      },
      {
        value: "B",
        text: "先听，想好了再补",
        traitScores: { A: 0, C: 2, E: 1, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "除非被点名，否则倾向于保持沉默",
        traitScores: { A: 0, C: -1, E: 0, O: 0, X: -2, P: 0 }
      },
      {
        value: "D",
        text: "会后私下跟相关人员分享想法",
        traitScores: { A: 0, C: 0, E: 0, O: 0, X: -1, P: 0 }
      }
    ]
  },

  // 学习场景题
  {
    id: "Q68",
    level: 2,
    category: "学习方式",
    scenarioText: "你需要学习一项全新的技能或知识。",
    questionText: "你更偏好哪种学习方式？",
    primaryTraits: ["O", "C", "X"],
    options: [
      {
        value: "A",
        text: "找几个人一起学，互相讨论和督促",
        traitScores: { A: 3, C: -2, E: 0, O: -1, X: 2, P: 0 }
      },
      {
        value: "B",
        text: "找套教程按顺序学",
        traitScores: { A: -1, C: 4, E: 0, O: -2, X: -1, P: -1 }
      },
      {
        value: "C",
        text: "边做边学，遇到问题再查资料",
        traitScores: { A: -1, C: -2, E: 0, O: 1, X: 0, P: 2 }
      },
      {
        value: "D",
        text: "先试几种方法，再挑一种深入",
        traitScores: { A: -1, C: 0, E: 0, O: 2, X: -1, P: -1 }
      }
    ]
  },

  // ==================== 新增P维度题目 (Q70-Q74) ====================
  {
    id: "Q70",
    level: 2,
    category: "冒险尝鲜",
    scenarioText: "朋友说发现了个新玩法，挺刺激，但也有点风险。",
    questionText: "你的第一反应是？",
    primaryTraits: ["P", "O", "X"],
    discriminationIndex: 0.45,
    options: [
      {
        value: "A",
        text: "走，试试",
        traitScores: { A: 0, C: -1, E: -2, O: 2, X: 1, P: 3 }
      },
      {
        value: "B",
        text: "有意思，先查查安不安全",
        traitScores: { A: 0, C: 2, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "你们去吧，我在旁边给你们拍照加油！",
        traitScores: { A: 0, C: -1, E: 1, O: -1, X: 0, P: -1 }
      },
      {
        value: "D",
        text: "这种我不太行，有没有其他选择？",
        traitScores: { A: 0, C: 0, E: 1, O: -1, X: -1, P: -2 }
      }
    ]
  },
  {
    id: "Q71",
    level: 2,
    category: "玩乐态度",
    scenarioText: "周末约了朋友玩桌游，其中有个规则有点复杂的策略游戏。",
    questionText: "你更期待的是？",
    primaryTraits: ["P", "C", "X"],
    discriminationIndex: 0.42,
    options: [
      {
        value: "A",
        text: "研究策略，赢下来",
        traitScores: { A: -2, C: 3, E: -1, O: 0, X: 0, P: -2 }
      },
      {
        value: "B",
        text: "边玩边搞笑，制造欢乐氛围",
        traitScores: { A: 0, C: -1, E: -2, O: 0, X: 2, P: 4 }
      },
      {
        value: "C",
        text: "观察每个人的玩法风格，很有趣",
        traitScores: { A: 3, C: -1, E: 0, O: 1, X: -1, P: -1 }
      },
      {
        value: "D",
        text: "希望规则简单点，复杂的有点累",
        traitScores: { A: -1, C: -1, E: 3, O: -1, X: -1, P: -1 }
      }
    ]
  },
  {
    id: "Q72",
    level: 2,
    category: "即兴能力",
    scenarioText: "聚会上有人提议玩即兴表演游戏，随机抽题目现场表演。",
    questionText: "你会？",
    primaryTraits: ["P", "X", "E"],
    discriminationIndex: 0.48,
    options: [
      {
        value: "A",
        text: "第一个举手参加！即兴发挥最好玩了",
        traitScores: { A: 0, C: -1, E: -2, O: 0, X: 3, P: 2 }
      },
      {
        value: "B",
        text: "先看别人怎么玩",
        traitScores: { A: 0, C: 1, E: 1, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "负责出题或当裁判，贡献氛围但不上场",
        traitScores: { A: 0, C: 1, E: 0, O: 0, X: 0, P: 0 }
      },
      {
        value: "D",
        text: "这种太社死了，我选择观众席",
        traitScores: { A: 0, C: -1, E: 1, O: 0, X: -3, P: -2 }
      }
    ]
  },
  {
    id: "Q73",
    level: 2,
    category: "幽默风格",
    scenarioText: "你说了句话把朋友们逗笑了。",
    questionText: "你的感觉是？",
    primaryTraits: ["P", "X", "A"],
    discriminationIndex: 0.44,
    options: [
      {
        value: "A",
        text: "开心，接着讲",
        traitScores: { A: 0, C: -1, E: -2, O: 0, X: 3, P: 4 }
      },
      {
        value: "B",
        text: "有点得意，但不说",
        traitScores: { A: 0, C: 1, E: 0, O: 0, X: 1, P: 0 }
      },
      {
        value: "C",
        text: "有点意外，无心插柳",
        traitScores: { A: 0, C: -1, E: 1, O: 0, X: -1, P: -1 }
      },
      {
        value: "D",
        text: "笑完就过了，不太在意",
        traitScores: { A: 0, C: 1, E: 1, O: 0, X: -3, P: -3 }
      }
    ]
  },
  {
    id: "Q74",
    level: 2,
    category: "惊喜偏好",
    scenarioText: "朋友说给你准备了一个神秘惊喜，但要等几天才能揭晓。",
    questionText: "你的状态是？",
    primaryTraits: ["P", "E", "O"],
    discriminationIndex: 0.40,
    options: [
      {
        value: "A",
        text: "一直在猜是什么",
        traitScores: { A: 0, C: -1, E: -1, O: 3, X: 0, P: 3 }
      },
      {
        value: "B",
        text: "高兴又有点慌，怕吓一跳",
        traitScores: { A: 0, C: 0, E: -2, O: 0, X: 0, P: 0 }
      },
      {
        value: "C",
        text: "平常心，到时候知道就知道了",
        traitScores: { A: 0, C: -1, E: 3, O: -1, X: 0, P: -1 }
      },
      {
        value: "D",
        text: "更希望直接告诉我，不太喜欢等",
        traitScores: { A: 0, C: 2, E: 0, O: -2, X: 0, P: -2 }
      }
    ]
  },

  // E/P precision items, E anchor, E/A bridge items, and consistency-pair
  // seconds were extracted verbatim to questionsV4ExtendedPart2.ts to keep
  // this module under the harness file-size limit. Ordering is unchanged.
  ...questionsV4ExtendedPart2
];
