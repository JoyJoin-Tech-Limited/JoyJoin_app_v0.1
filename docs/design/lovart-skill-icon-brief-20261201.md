# Lovart 技能图标 Brief — 2026-12-01

用于把分享海报里的 12 个矢量属性图形，升级成一套可复用的 Lovart 资产。建议**先做 12 个属性图标**，24 个技能图标作为第二期。

## 1. 产出规格

| 项 | 要求 |
|---|---|
| 画布 | 1024 × 1024，1:1 |
| 背景 | 透明 PNG；若模型不支持透明，用纯 `#FFF8EE` 奶油底，后期抠图 |
| 安全区 | 图标主体控制在中间 80%，四周留 10% 呼吸 |
| 最终用途 | 海报属性徽章 40px、技能徽章 72px；必须能在 72px 下识别 |
| 文件命名 | `lovart-attr-<slug>-20261201-v1.png` / `lovart-skill-<slug>-20261201-v1.png` |
| 交付 | PNG 原图 + 512px WebP 预览；不要直接把 1024 PNG 塞进小程序包 |

## 2. 统一风格 Prompt（每条都先粘贴这段）

```text
A single collectible attribute icon for a warm premium Chinese social card.
Flat vector illustration with subtle enamel-pin depth, one consistent 3px
rounded outline, cream #FFF8EE base, deep aubergine #201533 ink, muted violet
#8B5CF6 accent, brushed warm gold #D4A24C details, very light paper grain.
Centered composition, 80% safe area, transparent background, 1:1 square.
Icon-family consistency: same stroke weight, same corner radius, same light
source from top-left, same amount of detail across the set.
No text, no letters, no numbers, no emoji, no faces, no gradients mesh,
no neon, no cyberpunk, no 3D render, no drop shadow, no background scene.
```

Negative prompt：

```text
text, letters, numbers, watermark, emoji, face, human, photorealistic, 3D render,
neon, cyberpunk, chrome, glassmorphism, gradient mesh, rainbow, drop shadow,
busy background, multiple objects, different stroke weights, clip-art
```

## 3. 12 个属性图标

每条 = 统一风格 + 下面这段 subject。

| # | 属性 | 文件名 slug | Subject prompt |
|---|---|---|---|
| 01 | 连接 | `connection` | Three rounded nodes joined by two short links, arranged like a tiny network; the center link slightly thicker, one gold node. |
| 02 | 热情 | `passion` | A single stylized flame with one inner tongue, leaning slightly right; warm coral-to-amber fill, gold tip. |
| 03 | 探索 | `exploration` | A compact compass with a four-point needle and one small north tick; violet face, gold needle. |
| 04 | 共情 | `empathy` | Two mirrored soft arcs cradling a single small dot, like a shallow embrace; rounded, gentle, no hands. |
| 05 | 洞察 | `insight` | A minimal eye with a faceted iris and one tiny highlight; the iris is a cut gem, not a realistic eye. |
| 06 | 调和 | `harmony` | A circle split by one smooth S-curve into two interlocking comma shapes; calm wave rhythm, no dots. |
| 07 | 鼓舞 | `inspiration` | A four-point sparkle star with two short rising ticks at the lower left; gold star, violet ticks. |
| 08 | 暖意 | `warmth` | A half-sunrise with five short rays on the upper arc and one calm baseline; warm amber, no face. |
| 09 | 安定 | `stability` | A compact anchor with a rounded ring, a short stem, and two curved flukes; heavy, grounded, gold details. |
| 10 | 真知 | `truth` | An open book with a center spine and one small gem floating above the gutter; violet cover, gold gem. |
| 11 | 灵感 | `creativity` | A round lightbulb with a two-step filament and two base lines, plus one small ink splash at the lower right. |
| 12 | 陪伴 | `companionship` | Two overlapping crescent moons at different heights, one slightly smaller; quiet, soft, no faces. |

## 4. 24 个技能图标（第二期）

先复用属性图标也可以；如果要技能各有个性，用同一套统一风格 + 下面的 motif。建议**主动技用实心暖色底，被动技用描边冷色底**，形成两档。

