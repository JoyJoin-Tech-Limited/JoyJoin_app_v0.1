# Lovart Brief — 人脉蛛静态形象 v3（提亮保留 / Anime-Cute Pass）

**Date:** 2026-12-02
**Trigger:** 测试反馈 原9（人脉蜘蛛形象有点丑）、原12（我的形象出来了旧版本）、原15（我的形象丑、比较多余）
**Runtime manifest:** `apps/mini-program/src/assets/profile-pixel/v2/avatar-assets-v2.json`
**Target slot:** `archetypes.spider.fullStarter`（单个扁平静态形象，非分层）
**Target platform:** WeChat Mini-Program，CDN WebP（content-hashed）
**Source output path:** `assets-source/profile-pixel-v2/spider/look-source.png`
**Build pipeline:** `npm run build:profile-pixel-v2 -w mini-program`（extract → build → check）
**Downstream skill:** `mini-program-frontend-excellence`（渲染）、`joyjoin-brand-guidelines`（调性）

---

## Why

48px 对照表审校（12 原型裸底模 + fullStarter，`avatar-audit/sheet2-fullstarter.png`）：

- **11/12 通过**：柯基、公鸡、仓鼠、狐狸、海豚、考拉、猫头鹰、大象、龟龟、猫猫在排桌实际尺寸（48px 高）下脸和轮廓都清楚。
- **唯一不过：人脉蛛**。在 48px 下是一团深色，读不出脸，轮廓从「人」退化成「黑团」。
- 它没遵守这个家族的公式：其余 11 个都是「浅色身体 + 背心 + 短裤 + 一张看得清的脸」，人脉蛛是**全身纯黑连体衣（#111014）+ 8 条同色腿**，脸和躯干同明度，小尺寸下五官全部糊掉。
- 它也是 12 个里唯一「直立双足」剪影语言被打破的一个：8 条腿从躯干两侧平铺出去，远看是墨滴不是人。

> 注：测试者截图里的蜘蛛来自 3D 舞台（`lib/profile/avatar3d/spiderModel.ts`），该舞台本次随换装功能一起下线。**但 2D 静态形象在 48px 下同样不成立**，所以这张图仍要补。

## What we need

**一张**人脉蛛的完整静态形象，扁平单图，正面 idle 站姿，透明背景。

不是分层拆件（top / bottom / shoes / accessory），不需要纸娃娃切图。换装功能下线后，所有表面（排桌、桌友卡、集结房间、分享海报）只渲染这一张。

## Style lock（必须照抄邻居，不要重新发明）

以 `corgi` / `fox` / `koala` 三张为参照系：

- **Q 版动漫插画**，约 3 头身，头略大、腿略短——和现有 12 个身体同一套比例
- **细而干净的深色描边**（不是无描边，也不是粗黑边），线宽与邻居一致
- **每个色块 2–3 阶柔和明暗**，不要跨整形的全局渐变，不要写实材质
- **光源固定左上**，高光在左、投影在右
- **眼睛大、有神**，每只眼一枚清晰镜面高光，眼白干净
- **地面无投影**，背景全透明，不画场景
- 无文字、无 logo、无品牌标
- 整体气质：暖、软、可信、有一点点顽皮——**不是酷、不是暗黑、不是赛博**

## 相对现版的六处改动（这是方案 A，不是重画）

保留身份：**8 条腿 / 蛛网纹样 / 深紫外套 / 短靴 / 站姿**。只做提亮与分层，不改剪影语言。

| # | 部位 | 现值 | 目标 | 目的 |
|---|------|------|------|------|
| 1 | 连体衣主体 | 纯黑 `#111014` | **深炭紫 `#3A2E52`** | 把「黑团」抬成「有颜色的身体」 |
| 2 | 蛛网亮线 | 低对比灰白 | `#C9B6FF`，45% 不透明度 | 保留身份记忆点，但在 48px 下不糊成一团 |
| 3 | 脸/口鼻/耳内 | 与躯干同明度 | **比躯干亮一档** `#6B5B8C`，口鼻 `#8A79A8` | 48px 下眼睛能被指出来 |
| 4 | 外套 | `#2A1B3D` | `#4B3670`，领口/袖口加 `#8B5CF6` 细边 | 外套与裤子分开，不再一整块 |
| 5 | 裤子 | `#1A1520` | `#2E2440` | 同上 |
| 6 | 最外侧两对腿 | 与躯干同色同粗 | **85% 不透明度 + 收细 20% + 收到躯干后方** | 轮廓从「墨滴」变回「人 + 腿」 |

腿数仍是 8 条，不要减少——它是这个原型的身份。

## 调色板（精确 hex，不得替换）

