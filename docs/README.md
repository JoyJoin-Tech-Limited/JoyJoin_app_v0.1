# JoyJoin Documentation Index

This directory contains the active architecture, product-domain, operations, and implementation docs for JoyJoin.

## Read first

Use these as the main entry points before branching into topic-specific documents:

1. [`../DEVELOPER_QUICK_REFERENCE.md`](../DEVELOPER_QUICK_REFERENCE.md) — canonical engineering guardrails
2. [`../PRODUCT_REQUIREMENTS.md`](../PRODUCT_REQUIREMENTS.md) — product canon and terminology
3. [`architecture/current-state.md`](./architecture/current-state.md) — active architecture map and domain ownership

### Launch focus — WeChat Mini Program (Taro)

The **Taro mini-program** (`apps/mini-program`) is the **launch-primary** client for the current track. Start here for structure, commands, tab bar, and package strategy:

- [`../apps/mini-program/README.md`](../apps/mini-program/README.md) — workspace entry points, `onboardingRoutes.ts` registration, native custom tab bar, build commands
- [`mini-program/mini-program-product-reference.md`](./mini-program/mini-program-product-reference.md) — compact product-to-code bridge for page inventory, active journeys, admin impact, and docs-sync triggers
- [`reference/PLATFORM_COORDINATION.md`](./reference/PLATFORM_COORDINATION.md) — web vs mini-program auth, API, and payment coordination
- [`reference/perf.md`](./reference/perf.md) — web Vitals + **mini-program** subpackage / preload strategy
- [`reference/emotional-value-rubric.md`](./reference/emotional-value-rubric.md) — 6-dimension 情绪价值 scoring (0–24) — measures emotional value as predictor of premium willingness-to-pay
- [`reference/wechat-mini-program-reference.md`](./reference/wechat-mini-program-reference.md) — supplemental WeChat primitives (rpx, APIs); **not** the Taro source of truth
- [`mini-program/mini-program-data-fetching.md`](./mini-program/mini-program-data-fetching.md) — mini-program React Query key conventions for pool/matching data
- [`.github/skills/mini-program-frontend-excellence/SKILL.md`](../.github/skills/mini-program-frontend-excellence/SKILL.md) — quality bar (pixel precision, DevTools gate)
- [`ai/ai-workflow-documentation-refresh.md`](./ai/ai-workflow-documentation-refresh.md) — if you are touching docs + skills + agents together

## By audience

### Leaders and product owners (non-technical)

- [`reference/repo-memory-decisions-for-leaders.md`](./reference/repo-memory-decisions-for-leaders.md) — plain-English choices for durable repo memory (draft vs official, review, automation)

### New contributors

- [`../CONTRIBUTING.md`](../CONTRIBUTING.md)
- [`architecture/current-state.md`](./architecture/current-state.md)
- [`systems/onboarding-flow.md`](./systems/onboarding-flow.md)

### Backend and platform engineers

- [`architecture/current-state.md`](./architecture/current-state.md)
- [`systems/observability.md`](./systems/observability.md)
- [`reference/PLATFORM_COORDINATION.md`](./reference/PLATFORM_COORDINATION.md)
- [`product/launch-risks.md`](./product/launch-risks.md)

### Frontend engineers and designers

- [`../apps/mini-program/README.md`](../apps/mini-program/README.md) — Taro mini-program (launch-primary): layout, tab bar, subpackages
- [`design/mobile-design-system.md`](./design/mobile-design-system.md)
- [`MOBILE_UI_IMPLEMENTATION_SUMMARY.md`](./architecture/implementation-summaries/MOBILE_UI_IMPLEMENTATION_SUMMARY.md)
- [`design/button-design.md`](./design/button-design.md)
- [`design/empty-state-visual-strategy-20261109.md`](./design/empty-state-visual-strategy-20261109.md) — no-data editorial empty-state decision tree, component governance, and render/native gates
- [`design/mini-program-visual-consistency-audit-20261110.md`](./design/mini-program-visual-consistency-audit-20261110.md) — 47-route consistency/render audit, shared contracts, fixes and remaining native gates
- [`design/2026-12-03-copy-compression-decision.md`](./design/2026-12-03-copy-compression-decision.md) — 文案压缩决策与下一波执行计划：3–4 内容层、四屏 16→12、报名 flow 7 状态审计
- [`design/lovart-brief-gathering-room.md`](./design/lovart-brief-gathering-room.md)
- [`design/lovart-skill-icon-brief-20261201.md`](./design/lovart-skill-icon-brief-20261201.md) — 12 attribute + 24 skill icon prompts, output specs, and integration notes
- [`reference/ui-matching-reveal-improvements.md`](./reference/ui-matching-reveal-improvements.md)