| 原型 | 技能 | 类型 | slug | Motif |
|---|---|---|---|---|
| 开心柯基 | 摇尾热场波 | 主动 | `corgi-wag-wave` | 一条向上翘的尾巴 + 三道扇形热浪 |
| 开心柯基 | 永动引擎 | 被动 | `corgi-perpetual` | 首尾相接的循环箭头 + 一颗小电池 |
| 秘境狐狸 | 秘巷探照灯 | 主动 | `fox-alley-light` | 窄巷透视 + 一束斜向灯光 |
| 秘境狐狸 | 新奇雷达 | 被动 | `fox-novelty-radar` | 半圆雷达扫描 + 一根指针 |
| 故事考拉 | 故事编织术 | 主动 | `koala-story-weave` | 线轴 + 一条弯成故事路径的线 |
| 故事考拉 | 安心拥抱领域 | 被动 | `koala-safe-dome` | 半圆软罩 + 两个向内收的弧 |
| 本质猫头鹰 | 本质透视 | 主动 | `owl-essence` | 眼睛 + 放大镜叠合，镜片里一颗小宝石 |
| 本质猫头鹰 | 思辨力场 | 被动 | `owl-thought-field` | 三层同心轨道 + 一颗居中棋子 |
| 人脉蛛 | 人脉联结网 | 主动 | `spider-network` | 三个节点 + 两张小网线 |
| 人脉蛛 | 关系自生长 | 被动 | `spider-growing-web` | 一张网从中心长出一片小叶子 |
| 情绪海豚 | 情绪冲浪 | 主动 | `dolphin-surf` | 一道卷浪 + 一块短冲浪板 |
| 情绪海豚 | 平滑波纹 | 被动 | `dolphin-ripple` | 三层同心水波，最外层最淡 |
| 闪光仓鼠 | 闪光捕捉术 | 主动 | `hamster-spark-catch` | 一颗四角星 + 一个小捕捉网 |
| 闪光仓鼠 | 掌声回响 | 被动 | `hamster-applause` | 两道声波弧 + 一颗小星 |
| 小太阳公鸡 | 小太阳辐射 | 主动 | `rooster-sun` | 半圆太阳 + 六道短射线 |
| 小太阳公鸡 | 恒定发光体 | 被动 | `rooster-steady-glow` | 一盏小灯笼 + 稳定光晕 |
| 定心大象 | 象鼻定心锚 | 主动 | `elephant-anchor` | 锚 + 一条象鼻式弯钩 |
| 定心大象 | 厚重守护 | 被动 | `elephant-guard` | 盾牌 + 一块圆石 |
| 真知乌龟 | 真知慢放炮 | 主动 | `turtle-slow-cannon` | 短炮管 + 一颗慢速前进的圆弹 |
| 真知乌龟 | 深度观察 | 被动 | `turtle-deep-watch` | 眼睛 + 静止水面的一条水平线 |
| 脑洞章鱼 | 脑洞喷墨术 | 主动 | `octopus-ink` | 墨滴 + 一颗灯泡从墨里冒出 |
| 脑洞章鱼 | 多线程联想 | 被动 | `octopus-multithread` | 一个节点分出三条弯曲支线 |
| 静默猫 | 静默结界 | 主动 | `cat-silent-ward` | 月牙 + 一圈虚线结界 |
| 静默猫 | 存在即安慰 | 被动 | `cat-presence` | 两个交叠的软圆，像一块坐垫 |

## 5. 12 个属性一次出图的备选 prompt

如果 Lovart 支持多图标 sheet，可以用这段一次出 4×3，再裁切；单独出图的一致性通常更好。

```text
A 4x3 grid of 12 matching collectible icons on a transparent background,
equal 64px gutters, each icon centered in its cell. The 12 subjects in order:
network nodes, flame, compass, two arcs cradling a dot, faceted eye, S-curve
circle, four-point star, half-sunrise, anchor, open book with gem, lightbulb
with ink, two crescent moons. Same flat-vector enamel-pin style, 3px rounded
outline, cream base, deep aubergine ink, muted violet and brushed gold accents,
subtle paper grain. No text, no letters, no numbers, no emoji, no faces,
no shadows, no background scene.
```

## 6. 接入方式（产出后）

1. 原图放 `assets-source/lovart/skill-icons/`（只做源资产，不进小程序包）。
2. 256px 透明 WebP 放**使用它的子包**（属性图标 → `apps/mini-program/src/pages/onboarding/assets/icons/attribute/`，`config/index.ts` 的 `copy.patterns` 与 `project.config.json` 的 `packOptions.include` 都要登记），不需要 CDN manifest：它们只被个性结果页的专属卡片渲染，只有海报才需要网络可解析 URL。
3. 海报优先用 CDN `visual` URL；`drawImage` 失败时回退到现在的矢量 glyph（`drawAttributeGlyph`），不要把海报变成灰块。**2026-12-01 实际取舍：属性图标只上站内卡（44rpx ≈ 22px 的实心圆章），海报的 21–33px 徽章继续用矢量 glyph**——Lovart 的细节在这个尺寸会糊成剪影。
4. 先接 12 个属性；24 个技能图标只在 `activeSkill/passiveSkill` 有明确映射时接，避免“图标和技能对不上”。
5. 真机验收：72px 下能一眼认出；40px 属性徽章不糊；奶油底上对比度足够。

> 2026-12-01 已交付：12 个属性图标从 `assets-source/lovart/rpg card icons/RPG card icons.png`（4×3 网格，透明底）裁切，脚本 `apps/mini-program/scripts/crop-attribute-icon-grid.mjs`（裁 alpha bbox → 80% 安全区 → 1024 master + 512 WebP + 256 打包 WebP）。24 个技能图标仍未产出，本文档的第 1–3 节提示词继续有效。

## 7. 一致性检查

- 12 个图标放在一行，描边粗细是否一致？
- 缩小到 72px，是否还能区分“连接 / 共情 / 调和”？
- 金色是否只做点缀，没有变成第二个主色？
- 有没有出现文字、数字、emoji、真人脸？
- 主动/被动两档是否只靠底色和描边区分，而不是换画风？