| 角色 | Hex |
|------|-----|
| 连体衣主体 | `#3A2E52` |
| 连体衣暗部 | `#2A2140` |
| 蛛网亮线 | `#C9B6FF` @45% |
| 脸部主色 | `#6B5B8C` |
| 口鼻 / 耳内 | `#8A79A8` |
| 外套主色 | `#4B3670` |
| 外套描边/滚边 | `#8B5CF6` |
| 裤子 | `#2E2440` |
| 靴子 | `#241C33` |
| 眼睛 | `#1B1526` + 纯白高光 |
| 描边 | `#1A1426` |

品牌规则：Vibrant Purple `#8B5CF6` 只做点缀（滚边、蛛网线），不做大面积主色；不要纯黑背景、不要霓虹。

## Hard technical spec（管线契约，不得偏离）

- **画布：** 512 × 768 px（交付 1024 × 1536 @2x PNG，透明）
- **站姿：** 正面、双脚并立、双臂自然下垂、头部正对镜头，与现有 `spider` body 像素级接近的站位（管线会对齐现有身体）
- **脚底基线：** y ≈ 614 / 768（与现版一致，不要变高变矮）
- **占位：** 横向居中，左右各留 ≥ 40px 安全边（腿不要贴边）
- **背景：** 全透明，alpha 干净，无半透明雾边
- **图层：** 单层扁平整形，不要分层导出
- **禁止：** 地面阴影、外发光、景深、纹理噪点、写实皮肤

## Acceptance（验收口径，逐条打勾）

- [ ] **48px 测试**：缩到 48px 高，肉眼能指出两只眼睛，且能看出是「有腿的人」而不是黑团
- [ ] **灰阶测试**：脸与躯干的明度差 ≥ 其余 11 个原型的中位数（把 12 张并排转灰阶比）
- [ ] **邻居测试**：与柯基/狐狸/考拉并排，描边粗细、头身比、明暗阶数看起来像同一个画师画的
- [ ] **剪影测试**：填成纯黑剪影，仍能读出「圆头 + 双足 + 背后展开的腿」
- [ ] 腿数 = 8，蛛网纹样仍在，外套/靴子仍在
- [ ] 透明边干净，无白边/黑边

## Negative prompt（直接写进 Lovart）

```
no pure black body, no all-black outfit, no glowing neon, no cyberpunk, no realistic
texture, no 3D render, no gradient across whole shape, no ground shadow, no text,
no logo, no background, no extra limbs beyond eight, no horror, no sharp aggressive
silhouette, no chibi-less proportions (must stay ~3 heads tall)
```

## Copy-paste ChatCanvas prompt

> Create a single flat full-body character illustration of **JoyJoin's 人脉蛛 (Spider)** archetype in its default look, front-facing idle stance, transparent background, on a 512×768 canvas (deliver 1024×1536 @2x PNG).
>
> **Style:** cute chibi anime illustration, about 3 heads tall, matching a family of 12 existing mascot avatars — thin clean dark outline (`#1A1426`), 2–3 tone soft cel shading per shape, light source from upper-left, large glossy eyes with one crisp specular highlight each, no ground shadow, no text, no logo. Warm, soft, slightly playful — never dark, never cyberpunk.
>
> **Character:** a friendly spider-person with **exactly eight legs**, a subtle spiderweb line motif on the bodysuit, a short deep-purple jacket, and short boots. The two outermost pairs of legs are slightly thinner (20%) and semi-transparent (85%), tucked behind the torso so the silhouette reads as "a person with legs", not a black blob.
>
> **Colors (exact):** bodysuit `#3A2E52` with shading `#2A2140`; web lines `#C9B6FF` at 45% opacity; face `#6B5B8C`; muzzle and inner ears `#8A79A8` — **the face must be one value step lighter than the bodysuit** so the features stay readable at 48px; jacket `#4B3670` with `#8B5CF6` piping; pants `#2E2440`; boots `#241C33`; eyes `#1B1526` with pure white highlights.
>
> **Composition:** centered, feet baseline at y≈614 of 768, at least 40px clear space left and right, all eight legs inside the canvas.
>
> **Must read at 48px tall:** both eyes visible, silhouette clearly humanoid. Fill the silhouette black and it must still read as "round head + two feet + legs fanning behind".

## Delivery

- 文件名：`lovart-avatar-spider-20261202-v1.png`（源图，1024×1536，透明）
- 落地：`assets-source/profile-pixel-v2/spider/look-source.png` → 跑 build 生成 `full-starter-v3.<hash>.webp`
- 交付时附：原图 + 48px 缩略 + 与柯基/狐狸/考拉的并排对照各一张

## Out of scope

- 另外 11 个原型本轮不动（已通过 48px 审校）
- 不做分层拆件（换装下线后无消费方；未来重开换装时再补）
- 不改身体比例 / 不做 2–2.5 头身重绘（属独立的 chibi 重制项目）