### Ops and maintainers

- [`product/LAUNCH_CONFIG.md`](./product/LAUNCH_CONFIG.md)
- [`systems/observability.md`](./systems/observability.md)
- [`runbooks/observability.md`](./runbooks/observability.md)
- [`runbooks/alerting.md`](./runbooks/alerting.md)
- [`runbooks/mini-program-events-tab-smoke.md`](./runbooks/mini-program-events-tab-smoke.md)

## By topic

### Architecture and source-of-truth docs

- [`architecture/current-state.md`](./architecture/current-state.md)
- [`architecture/skill-routing.md`](./architecture/skill-routing.md)
- [`architecture/xiaoyue-agent-architecture.md`](./architecture/xiaoyue-agent-architecture.md) — 悦仔 Agent 端到端架构（三层：群体画像 → 有界决策内核 → 三个安静引导面），含权威边界、flag、已证明/未证明
- [`architecture/icebreaker-lane-selection.md`](./architecture/icebreaker-lane-selection.md) — 改破冰代码该走哪条交付道（HRC / DM / Direct）
- [`agent-context/`](./agent-context/) — domain briefs for agent onboarding (canonical source for `AGENTS.md` §6)
- [`design/icebreaker-agent-m1-tech-spec-20261026.md`](./design/icebreaker-agent-m1-tech-spec-20261026.md) — M1 运行时契约规范源（信号、决策、动作、episode facts）
- [`design/icebreaker-guidance-quiet-concierge-20261027.md`](./design/icebreaker-guidance-quiet-concierge-20261027.md) — Quiet Concierge 三类说明书 UI/UX 规格与实现状态
- [`design/icebreaker-w1-w3-implementation-plan-20261027.md`](./design/icebreaker-w1-w3-implementation-plan-20261027.md) — W1–W3 画像驱动破冰实施计划
- [`design/icebreaker-acknowledgment-beat-experiment-20261109.md`](./design/icebreaker-acknowledgment-beat-experiment-20261109.md) — 开场接话提示实验：冻结口径、事件合同、rollout 与暂停规则
- [`design/icebreaker-content-quality-evaluation-20261026.md`](./design/icebreaker-content-quality-evaluation-20261026.md) — DQS 离线内容质量评级与 PASS/FAIL/INCONCLUSIVE 门槛
- [`runbooks/icebreaker-agent-m1-release-checklist.md`](./runbooks/icebreaker-agent-m1-release-checklist.md) — M1/Quiet Concierge 发布前置与回滚清单

### Onboarding and auth

- [`systems/onboarding-flow.md`](./systems/onboarding-flow.md) — active onboarding flow
- [`migrations/MIGRATION_2026-02-04_SIGNUP_FLOW.md`](./migrations/MIGRATION_2026-02-04_SIGNUP_FLOW.md) — historical migration record
- [`migrations/ONBOARDING_ROUTING_FIX_2026-02-10.md`](./migrations/ONBOARDING_ROUTING_FIX_2026-02-10.md) — historical routing-fix record
- [`design/profession-persona-system-20261201.md`](./design/profession-persona-system-20261201.md) — 职业画像 system plan (P0/P1 approved-for-work, P2 needs content review); companion [`visual-spec`](./design/profession-persona-visual-spec-20261201.md) (four knowledge states, verbatim role row, ask bubble) and [`hardening checklist`](./design/profession-persona-hardening-checklist-20261201.md)

### Personality, matching, and event experience

- [`systems/PERSONALITY_TEST_SYSTEM.md`](./systems/PERSONALITY_TEST_SYSTEM.md) — V4 engine + web vs mini-program client surfaces
- [`systems/MATCHING_ALGORITHM_REFERENCE.md`](./systems/MATCHING_ALGORITHM_REFERENCE.md)
- [`icebreaker/icebreaker-system.md`](./icebreaker/icebreaker-system.md)
- [`product/gathering-room-prd.md`](./product/gathering-room-prd.md) — 集结房间 (gathering room) PRD: pre-event online anteroom for matched groups
- [`architecture/implementation-summaries/matching-reveal-implementation-summary.md`](./architecture/implementation-summaries/matching-reveal-implementation-summary.md)
- [`design/duo-registration-spec-20260807.md`](./design/duo-registration-spec-20260807.md) — 双人成行 duo invites, one-partner binding guard, and 整组顺延 fallback
- [`design/2026-12-01-personality-reading-voice.md`](./design/2026-12-01-personality-reading-voice.md) — **canonical** 气场精读 voice spec: eight beats, one photographable object per beat, banned scaffolds, craft prompt v9
- [`design/2026-12-01-personality-reading-truth-pass.md`](./design/2026-12-01-personality-reading-truth-pass.md) — evidence-first constitution R1–R10 and implementation record (structure superseded by the voice spec above)

### Venue and location services

- [`systems/VENUE_ASSIGNMENT_SERVICE.md`](./systems/VENUE_ASSIGNMENT_SERVICE.md) — venue auto-assignment algorithm, scoring, DB schema, and operational runbooks
- [`agent-context/venue-deal.md`](./agent-context/venue-deal.md) — 门店专属优惠: two flags, 0106 data model, six-state deal card, credential page, rollout gates
- [`design/venue-deal/implementation-plan.md`](./design/venue-deal/implementation-plan.md) — S0–S6 slice record, guarantee-binding rules, QA verdicts, and environment status

### AI systems

- [`ai/AI_FEATURE_INVENTORY.md`](./ai/AI_FEATURE_INVENTORY.md) — mini-program-visible AI features and fallbacks (keep in sync with `apps/mini-program` + server)
- [`mini-program/mini-program-ai-roadmap-handoff.md`](./mini-program/mini-program-ai-roadmap-handoff.md) — kickoff lane + deeper AI tranches for MP (see `ai/AI_INTEGRATION_PLAN.md`)
- [`mini-program/mini-program-ai-further-execution-plan.md`](./mini-program/mini-program-ai-further-execution-plan.md) — next implementation packages (instrumentation, shadow, gates) and verification
- [`ai/ai-feature-flags.md`](./ai/ai-feature-flags.md) — environment variables and kill-switches for AI paths
- [`ai/ai-prompt-registry.md`](./ai/ai-prompt-registry.md) — prompt version IDs by service
- [`runbooks/mini-program-ai-smoke.md`](./runbooks/mini-program-ai-smoke.md) — manual smoke checklist for MP AI
- [`runbooks/matching-stress-simulation.md`](./runbooks/matching-stress-simulation.md) — local greedy matcher + optional AI chat-flow CPU benchmark (`npm run benchmark:matching-stress` in `apps/server`)
- [`ai/ai-agent-harness-separation-strategy.md`](./ai/ai-agent-harness-separation-strategy.md) — current-state AI architecture and invariants
- [`ai/AI_MODEL_ROUTING_STRATEGY.md`](./ai/AI_MODEL_ROUTING_STRATEGY.md) — current-state provider allocation, function-level routing tables, and AI trace expectations
- [`ai/AI_INTEGRATION_PLAN.md`](./ai/AI_INTEGRATION_PLAN.md) — phased roadmap and execution gates
- [`ai/AI_EXECUTION_ROADMAP.md`](./ai/AI_EXECUTION_ROADMAP.md) — 30-60-90 roadmap for repo AI workflow governance, validation, and tooling maturity
- [`ai/ai-workflow-documentation-refresh.md`](./ai/ai-workflow-documentation-refresh.md) — scope tiers, routing lanes (kickoff vs docs-sync vs governance), and Workflow Governance Reviewer vs bulk doc sync
- [`proposals/profile-c-memory-layer-rfc.md`](./proposals/profile-c-memory-layer-rfc.md) — proposal for adding a durable memory plane to JoyJoin's AI workflow system without reusing `.git` operational state

### Platform coordination and launch readiness

- [`reference/PLATFORM_COORDINATION.md`](./reference/PLATFORM_COORDINATION.md)
- [`reference/perf.md`](./reference/perf.md) — performance budgets; mini-program package loading
- [`reference/wechat-mini-program-reference.md`](./reference/wechat-mini-program-reference.md) — WeChat API / rpx supplement (Taro app is canonical)
- [`product/launch-risks.md`](./product/launch-risks.md)
- [`product/LAUNCH_CONFIG.md`](./product/LAUNCH_CONFIG.md)

### Research and insight logs

- [`research/2026-11-10-t46-article-review.md`](./research/2026-11-10-t46-article-review.md) — T46 文章复盘：来源分级、PM/商业化 Agent 的 delta memo、统计功效与 30 天 hostless/互选实验建议

### Practice records and retrospectives

- [`deliberations/2026-11-10-weekly-practice-retro.md`](./deliberations/2026-11-10-weekly-practice-retro.md) — 2026-11-04 → 11-10 周复盘：23 个提交的文档覆盖核对、做对的 9 条实践、13 个错误的复发锁（阈值方向、文案主语、采样截断、边态渲染、对比度、8rpx 网格等）

### Operations and runbooks

- [`runbooks/production-migration-0104-0105.md`](./runbooks/production-migration-0104-0105.md) — 生产 0104/0105/0106 迁移执行方案（备份 → 加锁 → 迁移 → 验证 → 再部署）
- [`runbooks/venue-onboarding-ac-hookah.md`](./runbooks/venue-onboarding-ac-hookah.md) — AC Hookah 蛇口/后海门店接入与保底权益配置

- [`systems/observability.md`](./systems/observability.md)
- [`admin/admin-rbac-matrix.md`](./admin/admin-rbac-matrix.md) — admin page → API → permission matrix
- [`design/admin-console-redesign-20261022.md`](./design/admin-console-redesign-20261022.md) — admin console IA, KPI/action-queue contracts, and truth-defect rulings
- [`runbooks/admin-incident-handling.md`](./runbooks/admin-incident-handling.md)
- [`runbooks/alerting.md`](./runbooks/alerting.md)
- [`runbooks/observability.md`](./runbooks/observability.md)
- [`runbooks/mini-program-asset-delivery.md`](./runbooks/mini-program-asset-delivery.md) — bundled/CDN asset delivery protocol and 2026-08-17 incident retrospective
- [`runbooks/connection-selection-v2-g0.md`](./runbooks/connection-selection-v2-g0.md) — 24h mutual-selection G0 migration, staging smoke, flag rollback, and gate checklist
- [`runbooks/icebreaker-g1-pilot.md`](./runbooks/icebreaker-g1-pilot.md) — 3-table paper / first-arrival light-host rehearsal and manual mutual-loop protocol
- [`runbooks/icebreaker-g1-pilot-kit.md`](./runbooks/icebreaker-g1-pilot-kit.md) — printable G1 ops kit: scripts, light-host card, 40-min run sheet, observer capture sheet, manual 24h loop, safety and readout templates

## Contributor resources outside this directory

- [`../.github/AI_WORKFLOW_POLICY.md`](../.github/AI_WORKFLOW_POLICY.md)
- [`../.github/ORCHESTRATION_GOVERNANCE.md`](../.github/ORCHESTRATION_GOVERNANCE.md)
- [`../.github/ORCHESTRATION.md`](../.github/ORCHESTRATION.md)
- [`../.github/skills/README.md`](../.github/skills/README.md)
- [`../.github/agents/README.md`](../.github/agents/README.md)
- [`../apps/server/src/README.md`](../apps/server/src/README.md)
- [`../packages/shared/src/README.md`](../packages/shared/src/README.md)
- In-product legal copy (用户协议 / 隐私政策，中文单一事实来源): [`../packages/shared/src/legal/joyjoinTermsZh.ts`](../packages/shared/src/legal/joyjoinTermsZh.ts) — keep web and mini-program in sync via this module.
