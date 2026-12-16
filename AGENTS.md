# JoyJoin — Agent Onboarding Guide

> Compact instructions for AI coding agents. Last updated: 2026-10-26

> **2026-07-21 Flash privacy clarification:** optional private reply text is cleared at the earlier of 30 days after delivery or 37 days after submission; this overrides the shorter wording in the Flash formal summary below so undelivered text cannot persist indefinitely.

---

## 0. Before You Code — Mandatory Context Checklist

> **Do these steps before editing a single file.** Most implementation errors come from skipping unknown constraints, not from coding mistakes.

### Step 1: Load the domain skill

Use the `skill` tool to load the skill that owns the boundary you're touching. These are the highest-regression areas — missing the wrong skill here is the #1 cause of rework:

| Area you're modifying | Skill to load (mandatory) |
|----------------------|--------------------------|
| Server routes, endpoints, middleware | `server-domain-architecture` |
| Matching scores, pair weighting, group formation | `matching-domain` |
| Venue assignment, venue CRUD, time slots, deals | `venue-location-services` |
| Payment creation, verification, refunds, webhooks | `payment-entitlement-authority` |
| Onboarding flow, `nextStep` logic, completion signals | `onboarding-state-architecture` |
| Social Icebreaker phases, sessions, state machine | `social-icebreaker-domain` |
| Any AI/LLM call in production code | `llm-runtime-safety-and-integration` |
| Admin routes, RBAC, audit logging | `admin-audit-and-rbac-governance` |
| Changes touching both mini-program and web | `platform-coordination-protocol` |
| Any user-facing UI (web or mini-program) | `joyjoin-brand-guidelines` |
| User-facing copy rewrite, de-AI tone, 说人话 | `copy-humanization` |
| Mini-program implementation quality / completeness audit | `completeness-audit` (pipeline: ui-layout-audit → frontend-design-audit → completeness-audit) |
| Post-implementation mini-program performance (流畅度, 速度, 设备适配) | `performance-audit` |
| Database schema changes, migrations | `database-migration-safety` |
| Personality engine, archetypes, assessment, matcher | `personality-system` |
| New feature flag, kill switch, rollout config | `feature-flags-launch-config` |
| Requirement/flow justification (should this exist; delete → simplify → accelerate → automate order) | `first-principles-velocity` |

> **Windows developers:** The `.agents/skills/` directory mirrors `.github/skills/` as real files (not symlinks). Git on Windows may check out the mirror entries as plain text files, which prevents OpenCode from discovering skills. If a skill reports "not found", run `npm run setup:agent-skills` to recreate the mirror as copies of the canonical definitions under `.github/skills/`.

> Other skills are available. If your task doesn't match this table, describe the task and ask which skill applies.

### Step 2: Read the canonical doc

Each skill's body or `Related docs` section links to the authoritative documentation for that domain. Follow those links. If a skill has no doc references, it is self-contained.

### Step 3: Pre-implementation checklist

- ☐ Relevant skill loaded and read
- ☐ Skill's constraints understood (invariants, placement rules, naming conventions)
- ☐ No legacy identifiers in your planned approach (re-check §1 below)
- ☐ Cross-platform impact assessed (mini-program + web via `platform-coordination-protocol`)

### Step 4: After implementation

- ☐ For the full pre-ship chain (code review → review swarm → UI/completeness/performance audits → fix → polish → gate), run `pre-ship-pipeline` — a thin orchestrator that sequences the individual checks below and collapses their five grill-me interviews into one consolidated end checkpoint
- ☐ Run `harness-completion-gate` skill to verify 5-pillar compliance
- ☐ For user-facing frontend changes: run `user-satisfaction-audit` — first-person persona walk + six-angle satisfaction scoring (clarity, comprehension, cleanliness, emotional resonance, return hooks, share-worthiness) with a share/return/recommend/pay verdict
- ☐ For mini-program UI changes: run `completeness-audit` (pipeline: ui-layout-audit → frontend-design-audit → completeness-audit) for a full 完成度 audit with ROI-ranked gap recommendations
- ☐ For mini-program changes: run `performance-audit` for 流畅度, 速度, and 设备适配 gate check (PASS/WARN/BLOCK)
- ☐ For mini-program changes that add/move a styled component inside a subpackage: run `npm run build:weapp -w mini-program && npm run verify:subpackage-styles -w mini-program` and confirm no non-empty `sub-common.wxss` is produced
- ☐ Run `docs-sync` skill if docs need updating for the changes

---

## 1. Active vs. Legacy (Do Not Reintroduce)

Always base implementation on the **current active codebase**, not legacy flows or old git history.

**Legacy — never use:**
- 14-archetype V1/V2 system → replaced by **12-archetype V4** (8–16 questions, ACOEXP 6-trait, MatcherV2)
- `/chats` surface, DM UI → replaced by `/connections`
- `圈子` nav label → `连接`
- `会员/VIP会员` copy → `权益`
- **`月度会员`/`季度会员`/`活动礼包`/`单次票`/`单次体验` display names → `悦聚月卡`/`悦聚季卡`/`三连局包`/`六连局包`/`单场局票`** ("悦聚卡" family; see `docs/copy/brand-copy-strategy.md` §3.1; pricing is DB-driven via `pricing_settings`, seed: `apps/server/migrations/seed_pricing_plans_20260805.sql`)
- `/guide` as core onboarding → removed; active steps: `/onboarding/setup` → `/onboarding/extended` → `/onboarding/review` → `/discover`
- **Xiaoyue chat-based onboarding is deprecated** — mascot character only (visuals, loading, empty states). Chat registration inline handlers removed from routes.ts in 2026-05-01 refactoring; `routes/domains/xiaoyue.ts` remains and IS wired: `/api/xiaoyue/prefetch` (`triggerXiaoyueAnalysisPrefetch.ts`) and `/api/xiaoyue/analysis` (`useResultsXiaoyueAnalysis.ts`) are used by the personality-test/results flow.
- IcebreakerToolkit → use Social Icebreaker (`/api/social-icebreaker/*`) instead
- ~~`standard`/`premium`/`bar` tier machine IDs → `breeze`/`glow`/`blaze`~~ — **WIRED 2026-05-05**: Server `/start` + `/set-tier`, mini-program tier selector, run plans active
- **`标准局`/`Premium局`/`酒吧局` display names → `破冰局`/`畅聊局`/`狂欢局`** (see `docs/deliberations/2026-04-29-tier-naming-mascot-rebrand-consensus.md`)
- **Lie Detective V1 (user-authored 2 truths + 1 lie in mini-program; AI-compatible API fallback) → V2 mode available** (`LIE_DETECTIVE_MODE=v2`): user writes 2 tags, AI expands + inserts 1 fake statement. V1 remains default. Single-test bots generate their sets through the approved LLM service with curated fallback and use seeded random votes. Design spec: `docs/icebreaker/icebreaker-system.md`
- Root `shared/` directory imports → use `packages/shared/src/` via `@joyjoin/shared` or `@shared/*`
- `personalityMatchingV2.ts` → renamed to `personalityMatching.ts` (2026-05-07)
- `archetypeRegistry.ts.bak` → deleted (stale backup, 2026-05-07)
- `hasSeenGuide` column removed from `users` table (2026-05-07)
- `guide` step removed from `OnboardingNextStep` type and onboarding routing (2026-05-07)
- `LEGACY_TIER_MAP` retained in `socialIcebreakerTierManifest.ts` for backward-compat tier mapping in social icebreaker `/start` route (`apps/server/src/routes/socialIcebreaker.ts`); `resolveLegacyTier()` removed (2026-05-07)
- `/api/registration/chat/start`, `/api/registration/chat/message`, `/api/registration/chat/message/stream` handlers removed from `routes.ts` (2026-05-07)
- `/api/guide/mark-seen`, `/api/guide/complete` routes remain as backward-compat stubs in `routes/domains/onboarding.ts` but the `guide` step is no longer part of the active onboarding flow (2026-05-07)
- **`XiaoyueSpriteAnimator` and the mascot sprite-sheet pipeline are deleted (2026-09-03)** — sprite frame-stepping performed poorly on-device. All mascot surfaces render static expression WebP (`getXiaoyueExpressionAsset`, CDN-primary with bundled `xiaoyue-home-welcome`/`xiaoyue-loading-system` local fallbacks). `src/assets/mascot/`, the spritesheet manifest, the `generate:xiaoyue-spritesheet` script, and all sprite preloads were removed. Source PNG strips remain in `assets-source/mascot/xiaoyue-strips/` (archival only). Do not reintroduce sprite-sheet mascot animation.

**Canonical references:** `DEVELOPER_QUICK_REFERENCE.md` and `PRODUCT_REQUIREMENTS.md`

---

## 2. Monorepo Boundaries

- **Root `package.json`** is orchestration-only — **no `dependencies` or `devDependencies`**
- Apps **must not** import from other apps. Reusable logic goes in `packages/shared`
- Import shared code via `@joyjoin/shared` or `@shared/*`
- **Never** import from legacy top-level `shared/` directory (enforced by `npm run guardrails`)
- ESM only (`"type": "module"` in all workspace `package.json` files)
- Strict TypeScript, solution-style project references

**Workspaces:** `@joyjoin/admin-client` (port 5002), `@joyjoin/server` (port 5000), `@joyjoin/shared`, `mini-program`
- `@joyjoin/user-client` was archived to `archived/workspaces/user-client/` (2026-05)

**Copy governance:** `docs/copy/brand-copy-strategy.md` — canonical brand copy strategy with tone modes, terminology table, and four-tier constraint system (🔴🟠🟡🟢). Centralized copy modules at `packages/shared/src/copy/` (`getErrorMessage`, `getEmptyStateMessage`, etc.). All user-facing copy must comply with 🔴 Hard Rules. See also [`joyjoin-brand-guidelines`](./.agents/skills/joyjoin-brand-guidelines/SKILL.md).

**WeChat review posture (2026-08-18):** user-facing copy uses event-booking vocabulary — 排桌中/排桌完成/合拍度/活动画像/轮桌畅聊, never 匹配/社交/灵魂/撮合/AI in visible copy (machine identifiers exempt). AIGC 角标 are fail-closed (render only when content was actually AI-generated). Canonical runbook: [`docs/runbooks/wechat-review-submission.md`](./docs/runbooks/wechat-review-submission.md).

**Honest collectible card (2026-12-01):** the in-app result card (`results/FinalStage.tsx`), the 1080×1560 share poster (`results/sharePoster.ts`), and the Moments square poster (`lib/utils/momentsPosterFactory.ts`) may not invent provenance or scarcity — no 稀有度 %, no session-hash serial (`No. 88296`), no 限量 atmosphere edition. The only catalogue claim is `图鉴编号 #NN` (archetype rank). Skill labels are `主动技能` / `自带效果`; the gold seal reads `全息卡面`. `serialNumber` still feeds `LoginHandoffOverlay` only and must not be rendered on a card. The 12 attribute icons exist as of 2026-12-01 (`src/pages/onboarding/assets/icons/attribute/*.webp`, 256px, bundled inside the onboarding subpackage): the in-app card renders the attribute as a bare `icon + 名称` identity row, while the poster keeps keyed vector glyphs because its medallions draw them at 21–33px. Skill icons do not exist yet — brief: [`docs/design/lovart-skill-icon-brief-20261201.md`](./docs/design/lovart-skill-icon-brief-20261201.md), crop pipeline: `apps/mini-program/scripts/crop-attribute-icon-grid.mjs`.

---

## 3. Exact Commands (Easy to Guess Wrong)

```bash
# Dev servers (run from repo root)
npm run dev:server                    # loads ../../.env via --env-file
npm run dev:weapp --workspace=mini-program   # Taro watch build

# Database (local dev only — say No to destructive prompts)
npm run db:push                       # sync schema; safe mode
npm run db:generate                   # create .sql migration from schema changes
npm run db:rebuild-journal            # register new migration in _journal.json
npm run db:migrate                    # production & CI only
npm run db:verify                     # CI gate: schema/*.ts vs live DB
npm run verify:subscribe-templates    # WeChat subscribe-message template IDs + field keys vs live API

# Testing reality: only server has real tests
npm run test -w @joyjoin/server       # vitest, real tests
npm run test -w mini-program          # limited coverage
# Other workspaces have no-op placeholders
# Local-only quirk: a full local server run may fail to resolve bare `@shared/personality/*` specifiers
# (e.g. archetypeCompatibility from apps/server/src/archetypeChemistry.ts). CI resolves them fine —
# confirm against CI before treating such a failure as a regression.
# Running server tests inside a git worktree (where node_modules is absent, and
# `drizzle-orm` is no longer hoisted to the root since the 2026-10-22 upgrade):
#   ln -sfn <main-repo>/node_modules ./node_modules
#   ln -sfn <main-repo>/apps/server/node_modules ./apps/server/node_modules
#   ln -sfn <main-repo>/packages/shared/node_modules ./packages/shared/node_modules
#   cd apps/server && npx vitest run     # full suite: 376 files / 4370 tests
# All THREE links are required. Remove them (`rm -f`) before committing.
# Known local-only failure: `orchestrationKickoff.test.ts` (ENOTDIR lstat
# '.git/.orchestration/context.json') because `.git` is a file in a worktree.
# CI Node split: `.github/workflows/quality-gates.yml` runs the two jsdom suites
# (`Admin Client Tests`, `Mini Program Tests`) on **Node 22**, everything else
# (incl. Server Tests) on Node 20 to match the production `node:20-alpine`.
# Reason (2026-10-26): dependabot bumped jsdom 24.1.3 -> 30.1.3, which hoists
# undici 8 to the root; undici 8 declares engines.node >= 22.19.0, so on Node 20
# every vitest forks worker died with `Cannot read properties of undefined
# (reading 'bind')` in undici/lib/interceptor/decompress.js. Local node is 24,
# which is why it only broke in CI.

# Validation
npm run guardrails                    # env, secrets, legacy identifiers, import boundaries
npm run dep-check                     # verify root has no deps
npm run check:full                    # guardrails + lint + tests + build
npm run harness:gate                  # 5-pillar quality gate

# Auto-refund pipeline smoke (end-to-end vs dev DB; self-cleaning)
npm run smoke:auto-refund -w @joyjoin/server   # 场次未成行 refunds: Trigger A cancel + Trigger B unmatched, credits restore, idempotency
npm run smoke:icebreaker-waves -w @joyjoin/server   # Wave 3/4 full-chain: 6-player bot walk over all gameplay phases, highlights extraction, glow banking, medal honesty, *_HL promptVersions; --no-llm curated-only, --keep skips cleanup
npm run smoke:account-deletion-retention -w @joyjoin/server   # Option B account-deletion retention: user gone / payments retained user_id NULL + payload scrubbed / refund_attempts kept / non-financial child deleted (dev DB, self-cleaning)

# Personality test simulation (accuracy validation)
npm run simulate:personas:generate    # generate boundary personas + centroids
npm run simulate:personas:run:ci      # matcher isolation on centroids (must be 100%)
npm run simulate:personas:run:all     # full suite: boundaries + centroids
npm run simulate:personas:retest      # test-retest reliability (5 runs each)
npm run simulate:expert-packet        # generate human-readable review packet
npm run simulate:gate                 # CI gate: generate + run centroids
npm run audit:pre-generation-coverage -w @joyjoin/server  # Pre-generation strict-on-time / open-ready / eventual coverage (INSUFFICIENT_DATA <20 samples)
npm run simulate:table -w @joyjoin/server -- --fixture=corgi-mix --rounds=3  # Dev/QA six-seat table simulator (never a runtime surface)

# WeChat Mini-Program upload (开发版)
# CI: a push to main starts the mini-program build immediately (same workflow,
#   push trigger) and deploys the same commit to staging. Only after that
#   staging deploy passes does taro-weapp-build.yml upload the 开发版, reusing
#   the push build's dist artifact instead of rebuilding (it rebuilds only when
#   no successful push build exists for that commit).
#   Automatic uploads target https://staging.joyjoinapp.com; production builds
#   require explicit workflow input api_target=production.
# Manual upload (--appid is required; won't auto-read from project.config.json):
#   npx miniprogram-ci upload --appid wx5a038ee6dee12032 --pp apps/mini-program \
#     --pkp <private-key-file> --uv "1.0.$(date +%Y%m%d).$(date +%H%M)" \
#     --ud "dev build" --rp 1
#
# WeChat upload gotchas (2026-07-22, corrected 2026-11-27):
#   - The `--use-cos=false` CLI flag is a NO-OP. Every miniprogram-ci release
#     through 2.1.48 declares `use-cos` in yargs but never forwards `useCOS`
#     into `ci.upload()`, so a package over 5 MiB silently takes the async COS
#     path — and that branch never inspects `errCode`, so a WeChat rejection
#     still exits 0. The workflow therefore uploads through
#     `scripts/ci/wechat-upload.cjs` (JS API, explicit `useCOS: false`, direct
#     HTTP path which throws on non-zero `errCode`) and asserts the log
#     contains `useCOS parameter:  false` and no `upload by COS: true`.
#     Keep that assertion if the upload step is ever rewritten.
#   - scope.* permission descriptions must be <= 30 characters.
#     Exceeding this causes errcode 80058 and an invisible upload.
#     Guardrail: npm run validate:wechat-app-config -w mini-program
#     (also runs automatically as part of npm run build:weapp -w mini-program).
#
# CDN asset upload (mascot, phase icons, illustrations → joyjoinapp.com/static)
# Trigger: gh workflow run "Upload CDN Assets"
# Production: nginx serves /static/ from /var/www/cdn/ (alias directive).
# Set CDN_RSYNC_PATH=/var/www/cdn for production uploads. The Express dev
# server fallback (vite.ts: /static/ → ../server/static/) is local-dev only.
# Gotchas (2026-07-31): every localPath in cdn-asset-manifest.json must exist
# in src/ or dist/ (stale entries fail the upload), and the post-upload
# verification jq must match avatar-assets-v2.json sourceAssetCount
# (body+fullStarter+layer+thumb) whenever the build script changes the count.
# Gotchas (2026-08-01): nginx /static/ returns 404s with Cache-Control:
# no-store via `error_page 404 = @static404` in /etc/nginx/conf.d/joyjoin.conf.
# Before this, the `always` flag on the immutable Cache-Control add_header also
# applied to error responses, so a transient 404 was cached immutable for a year
# on that device (avatar_asset_error persisted for some testers). Keep 404s
# non-cacheable; devices that cached a pre-fix 404 need a one-time WeChat cache
# clear. Also: after regenerating assets with new content hashes (e.g.
# build-profile-pixel-v2-assets.mjs), re-run the upload — otherwise new-hash
# references 404 until the next CDN sync.
# Gotcha (2026-10-14): every emojiToIconMap (tier, assetKey) mapping needs BOTH
# a committed webp under src/assets/icons/<folder>/ AND a cdn-asset-manifest.json
# entry — JoyJoinIcon's fallback chain is local → CDN → emoji, and a missing CDN
# mirror meant devices rendered the generic 🎯 emoji for 尝鲜体验 for two months
# (mapping landed 07-21, webp 08-05, manifest entry none). Guard:
# scripts/check/check-cdn-icon-coverage.mjs in the guardrails chain. The
# Upload CDN Assets workflow now auto-publishes on push when the diff touches
# the manifest or a manifest-listed asset (previously dispatch-only). Two
# conditions keep that working (2026-10-15): its artifact step must pack on
# `should_upload` too (gating it on workflow_dispatch alone made every
# auto-publish push die with "Artifact not found for name: cdn-weapp-dist"),
# and manifest localPaths must stay under src/assets/** — the push trigger
# (`apps/mini-program/src/assets/**`) and the should_upload diff match both
# assume that prefix, so a pages/… entry validates but can never publish.
# Runbook: docs/runbooks/mini-program-asset-delivery.md §1.5 + §4.7.
# Gotcha (2026-08-17): packOptions.include in project.config.json is an
# upload ALLOW-LIST — a bundled asset matching no include pattern is silently
# dropped from the uploaded package (confirmed twice: 2026-08-04 Flash
# artwork fix 08b55afe1; 2026-08-17 gathering-room art, which left the scene
# bare on device while H5/dev looked fine). Any NEW bundled asset directory
# needs an include regexp in the same PR, and any asset that must render on
# device should load via localAsset() once bundled (CDN-first adds a failure
# mode without saving package size).
# Gotcha (2026-08-17): cdnAsset() is idempotent for absolute URLs — never
# double-wrap a value that may already be cdnAsset()-resolved, or persistent
# cache / downloadFile calls will 404 silently.
# Gotcha (2026-10-15): WeChat's upload accounting ("main package source size",
# errcode 80200 above 2048 KB) runs ~154 KiB LARGER than anything our size
# scripts print. check:package-size measures zip size; check-compiled-package-
# source-size.mjs measures miniprogram-ci's compiled bundle and used to compare
# it straight to the 2 MB source ceiling — it printed "1909.1 KiB / 36.5 KiB
# below the safety limit" for a package WeChat rejected at 2063 KB. The guard
# now models the offset: WECHAT_SOURCE_SIZE_OVERHEAD_BYTES (160 KiB) +
# JOYJOIN_MAIN_PACKAGE_HEADROOM_MARGIN_BYTES (32 KiB) →
# JOYJOIN_MAIN_PACKAGE_SAFETY_LIMIT_BYTES = 1856 KiB (was 1.9 MB = 1945.6 KiB,
# which sat above WeChat's real ceiling). Placement rule that follows: an asset
# only a subpackage page renders must LIVE in that subpackage
# (src/pages/<pkg>/assets/… → dist/pages/<pkg>/assets/…, referenced as
# '/pages/<pkg>/assets/…' via localAsset(), with a matching packOptions.include
# regexp). The gathering-room composites (175 KB) moved this way on 2026-10-15.
# The same day added two guards, then corrected one of them.
# verify-upload-assets.mjs walks every media/font asset in dist/ (196) and fails
# any that is neither include-covered nor in its INTENTIONALLY_EXCLUDED set — note
# miniprogram-ci actually computes isIgnoredByRules = !isFileIncluded &&
# isFileIgnored (include OVERRIDES ignore, it is not an allow-list), so the gate
# demands an explicit classification under either reading and a broad include
# pattern can silently un-ignore an excluded file.
# check-compiled-package-source-size.mjs buckets the compiled tree per declared
# subpackage root (longest-prefix match; pages/alang is tightest at ~175 KB of
# estimated headroom) but only WARNS above the 1856 KiB estimate:
# miniprogram-ci's compiled tree omits assets reachable only from JS string
# literals (measured right after the gathering-room move — dist
# pages/gathering-room 235.2 KiB vs compiled 61.6 KiB, compiled main unchanged at
# 1909.5 KiB), so a ceiling verdict on that basis is wrong in one direction or
# the other. WeChat's server-side "main package source size" for the real upload
# (upload-weapp, immediately after) is the authoritative number.
# Protocol/runbook: docs/runbooks/mini-program-asset-delivery.md.
# Details: docs/agent-context/mini-program-assets.md.
```

**Migration discipline (CVM PostgreSQL):**
- Local dev → `npm run db:push` (say No to destructive prompts).
- Before commit → `npm run db:generate -- --custom` then `npm run db:rebuild-journal`
- **Journal sync is a CI gate (2026-11-16):** every `.sql` under `apps/server/migrations/` — including one-off venue/data seeds — must appear in `apps/server/migrations/meta/_journal.json`. `npm run guardrails` now ends with `scripts/verify/verify-journal-sync.mjs` (the same script CI runs as a separate step); PR #674 shipped an unregistered seed, passed local guardrails, and failed staging at Guardrails. When the generator does not register an entry, append **only that entry** by hand; do **not** run `db:rebuild-journal` wholesale — it merges/renumbers every unregistered migration.
- Production DDL → **manual** via generated `.sql` files + `psql`
  > ✅ `db:generate --custom` works: it creates `migrations/####_name.sql` and
    registers it in `_journal.json`. Fill the file with your DDL.
  > ✅ Apply with `psql "$DATABASE_URL" -f apps/server/migrations/<file>.sql`
  > ✅ The CI/CD deploy script **skips automated DDL** entirely.
    Schema changes must be applied separately before deploy.
  > ℹ️ Database is a PostgreSQL 16 Docker container on the CVM (`postgres` service).
    DATABASE_URL format: `postgres://joyjoin:<password>@postgres:5432/joyjoin`
  > 🚨 **Staging crash-loop recurrence lock (2026-10-26):** staging never auto-runs
    migrations, and server startup calls `validateDbSchema()` fail-fast, so shipping
    code that touches an unmigrated table does **not** degrade — it 502s. That
    happened with `0099_social_agent_events.sql` (M1 Xiaoyue copilot): the container
    restarted **754 times** and staging served nginx 502 for ~13 hours before anyone
    looked. Apply the `.sql` to `joyjoin_staging` **before** pushing the deploy:
    `docker exec -i postgres-staging psql -U joyjoin -d joyjoin_staging -v ON_ERROR_STOP=1 < apps/server/migrations/<file>.sql`
    There is no `drizzle.__drizzle_migrations` table on staging, so "which migrations
    are applied" can only be checked by hand. Recovery runbook:
    `deployment/README.md` §数据库现状.

**Same-server staging for 体验版 test pricing (2026-06-17):**
- Use `deployment/docker-compose.staging.yml` to run an isolated staging API + Postgres + admin portal on the production host (API port `5001`, admin port `3002`).
- `deployment/nginx/joyjoin.conf` already includes the `staging.joyjoinapp.com` and `staging.admin.joyjoinapp.com` server blocks.
- Set `APP_MODE=staging` and `TEST_PAYMENT_PRICE_IN_CENTS=1` in `deployment/.env.staging` to charge ¥0.01.
- Set `PAYMENTS_ENABLED=true` and `MOCK_PAYMENTS=false` (from GitHub repository variables) to run real WeChat Pay test charges; set `MOCK_PAYMENTS=true` to skip real payment and receive instantly-paid mock orders.
- Staging deploy reads `WECHAT_PAY_PLATFORM_CERT` from GitHub secrets, base64-encodes the value, and writes it into `deployment/.env.staging`. `WECHAT_PAY_PLATFORM_CERT` accepts a plain PEM or base64-encoded PEM, and supports both legacy platform-certificate mode and 微信支付公钥 (public-key) mode.
- **2026-07-20 deployment safety:** staging API/Admin images are built on the GitHub runner and the shared CVM never compiles them. The script validates schema/catalog read-only, requires the container-reachable `postgres-staging:5432/joyjoin_staging` target, gates on `/api/readyz` plus real Admin content, and restores the previous images/Nginx config if the switch fails. The mini-program 开发版 upload starts only after the matching staging commit succeeds.
- **2026-07-28 GHCR image delivery:** staging images are now pushed to GHCR (`ghcr.io/joyjoin-tech-limited/joyjoin-{api,admin}-staging:<sha>`) by the build job and pulled on the CVM (`STAGING_API_IMAGE`/`STAGING_ADMIN_IMAGE`/`GHCR_TOKEN`), replacing the old ~40min chunked-rsync bundle upload that made the stale-candidate check flaky whenever main moved mid-upload. `deploy-staging.sh` retries `docker pull` (layers resume) and keeps the tar-bundle path as a fallback when `STAGING_API_IMAGE` is unset. First-time CVM pulls download full images (slow, cross-Pacific); steady-state pulls only fetch changed app layers. **2026-08-13 hardening:** pulls are now parallel (API + Admin) with 8m-per-attempt timeouts, and a same-region **Tencent Cloud TCR** delivery mode is implemented — precedence `tcr > ghcr > bundle`, TCR pull failure auto-falls-back to GHCR refs. Activate via `STAGING_TCR_ENABLED=true` + `TCR_REGISTRY`/`TCR_USERNAME`/`TCR_TOKEN` secrets + `TCR_NAMESPACE` var (provisioning runbook: `deployment/README.md` §TCR). SSH `command_timeout` raised 45m→60m to fit the TCR+GHCR fallback budget. **2026-10-26 three-tier images + stale-upload escape hatch:** `apps/server/Dockerfile` is now `base → deps → builder → runner` (`runner` is `FROM deps`); `base`/`deps` are published by `.github/workflows/publish-api-base.yml` with the built-in `GITHUB_TOKEN` (`packages: write`; deps tagged `joyjoin-api-deps:sha256-<package-lock 前 12 位>`), and `deploy-staging.yml` consumes that ref as a registry `cache-from` + a single GHA scope `joyjoin-api`. Two constraints that broke builds: `builder` must set `ENV NODE_ENV=development` (the base stage's `production` makes `npm ci` skip `esbuild`), and `runner` must copy `apps/server/node_modules` (drizzle-orm stopped being hoisted to the root on 2026-10-22). Staging still delivers via bundle (`STAGING_GHCR_ENABLED=false` — a 515 MB cross-Pacific pull blows the 8m×3 budget and GHCR has no bundle fallback), so `deploy-staging.yml` accepts a manual `workflow_dispatch` input `allow_stale` (default `false`; push-triggered runs stay strict, production ignores it) for the ~25-minute upload window when main keeps advancing mid-transfer. TCR was decommissioned on 2026-10-26 (enterprise instance not reachable with project credentials; all `TCR_*` secrets/vars deleted, so the TCR branch can never be selected now).
- Build the mini-program with `TARO_APP_API_BASE_URL=https://staging.joyjoinapp.com`.
- Manage staging events and feature flags via `https://staging.admin.joyjoinapp.com`.
- Staging does **not** auto-run migrations; apply `.sql` files manually against `postgres-staging`.
- **2026-07-28 CVM memory safety update:** the staging API container (`joyjoin-api-staging`) is now limited to **2g** with `NODE_OPTIONS=--max-old-space-size=1536 --heapsnapshot-near-heap-limit=3`. The previous 512m limit produced a V8 heap OOM crash-loop (SIGABRT → 502 gaps) under LLM bursts; see `repo-memory/candidates/server-staging-oom-v8-heap-limit.md`. The production API (`joyjoin-api`) also carries `mem_limit: 2g` + `--max-old-space-size=1536` as a shared-host safety rail.
- **2026-07-28 bundle/runtime change:** `@joyjoin/shared` is bundled into the server production bundle by `apps/server/build.mjs`; the container starts with plain `node dist/index.js` (tsx/esm is no longer required at runtime), lowering baseline memory.
- **2026-10-22 deploy throughput + safety (both environments):** concurrency locks are split per environment — staging holds `joyjoin-cvm-staging` / `/var/lock/joyjoin-cvm-staging.lock` (override `JOYJOIN_STAGING_LOCK_FILE`), production and host-level ops keep `joyjoin-cvm-remote`, and the mini-program upload takes no CVM lock. Before the split a 40m+ production deploy starved staging for 29m51s and the run was then rejected as stale. Consequently: every `docker image prune` is age-filtered (`--filter until=24h`, enforced by `scripts/check/check-docker-prune-safety.mjs` in `npm run guardrails`) because parallel runs would otherwise delete each other's freshly pulled images; `deploy-staging.yml` gained a lock-free `deploy-preflight` job (`scripts/verify-deployment-freshness.mjs`) that rejects a stale commit in ~30s; the staging quality-gate job is cancellable while the deploy job is never cancelled; timeouts are now 75m for staging and 90m for production (`deploy-production.yml` job + SSH `command_timeout`). Production also refuses to switch when the new API image fails `node -e "await import('drizzle-orm')"` (a killed switch had left a half-applied release), and `granite-embedding` is rebuilt only when missing or `GRANITE_EMBEDDING_REBUILD=1` inside a 15m `timeout`.
- **2026-11-22 delta-base self-heal:** staging's delta path needs `~/JoyJoin/deployment/.staging-runtime-base.json` plus `joyjoin-{api,admin}-runtime-base:{api,admin}` images. A 05:12Z out-of-band host-side build (`deploy.sh`) recreated containers without re-pinning, so every later deploy fell back to the ~640 MiB bundle and then died on the 75m job timeout (`Remote runtime base is missing or built for a different lockfile; shipping the full image bundle this run`). Pinning now lives in `deployment/scripts/pin-runtime-base.sh` and is called by BOTH the CI bundle branch and `deploy.sh` (image IDs resolved via `docker compose ps -q` + `docker inspect --format '{{.Image}}'`). The gate stays `package-lock.json` sha12, so a mismatched out-of-band build still falls back safely; the helper is fail-open and never fails a deploy. Runbook: `deployment/README.md` §增量交付.
- Full guide: `deployment/README.md` and `docs/operations/test-mode-operations.md` §G.

**Local dev payment smoke testing (2026-06-28):**
- Set `APP_MODE=staging`, `PAYMENTS_ENABLED=true`, `TEST_PAYMENT_PRICE_IN_CENTS=1`, and `MOCK_PAYMENTS=true` in root `.env` to test paid flows without real WeChat Pay charges.
- `MOCK_PAYMENTS=true` makes the server return instantly-paid orders (`status: completed`, `mock: true`) and the mini-program skips `Taro.requestPayment()`.
- Restart `npm run dev:server` after changing `.env`.

---

## 4. First-Time Setup

```bash
npm install
cp .env.example .env
# Edit .env: DATABASE_URL, SESSION_SECRET, ADMIN_CREATE_SECRET_KEY, WECHAT_APPID, WECHAT_SECRET
npm run db:push                       # say No to destructive prompts
npm run admin:create -- <user> <pass> "$ADMIN_CREATE_SECRET_KEY" super_admin "Local Admin"
```

**Frontend env vars** (e.g., `VITE_ADMIN_PORTAL_URL`, `VITE_API_URL`) go in per-app `.env.local` files, **not** root `.env`. Leave `VITE_API_URL` unset for normal local dev so Vite proxy works.

**Local dev auth:** Mini-program uses WeChat auth (`微信一键登录`) exclusively. For local server API testing, use `POST /api/auth/dev-login` (`NODE_ENV=development` only). Bypass: `npm run user:bypass <phone> "$ADMIN_CREATE_SECRET_KEY"`. Create test users: `npm run user:create`.

---

## 5. Where to Put New Code

> **📘 See `docs/FOLDER_STRUCTURE.md` for the comprehensive directory blueprint** with domain ownership, placement rules, and the "Where does X go?" decision tree.

**Server:**
- New domain endpoints → `apps/server/src/routes/domains/<domain>.ts`
- New isolated router → `apps/server/src/routes/<router>.ts`
- Business logic → `apps/server/src/services/` (lightweight) or `src/lib/` (shared)
- DB queries → `apps/server/src/repositories/` (**not** `storage.ts`)
- Middleware → `apps/server/src/middleware/`
- Helpers → `apps/server/src/lib/`

**Shared package:**
- DB schema → `packages/shared/src/schema/` (then `db:generate` + `db:rebuild-journal`)
- Cross-app types → `packages/shared/src/types/`
- API DTOs (Zod) → `packages/shared/src/api.ts`
- Personality engine → `packages/shared/src/personality/`
- UI primitives → `packages/shared/src/ui/`
- Export from `packages/shared/src/index.ts` or add subpath export in `packages/shared/package.json`

**Path aliases:** `@shared/*` → `packages/shared/src/*`; `@/*` → `src/*` (clients + mini-program)

---

## 6. Key Architectural Rules

> **Detailed domain context lives in `docs/agent-context/*.md`** (extracted 2026-07-31). Load the relevant file when working in that domain — do not expect the full narrative here.

| Domain | Context file |
|--------|-------------|
| Landing page & cold-start auth | `docs/agent-context/landing-page.md` |
| Onboarding, personality test, edit-profile | `docs/agent-context/onboarding.md` |
| Personality engine status | `docs/agent-context/personality-engine.md` |
| Matching, 足迹, matching-test mode | `docs/agent-context/matching-domain.md` |
| Budget tiers (venue assignment) | `docs/agent-context/budget-tier.md` |
| Geo services | `docs/agent-context/geo-services.md` |
| 街头盲盒 (Alang / Flash NPC) | `docs/agent-context/alang-flash.md` |
| Feature flags | `docs/agent-context/feature-flags.md` |
| Social Icebreaker | `docs/agent-context/social-icebreaker.md` |
| Squad unboxing | `docs/agent-context/squad-unboxing.md` |
| Gathering room (集结房间) | `docs/agent-context/gathering-room.md` |
| Mini-program assets & icons | `docs/agent-context/mini-program-assets.md` |
| Custom tab bar | `docs/agent-context/tab-bar.md` |
| Profile V1.7 / My Image / tab polish (2026-10-22 → 2026-10-24) | `docs/agent-context/mini-program-profile.md` |
| Events / footprint / pool-registration | `docs/agent-context/mini-program-events.md` |
| Profession input overlay | `docs/agent-context/profession-overlay.md` |
| Cross-cutting mini-program patterns | `docs/agent-context/mini-program-patterns.md` |
| Flow-animation overlays (blind-box lifecycle; Flow 1 removed 2026-08-26) | `docs/agent-context/flow-animation.md` |
| Venue partner deals (门店专属优惠: 优惠卡, 凭证页, 保底绑定, flags) | `docs/agent-context/venue-deal.md` |

**Onboarding is server-driven:** `GET /api/auth/user` returns `nextStep`. Client never computes its own position.

**Personality-test iteration (2026-09-02, PR #634):** question-page bubble now shows a per-question **idle whisper** on entry (client copy pool `idleWhispers.ts`, separate state from `postAnswerCommentary`, suppressed in back-review); the PR-7 celebrate bridge (`?celebrate=1`) is **deleted** — completing shell holds 1100ms, then LoadingStage → 200ms keyed crossfade → slot anticipation; slider anchors carry lean-reactive Lovart icons (`soloRest`/`partyReady`); the slot spritesheet is primed during the quiz (dual-cache) with an opacity-pulse shimmer placeholder; the reel has **fake-3D drum curvature** (`slotCurvature.ts`, transforms/opacity only, tier matrix; 2.5D fallback = `SLOT_CURVATURE_ENABLE_3D = false`). WebGL land-stage remains quarantined. Plan + baseline SQL + device-lab checklist: `docs/deliberations/2026-09-02-personality-test-iteration-plan.md`.

**气场精读 reading contract (2026-12-01, refined 2026-12-02):** the results sheet's eight-beat reading is generated against one typed contract, not a client keyword highlighter — code `packages/shared/src/personality/readingBeats.ts`, voice spec `docs/design/2026-12-01-personality-reading-voice.md`, truth pass `docs/design/2026-12-01-personality-reading-truth-pass.md`. The deterministic floor in `xiaoyueAnalysisService.ts` passes the same gate via `validateCraft(analysis, 'reading')` (craft prompt `v10`); `buildAnalysisPrompt` now hands the model a structured `ReadingFactCard` (per-beat facts + constraints, split at punctuation) instead of full curated sentences; `parseResult` treats `meta.fallbackUsed` as a parse failure so craft retries actually run, and a non-8-beat model payload falls back to curated copy (`beat_contract`); the model no longer authors `blendLine` (system-generated from `getBlendSecondaryArchetype`), and every other model string (`headline`/`socialRole`/`bestScene`/`microAction`/`shareLine`/`whyThisFits`/`expressionTags`) passes `lintReportCopy()` per field, falling back to that field's curated line only (`report_lint`); `scripts/check/check-reading-copy.mjs` is in the guardrails chain (128 curated strings: deficit words, template smells, 5 structural template frames, judge patterns, canonical names, repeated-opener ratchet), `xiaoyueArchetypeCopyAudit.test.ts` walks 12 archetypes × 3 confidence bands × 132 primary/secondary blends, and `xiaoyueAnalysisVoiceContract.test.ts` fails if retired scaffolds (`你是那种…的人` / `这套方式` / `按场合调度`) or shared frames (`「X」不是 A。是 B。` / `让你…的，是…` / `想动一下的话` / `这名字/这个称呼…` / `重点不在…在…`) return. Run them before editing any reading copy table.

**Profession persona states (2026-12-01):** four knowledge states render as three distinct faces — 已确认 (canonical) / 未解析 (verbatim; 「」 added at render only, ≤12 code points) / 未填 (待补充) / 已拒答 (not rendered). An industry label never occupies the 角色 row (`professionLadderReducer.ts` precedence canonical → verbatim → niche → null). `lib/professionAsk.ts` asks by **evidence, not confidence** — a recognised role word yields ≤3 candidates, a pure company name never asks. Corrections are server-enforced: `usersRepo.buildFullProfileUpdate` wraps industry columns in a SQL CAS on the user-owned sources in `packages/shared/src/industrySource.ts` (the only vocabulary for that column). Details: `docs/agent-context/profession-overlay.md`.

**Matching:** `poolMatchingService.ts` is deterministic authority. 6D scoring; optional 7th semantic dimension behind `ENABLE_SEMANTIC_SIMILARITY`. AI may enrich explanations but must not redefine scoring. Details: `docs/agent-context/matching-domain.md`. Registration capacity gate (`poolRegistrationRules.ts`) skips `POOL_FULL` for `is_test_pool=true` test pools (tester + 5 bots fill 6/6 by design); real pools keep the full capacity rule. Client: single-test `/start`/`/reset` (`SingleTestBanner`) must bust registration caches — shared `REGISTRATIONS_QUERY_KEY` has `staleTime: 30s`, so without `bustRegistrationCaches` the fresh registration looks missing on matching-status.

**Budget tiers (2026-09-16):** canonical ordered tier registry at `packages/shared/src/budgetTiers.ts` (6 tiers, all `per_person`, namespaced ids `dining_*/drinks_*`, `id≠label`) — the ONLY source of tier identity. A guard ratchet (`scripts/check/check-budget-tiers.mjs` + baseline, in the guardrails chain) fails any NEW hardcoded budget literal outside it. Enforced on write (`lib/budgetTierWrite.ts` tolerant normalize) and read (`venueAssignmentService` normalizes both sides, so legacy↔id mixes still match). Venue capability = `venues.budget_categories` (retagged to ids by migration 0093); registrations store ids in `budget_range`/`bar_budget_range` (retagged 0094); merging them into one `budget_tier_ids` column is a deferred contract step. Strict validation + `min(1)` in `_definitions.ts`/`venues.ts` emits `INVALID_BUDGET_TIER`/`BUDGET_TIER_REQUIRED` (route surfaces the coded error, no cap per PRD:2286 multi-select). Degradation — adjacency by `order` distance, **max one tier** (the `±2→8` gradient was rejected for B4's cap), two-pass rescue for undecidable budgets, `budget_adjacent` disclosure, empty-consensus asymmetry removed, capacity the only hard gate — ships behind `budgetAdjacencyEnabled` (**default OFF**; needs dual-run before enabling). City-level catalog `budgetOptions` rides on `GET /api/event-pools/:id` (coverage-annotated, fail-open, **not** availability-aware — slots stay in assignment). Timezone: `lib/eventDateTime.ts` (+8h + `getUTC*`, TZ-independent); `parseEventDate` re-exported from `venueAssignmentService`. **Blockers:** 深圳 `dining_150_below/150_200/300_500` have no restaurant (whitelist); 弥所/Bruma/Max are ASSUMED `drinks_80_150` (≤150 per-person) pending verification. Details: `docs/agent-context/budget-tier.md`, spec `docs/design/budget-tier-architecture-spec-20260916.md`, plan `docs/design/budget-tier-implementation-plan-20260916.md`.

**Social Icebreaker:** Primary in-event flow is `/icebreaker/:sessionId` → Social Icebreaker. Host-paced (no auto-advance), PhaseHeroCard views, all icebreaker LLM calls wrapped in 6s `raceWithTimeout` hard bound. The mini_script phase surface (generate/assign-roles/reveal-act/vote/reveal-solution/ready + bonus/respond + bonus/sentiment) is mounted at **top-level `/api/miniscript/*`** with `socialSessionId` in the body — never `/api/social-icebreaker/:id/...` (client enforced by `miniscriptClientPathContract.test.ts`, 2026-08-06). Long-running AI generation UI uses the reusable `AiGenerationShell`. **Page split (2026-08-12):** the phase-dispatch JSX lives in `SessionPhaseViews.tsx` and the action-handler layer (`performSocialAction` + topics backoff cluster + tier-switch + all phase handlers) in `hooks/useSocialActions.ts` — keep `index.tsx` under the harness gate's 1800-line fail limit; the structural contract tests assert against the hook source. **S6 group beats (2026-08-12, flag `icebreakerGroupBeatsEnabled`, dark):** state-free `SOCIAL_GROUP_BEAT` WS emission (`lib/socialGroupBeats.ts`) + client haptic dispatch (`viewModels/groupBeatModel.ts`, `trackLastMessage: false` in `useWebSocket`) — the 3s poll stays the sole state truth. **Mini-script generation hard bound (2026-08-12):** the pipeline runs inside a 28s `raceWithTimeout` (`PIPELINE_TIMEOUT_MS`, env `SOCIAL_MINISCRIPT_PIPELINE_TIMEOUT_MS`) — a stalled provider socket settles to `pipeline_timeout` → catalog fallback → terminal `complete`; the server emits 1.5s heartbeat progress (`generating` 15→65, `validating` 70→86) and client polls guard terminal stages + per-submit epoch + progress-value monotonic — never compare `updatedAt` across device/server clocks (device clock skew froze the bar at 5%, fixed 2026-08-13). **MiniScript V2 evidence + motive vote (2026-08-28, flag `miniscriptEvidenceVoteV2Enabled`):** snapshot-gated at mini_script phase entry. Schema: additive optional `act_flow[].evidence[]` (≤2/player/act, id/name/description/iconKey + server-only `evidenceReactions` map roleSlot→text) and framework-level `motiveOptions[]` (3–4 strings; correct motive in server-only `solution.why`). Routes: `POST /api/miniscript/present-evidence` (act sub-stage only, duplicate idempotent), `POST /api/miniscript/confirm-read` (presenter-only, idempotent — releases reaction to group immediately), `POST /api/miniscript/open-motive-vote` (host-only, sets round 2), `POST /api/miniscript/advance-ceremony` (host-only, beats: culprit→honor→advance). Server-gated reaction visibility: `reactionText` omitted from `sanitizeStateForClient` until ≥8s or `readConfirmedAt`; presenter always sees own. Two-round vote: round 1 = culprit guess, round 2 = motive guess (sequential); `/vote` carries `voteRound` + `motiveChoice`; `reveal-solution` returns per-player `{ round1Correct, round2Correct? }`. Recap honor line: dual-correct players named in session recap only (no profile persistence). Offline QC: `npm run validate:miniscript-story` (exit 0/1, `--llm` for critic-revise ≤2 rounds). **UGC 举报闭环 (E9, 2026-10-22):** long-press report ×4 mount points (phase cards, script cards, lie-detective statements, recap card) → `POST /api/social-icebreaker/:socialSessionId/report-content` with six content kinds, no schema change. Snapshot **before** cleanup (already-purged content returns 201 with the snapshot the reporter saw), and only the reporter's free-text note passes `validateContentSafeAsync` — the snapshot itself must never be content-filtered or self-harm evidence disappears. Rate limit 3 reports per session-hour; contract `sprint-contract.e9-ugc-report.md`. **Host duty + recovery (2026-11-03, zero flags):** `formatIceWaitingHostLine(hostName, isHost)` (`@shared/copy/icebreakerSession`) renders deliberately different host/player waiting lines — the only place advance duty is stated, because the first caller is silently promoted (no claim UI, no brief, no flag). A stalled host is recoverable by operator+ from the admin War Room 「转移主持」 (`POST /api/admin/social-icebreaker/:socialSessionId/transfer-host`; omitted target = most recently active non-host human, `already_host` idempotent, simulated bots rejected `400 TARGET_IS_TEST_BOT` since a bot cannot advance, audit carries `fromPhase` + `frozenMinutes`). `/advance` is compare-and-swap on `current_phase`: the loser persists nothing and answers `409 PHASE_CONFLICT` + fresh `state` (prevents duplicate glow accrual for quip/mirror/miniscript/undercover) — test `=== false` only, test doubles return `undefined`. `icebreakerContentStatusEnabled` stays dark. Details: `docs/agent-context/social-icebreaker.md`.

**Quiet Concierge (2026-10-28, code + QA PASS; release gates open):** three guidance surfaces, one quiet system. `pages/event-detail` shows a collapsed, approximate activity guide (no fake run-plan next/total); session waiting shows authoritative current/next/final from the run plan; the session shell owns the single `guidanceLine` and the optional host-only warmup `HostTableBriefPopover` (flag `icebreakerMatchingAwareEnabled`, default ON since 2026-10-28, real shared-interest anchor only, participant sanitizer strips it). `phase-toast` / `PhaseIntroOverlay` host prompt / coachmark / warmup permission whisper are deduped while guidance is active; `WarmupPhaseView` reports ritual/celebration via a ref-stabilized callback. Spec: `docs/design/icebreaker-guidance-quiet-concierge-20261027.md`; plan: `docs/design/icebreaker-w1-w3-implementation-plan-20261027.md`; **end-to-end architecture (read this first when touching any Xiaoyue surface): `docs/architecture/xiaoyue-agent-architecture.md`**. The host brief may issue **one** `role_results` batch per session per 300s TTL (`lib/hostBriefRoleResultsMemo.ts`, host + warmup + flag only, fail-open, negative results memoized on purpose so a broken DB cannot turn the 3s poll into a retry storm); the call order `host+warmup guard → flag → buildHostTableBrief → memo` is locked by `icebreakerProfilePipelineWiring.test.ts` because reordering re-opens the poll-time query the memo exists to prevent. Open release gates: 5 first-time hosts zero-training smoke (`docs/testing/icebreaker-host-zero-training-smoke.md`, gate OPEN, 0 hosts run), real-device matrix, WeChat review.

**Profile-aware icebreaking W1–W3 (2026-10-28, M1.2a/M1.2b/M2/M3 implemented):** server-only, table-shaped derivation — never individual profiles in prompts or visible copy. `resolveRosterArchetype` is primary-first and normalizes 24 legacy names across every roster projection; `contextInjector.buildArchetypeContext` / `runPlanCompiler.buildArchetypeMix` normalize before counting. `socialIcebreakerStore` reads the full interest taxonomy (cap 64) and builds `profile` on any allowed field. `icebreakerRosterSignals` normalizes synonyms, de-ranks generic labels, and selects anchors by specificity/coverage/macro-category diversity. `lib/tablePersona.ts` derives energy/depth/anchors/diversity; `role_results` batch reads the latest row per user, and **only `testVersion === 1` is 0–10 → ×10 (V2/V4 stay 0–100)**. `packages/shared/src/tableRhythm.ts` adjusts warmup ±5 minutes with total minutes preserved and no phase add/remove/reorder; duration-only recompiles persist via `buildRunPlanShapeKey`. `group_mirror` uses aggregate anchors (`social-group-mirror-v3-anchors`) and accepts no participant names; XiaoYue commentary uses only aggregate archetype composition (`social-xiaoyue-comment-v3`). Hard W3 exclusions: bio/free text, dialogue, exact age, gender, education, detailed industry, individual ACOEXP, per-person pulse/activity, matching scores, AI-inferred sensitive traits. Flag `icebreakerMatchingAwareEnabled` defaults ON as kill switch. Read-only audit: `npm run audit:icebreaker-profile-context` returns `INSUFFICIENT_DATA` in local dev **and** in staging/production, because both remote envs hold **0 `social_icebreaker_sessions` / 0 participants / 0 `social_agent_events`** (verified 2026-10-28/29) — the gate closes only after the first real session and must never be claimed as passing on empty data. Pre-generation parity is real, not latent: route (`socialIcebreakerGameplayExtra.ts`) and worker (`preGenerationWorker.ts`) both call `lib/tableAnchorsForGeneration.ts` `deriveTableAnchorsForGeneration` (total function, fail-open), so their anchors/promptVersion cannot drift. **Worker is LIVE since 2026-10-29:** `startPreGenerationWorker()` is called once (not awaited) inside the `server.listen()` scheduler block in `apps/server/src/index.ts`; kill switch `PRE_GENERATION_WORKER_ENABLED` (default true, restart to disable), 5s unref'd poll with an in-flight tick guard, claims via `FOR UPDATE SKIP LOCKED` (replica-safe), 60s per-job `Promise.race`, and stale-`running` recovery marks jobs whose `pre_generation_jobs.updated_at` is older than 10 minutes `failed` with `error_code='stale_running'` (never re-queued — a crash can happen after the provider accepted work, so re-queueing could duplicate AI spend), swept on startup then every 12 ticks. Plan: `docs/design/icebreaker-w1-w3-implementation-plan-20261027.md`; canonical details: `docs/agent-context/social-icebreaker.md`; end-to-end architecture: `docs/architecture/xiaoyue-agent-architecture.md`.

**DeepSeek V4.1 reasoning trap (2026-08-11, model renamed 2026-10-09):** `deepseek-flash` reasons by default when a request carries no thinking control (legacy name `deepseek-v4-flash` retired upstream, requests auto-served by DeepSeek-V4.1-Flash) — at production `max_tokens` budgets (100–500) the budget burns on `reasoning_content` and `message.content` comes back EMPTY, silently degrading surfaces to curated fallbacks. The openai-node SDK in use does NOT serialize `extra_body` (neither body key nor RequestOptions) — thinking control MUST be top-level (`body.thinking`, `body.reasoning_effort`). `getDeepseekClient()` now injects top-level `thinking: {type:'disabled'}` by default; thinking is opt-in only for `analyzeComplexSemantics`. Never reintroduce `extra_body` thinking control or thinking tiers for JSON-formatting functions. Canonical doc: `docs/ai/AI_MODEL_ROUTING_STRATEGY.md`. Benchmark CLI requires `--env-file=.env` (no ambient key → placeholder-key 401s).

**Gathering room (集结房间, 2026-08-07):** pre-event online anteroom for matched pool groups — subpackage `pages/gathering-room`, REST `GET /api/pool-groups/:groupId/room-state`, WS presence via `ROOM_*` events (5s leave grace, 2s poke throttle), attendance source of truth `event_attendance`. Code default for `gatheringRoomEnabled` is `false` (`featureFlags.ts`) so a missing row fails closed, but **both production and staging `feature_flags` rows have held `true` since 2026-08-12** — the DB is the source of truth (5s cache) and staging has no `GATHERING_ROOM_ENABLED` env var at all, so the room is live in both environments; read the row, never the default, before calling it dark. Room art is `room-composite-v2.webp` (repaired 2026-08-27 for window panel mis-registration; v1 retained for rollback; `ROOM_ART_READY = true`) with CSS placeholder as fallback. Avatars reuse existing V2 `PixelAvatarComposite` with each member's equipped outfit/items. **Absent rendering (2026-09-10):** absent members render their V2 avatar as a muted grayscale silhouette at their seat anchor (`__seat-body--absent`, opacity 0.45, static) with pulsing name card — PRD §3 名牌/剪影占位. Rendering nothing for absent members broke the room on device ("only my own avatar renders") because absence is the norm pre-event; `event_attendance` rows exist only after explicit confirm, and WS presence covers only concurrently-connected users. The 2026-08-17 lesson still applies: never pile dimmed avatars at the DOOR — seat-anchored silhouettes are the fix. A live absent→present flip keeps the door walk (silhouette swaps to full-color avatar walking in). **Freeze fix (2026-08-12):** the page previously had 4 early returns BEFORE 3 hooks — first room render crashed React mid-mount and froze the loading screen forever; all hooks now run unconditionally above every early return. Never place a hook below an early return on this page (`rules-of-hooks` is not yet a CI gate). Details: `docs/agent-context/gathering-room.md`.

**Registration error code contract (2026-09-10, recurrence lock):** every server route returning a user-facing error MUST include a machine-readable `code` field in the response body. The mini-program `resolveMessage()` in `useOptimisticRegistration.ts` maps `code` → shared `ErrorCode` template from `packages/shared/src/copy/errorBaselines.ts`. Without a `code`, the error falls through to the generic fallback "出了点问题，稍后再试" — which is often wrong (e.g. "already registered" looked like a failure). **Safety net:** if a `code` is present but unmapped in the client, `resolveMessage` now falls through to the server's Chinese `message` field (CJK-only guard, no English leakage) instead of returning the generic fallback. To add a new user-facing error: (1) server route sets `code: "YOUR_CODE"` on the response, (2) add `YOUR_CODE` to the `ErrorCode` union in `errorBaselines.ts`, (3) add the template to `ERROR_MESSAGE_MAP`, (4) the contract test `apps/server/src/__tests__/registrationErrorCodes.test.ts` verifies all `code: "..."` literals in registration routes have templates. Never let a user-facing 4xx/5xx return without a `code`.

**Cascade-delete for test pool cleanup (2026-09-10, recurrence lock):** `apps/server/src/lib/fkCascadeDelete.ts` (`cascadeDeleteByIds`) discovers non-`ON DELETE CASCADE` FK dependents from `pg_constraint` at runtime and deletes transitive children deepest-first. Use this instead of hand-enumerated child deletes — hand-enumerated lists inevitably miss new FK children (the `2026-09-10` fix: `blind_box_pre_attendance` + 20+ FK children were missing from the manual delete list, causing `23503` constraint violations). `cascadeDeleteByIds` is future-proof: new FK children are auto-discovered. One exception: drizzle-only FKs without a DB constraint (e.g. `event_attendance.blind_box_event_id`) must be explicitly deleted before calling `cascadeDeleteByIds`. Contract test: `apps/server/src/__tests__/fkCascadeDeleteContract.test.ts`. **Account deletion (Option B, 2026-10-09):** admin `DELETE /api/admin/users/:id/data` reuses the helper with `{ retain: ["payments"] }` — financial rows (`payments` + `refund_attempts`) survive de-identified (`user_id NULL`, `event_registration_payload` NULL; migration `0096_payments_user_id_retention.sql`); a pending refund blocks with 409 `PENDING_REFUND_IN_PROGRESS`. Runbook: `docs/runbooks/account-deletion.md`; decision memo: `docs/design/account-deletion-retention-decision-20261006.md`; smoke: `npm run smoke:account-deletion-retention -w @joyjoin/server`.

**Session revocation on ban/disable/deletion (HS-12, 2026-10-06):** `revokeUserSessions` / `revokeAdminSessions` (`apps/server/src/lib/revokeUserSessions.ts`) are wired into all four paths — admin ban (`adminUsers.ts:882`), permaban (`abuseDetection.ts:56`, try/catch so `recordViolation` never throws), admin delete-user-data (`adminUsers.ts:984`, tx-scoped **fail-closed**), and admin account disable (`adminAuth.ts:365`, fail-open — `requireAdmin` re-checks account status per request at `adminAuth.ts:130`, and `middleware/auth.ts:44-48` blocks banned users per request). New ban/disable/deletion paths must call the revocation helper; locked by `apps/server/src/__tests__/revokeUserSessionsContract.test.ts` (23 tests).

**Event id families (three):** the mini-program can pass `events.id`, `blind_box_events.id` (squad-unboxing redirects to `event-detail?id=blindBoxEventId`), or `event_pools.id`. **Any route that writes a column FK'd to `events.id` (e.g. `event_feedback`, `connections`) MUST canonicalize first via `resolveCanonicalEventId`** (`apps/server/src/lib/resolveCanonicalEventId.ts`) — inserting a raw blind-box id caused the single-test 局 500 `Failed to create feedback` (`event_feedback_event_id_events_id_fk`, fixed 2026-08-07). Read-only routes (`/participants`) may resolve inline.

**Feature Flags (DB-backed):** `apps/server/src/lib/featureFlags.ts` is the canonical resolver (DB = source of truth, env = fallback, 5s LRU). Admin toggle UI at `/admin/feature-flags` (super_admin only), mutations audit-logged. Full flag inventory: `docs/agent-context/feature-flags.md`.

**Venue Assignment:** Automatically assigns optimal venues to matched groups via `venueAssignmentService.ts`. Scoring dimensions: budget overlap (30% threshold), cuisine preference overlap, time slot availability (`bookingCount < maxConcurrentEvents`), capacity hard constraint (`seatingCapacity < groupSize` → score=0), and city/district/type/contract-expiry filters. Uses `FOR UPDATE` row locks on slot + booking rows during atomic save to prevent race conditions. Unassigned groups trigger WeCom ops alert (`notifyVenueUnassigned`) and in-app `venue_tbd` notifications. **24h venue promise (2026-11-11):** `lib/poolScheduleRules.ts` rejects a pool whose `registrationDeadline` is later than `dateTime − 26h` (`REGISTRATION_DEADLINE_TOO_LATE`); `lib/venueTbdRetryScheduler.ts` retries every 30 min, and inside T-24h `cancelPoolForUnresolvedVenue` cancels the pool and refunds every paid registration instead of promising more time. User-facing copy is 场地安排中 / 活动前一天会告诉你具体地点 — never 地点待定 after matching. Canonical doc: `docs/systems/VENUE_ASSIGNMENT_SERVICE.md`.

**WeChat subscribe-message notification strategy (2026-09-16):** 3 templates cover one event lifecycle — 报名结果提醒 (排桌完成 XOR 退款, `WECHAT_SUBSCRIBE_TMPL_MATCH_SUCCESS`), 活动状态提醒 (活动当天早上 XOR 候补, `WECHAT_SUBSCRIBE_TMPL_EVENT_REMINDER`, carries venue), 活动评价提醒 (T+1 回顾+反馈召唤, `WECHAT_SUBSCRIBE_TMPL_RECAP`). Client grant = one 3-template `requestSubscribeMessage` bundle from the registration ceremony「开启活动消息提醒」button; verdicts metered via `subscribe_grant_result`. Server sender `lib/wechatSubscribeMessage.ts` (fail-open, errcode 43101 quiet) + ledger table `subscribe_message_sends` (unique user+moment+pool = idempotency claim) + scheduler `lib/subscribeReminderScheduler.ts` (10-min tick; event_day window T-3h..T-12h during 08:00–22:00, recap window T+20h..T+30h during 09:00–21:00; kill switch `subscribeRemindersEnabled`). Push text is service-only — marketing hooks live on landing pages, never in push copy (WeChat bans marketing in subscribe messages). Deliberately NOT pushed: 报名成功, T-24h, 活动开始, in-room nudges. **2026-10-16 fix + deep-link:** the recap send's member query had silently matched zero recipients since the 2026-10-06 completion sweep (the sweep flips `matchStatus` matched→completed at start+3h, while the scheduler filtered `matched` only) — T+1 评价 reminders never actually delivered; the query now accepts `['matched','completed']` and excludes `is_test_pool`. The recap template also stopped landing on 足迹 (no feedback entry there) and now deep-links into `pages/event-feedback/index?id=<poolId>&from=recap_push` — other templates keep `pages/events/index`; locked by `wechatSubscribeMessagePage.test.ts`. Feedback itself is now gated server-side (`lib/feedbackStateResolver.ts`, opens at start+3h, eligibility D5) with coded 403/409s, and a 站内 `feedback_invite` notification fans out on the same recap tick for users without push grants. Details: `docs/agent-context/mini-program-events.md` 反馈激活与评价入口.

**Notification read lifecycle + deep links (2026-11-06):** in-app notification rows are read **per item**, not per tab. The mini-program marks a row read only after navigation is accepted and `POST /api/notifications/:id/read` confirms (owner-scoped, idempotent; 400 `INVALID_NOTIFICATION_ID` / 404 `NOTIFICATION_NOT_FOUND`); failed navigation, resolver failure, or failed read leaves it unread. Notifications/Events/Discover/Connections no longer bulk-mark on entry or unmount; explicit per-category 「全部已读」 (`POST /api/notifications/mark-read`) remains the badge-clearing path. Deep-link mapping lives in `apps/mini-program/src/lib/navigation/notificationNavigation.ts`: `match_success`/`venue_tbd` → pool-group-detail, `feedback_invite` → event-feedback only when server state is `open` else event-detail, `mutual_match` → Connections tab, `event_reminder`/`pool_full` → event-detail, `subscription_*` → rewards, unknown/missing → read-only. `venue_tbd` payloads now carry `groupId` (not `poolId`) as `relatedResourceId`; `venue_tbd` falls back to event-detail only on `ApiError` 404 for legacy rows. Details: `.github/skills/notification-system/SKILL.md`.

**Admin console truth contract (2026-10-22 → 2026-10-23):** the console may only display a number once it is structurally correct. `apps/server/src/lib/adminMetrics.ts` is the single SQL source for cross-page counters (`lib/adminAnalytics.ts` for funnel/coverage over `discover_analytics_events`), exposed read-only by `routes/domains/adminConsole.ts` at `/api/admin/{kpi,action-queue,nav-badges,analytics/funnel,analytics/events}` — `GET /api/admin/stats` and `/api/admin/ops-dashboard` delegate here, so never aggregate a console number inside a page-specific route. Every KPI names its own baseline window + delta + drill-down (a zero baseline renders 基线不足, never a percentage), the action queue keeps seven fixed rows and renders cleared rows instead of hiding them, and revenue is two lines that are never summed (单场票实收/场 = a rate; 预付递延 · 已收未交付 = a liability). `AdminDashboardSwitch` rolls back via the URL `/admin/dashboard?v=1`, not a flag — `GET /api/admin/feature-flags` is `requireSuperAdmin`, so a flag would strand operator/viewer. Inside the portal: 16 nav entries in ten tabbed workspaces (`AdminWorkspaceTabs` mounted once in the layout), exactly one `h1` per page whose label equals the nav entry, `AdminForbidden` (not toast+redirect) on role denial, nav badges invalidated on mutations + 30s poll (a failed fetch yields `{}` and never blocks nav), export filenames carrying scope + `fmtCsvDate`, and a table wrapper that applies overflow-x only when there is no sticky `thead` (CSS Overflow 3 makes `overflow-x:auto` + `overflow-y:visible` impossible). Full contract: `DEVELOPER_QUICK_REFERENCE.md` §Console Truth Contract; PRD: `docs/design/admin-console-redesign-20261022.md`.

**Onboarding drop-off report (2026-12-01):** 数据洞察 › 注册漏斗 (`TerminalStepDistribution`) and 用户管理 卡壳用户 (`StalledUsersTable`) must read ONE CTE in `apps/server/src/repositories/onboardingTerminalRepo.ts` — per session, the last `step_enter` in the window with no matching `step_completed`. Endpoints: `GET /api/admin/analytics/onboarding-funnel`, `/api/admin/analytics/onboarding-terminal-steps`, `/api/admin/users/stalled` (all `requireAdmin`, aggregate-only except the person list). Standing rules the surfaces encode: the card permanently prints its denominator (已进入 onboarding 的会话 · 不含打开小程序但未进入的人); an enter inside the final 30 minutes is 进行中, never churn; `discover`/`welcome-back` are excluded or finished users read as churn; anonymous sessions are counted but never listed (不可触达 = unreachable now); a custom date range does not deep-link into the day-windowed list because those are two denominators. New index: migration `0108_onboarding_analytics_terminal_window_idx.sql` — apply it manually to staging/production before deploying the code that scans that window.

**Invite/Referral flow (2026-06-04):** Dual-table system: `invitations` (event-specific, `expiresAt` + `invitationType`) vs `referral_codes` (permanent, user-level). Both flow through `invitationCode` on pool registration; server disambiguates (`invitations` first, then `referral_codes`). `pendingReferralCode` in session carries invite attribution across login → pool-registration. Referral conversions recorded on pool registration; new-user attribution at login. Self-referral and dedup guards on both `invitation_uses` and `referral_conversions`.

**双人成行 Duo registration (2026-08-07):** Duo invites reuse the `invitations` track re-scoped to a pool — `invitations.poolId` + `invitationType='duo'` (`event_id` is nullable since then), expiry = pool `preference_lock_at` (fallback `date_time`). Routes in `apps/server/src/routes/domains/duo.ts` (`POST /api/pools/:id/duo-invites` idempotent, `GET /api/pools/:id/duo-status`, public rate-limited `GET /api/duo-invites/:code`); helpers in `apps/server/src/lib/duoInvites.ts`. Binding = an `invitation_uses` row written at registration (both `/api/event-pools/:id/register` and the payment-fulfillment path) when both sides hold registrations in the pool. Matching (`poolMatchingService.ts`, `[DUO]` guards): a bound duo is a hard atomic unit — 2 seats, unit score = mean of both members, MAX 1 duo per group, duo-internal pair excluded from group quality metrics, R1 must hold per member. Fallback is LOCKED variant A 整组顺延: an unplaceable duo stays unmatched together → existing 场次未成行 auto-refund pipeline (no duo-specific notification). Design spec: `docs/design/duo-registration-spec-20260807.md`. **完整性/信任/运营闭环（2026-10-24）：** 一人一伴且双方池内报名才构成有效绑定；额外绑定返回 `duoBinding.state='unavailable'` 但不阻断报名/支付，重叠 pair 整体顺延并记录 `duo_conflict`。客户端以 `viewerRole`/`pendingSide` 决定等待文案，公开码另暴露布尔 `inviterRegistered`/`inviterBound` 以支持「就等你」与 taken 变体；免费/权益成功页只消费本次响应的绑定结果，付费路径呈现仍是 follow-up。Admin `/admin/duo-invites` 提供冲突、accepted/同桌/奖励结果与池级 KPI（accepted=至少一条使用记录，不等于双方当前有效绑定或 seated；邀请先分页再展开历史使用记录）；发布前真机与 staging 手工项见 `docs/testing/LAUNCH-QA-CHECKLIST.md` §14。 **邀请页接线（2026-10-12）：** `pages/profile-linked/invite` 在用户有在报名局时分享 Duo 同行码（`resolveInviteShareMode`，否则推荐码纯归因）——这是唯一可以真实承诺「排进同一桌 → 邀请奖励券」的分享路径；`INVITE_REWARD`（fixed ¥50）由 migration `0098` seed，排桌匹配成功时经 `processInvitationRewards` 发放给邀请人。欢迎券链路（WELCOME20 固定减 ¥20、首单 ¥88→¥68、锚价不变量、零元单护栏）见 `PRODUCT_REQUIREMENTS.md` §46 与 `docs/deliberations/2026-10-12-launch-timetable-cold-start.md` 定价附录。

**安心补位 Phase 0 (2026-08-27, both flags dark):** user cancel runs through the shared orchestrator `apps/server/src/lib/poolRegistrationCancel.ts` (parity across `/api/pool-registrations/:id` DELETE + blind-box cancel). Boundary = per-registration `matchStatus='matched'`, never `pool.matchedAt`. Flag `preRevealRefundEnabled` → real full refund (money via `claimPaymentForRefund` atomic claim; credits reversed in-tx before delete — also fixed the credit-redemption FK 500); refund failure aborts without deleting. Flag `noRefundAfterReveal` → no refund + honest group state (atomic `memberCount` decrement, `event_attendance.status='cancelled'`, audit + WeCom, member notices, collapse <4 → stayers refunded via `REFUND_CONTEXTS.collapsed`, exiter never refunded). Server-computed `cancelPolicy` drives the mini-program's matched-state cancel affordance + policy-aware dialogs; terms aligned (2026-08-27, penalty paragraph removed — no-show penalties are permanently vetoed). Flags off = exact legacy behavior. Rollout: pre-reveal first, post-reveal after legal sign-off. Phase 1 候补 backfill is designed, not built. Spec: `docs/design/post-reveal-seat-backfill-spec-20260827.md`.

**Match Compass:** Tri-state preference dashboard (`优先契合`/`平衡体验`/`探索惊喜`) on matching-status pending page. Users tune dealbreakers + nice-to-haves post-registration until `preference_lock_at` (24h before event). Strictness scalar 0-100 affects group formation only; pair scores remain sacred. Kill switch: `MATCH_COMPASS_STRICTNESS_ENABLED`.

**Predictive Shell:** Composite `GET /api/shell/*` endpoints (discover, profile, events, connections) bundle tab data to eliminate cold-start round-trips. Landing page prefetches shells via `PrefetchEngine` and injects into TanStack Query keys. Cache invalidation is server-driven (`shellCache.invalidateUser()`) on mutations (payment/coupon use, pool registration, connection creation, assessment completion, event-feedback submission). Legacy endpoints remain for fallback.

**Discover area filter (coverage map, 2026-09-30):** `LocationFilterDrawer` is a cluster-level coverage map, NOT a 商圈 grid — `pool.district` stores 区-level names (`南山区`/`福田区`) and both the feed filter and the drawer's live counts must map through `getClusterIdByDistrictName` (one shared mapping; matching by 商圈 names silently filters everything to zero → auto-relax lie, the pre-2026-09-30 bug). Live 「N 场可报名」 pills render only when pool data is loaded (never a fabricated 0); zero-count clusters and pending chips open a rescue dialog instead of selecting. `SelectableTile.pending`/`待解锁` are deleted (pending districts are drawer-owned dashed chips). Drawer's live counts use a read-only `useQuery({ queryKey: POOLS_QUERY_KEY, enabled: false })` cache mirror in DiscoverPage. New events: `coverage_empty_tap`, `coverage_adjacent_accept`, `pending_expand` (client union + server whitelist parity enforced by `discoverAnalyticsAllowlistContract.test.ts`). Screenshot states: `npm run screenshot:discover-area` (+ `discover-area-pending.png`, `discover-area-rescue.png`).

**Mini-program is launch-primary:** `apps/mini-program` is the primary and only shipping user-facing client. The web sandbox (`archived/workspaces/user-client/`) exists for historical reference. Cross-surface rules: `docs/reference/PLATFORM_COORDINATION.md`.

**Tab bar icon gotcha + `switchTab` requirement:** `centerHub` tab in `tabBarConfig.ts` must have a non-empty `iconPath` (the `miniprogram-ci` upload rejects empty icon paths with `800059`). **Crucially, `centerHub` must also be included in `MINI_PROGRAM_TAB_BAR_CONFIG_ITEMS`** (the `tabBar.list` array consumed by `app.config.ts`) because WeChat validates `wx.switchTab` targets against `tabBar.list` even when `custom: true`. Excluding it causes `switchTab:fail can not switch to no-tabBar page`. The custom tab bar component renders the center button independently (`joyjoin-logo-tab.png` + `tab-bar-notch-bg.png`), so any placeholder icon works for both CI validation and `switchTab`. The tab bar logo uses a dedicated 128×128 `joyjoin-logo-tab.png` (19KB) instead of the full-resolution `joyjoin-logo.png` (596KB) to stay within the 2MB package budget. Fixed 2026-05-19 and 2026-06-06.

**Full-screen state centering (2026-05-29 / error-state coverage 2026-06-05):**
- Loading, empty, and error states must be vertically centered in the viewport. The most common bug is `display: flex; align-items: center` without `min-height` — the content hugs the top.
- **Stand-alone full-screen loaders** (e.g., `OnboardingLoadingShell`, `JoyJoinLoadingScreen`): use `min-height: 100vh` fallback before `min-height: 100dvh`, then flex centering, or `position: fixed; inset: 0` for overlays. WeChat WKWebView / older Taro runtimes do not always support `dvh`; the `vh` fallback prevents the surface from collapsing to zero height. The `design-audit.mjs` scanner was updated 2026-06-17 so `min-height: 100vh` fallbacks are no longer flagged.
- **States inside `ScrollView`**: the `ScrollView` child does not automatically inherit viewport height. Use `@include scroll-view-centered-state` (`_mixins.scss`) which applies `min-height: 60dvh` + flex centering. This mixin was created specifically for `connections`, `events`, and `center-hub` loading/empty states.
- **Error states on tab pages (2026-06-05):** Discover, Events, and Connections now render full-page error surfaces with retry CTAs when their primary query fails. Discover uses `StatusCard` with `tone='error'` and a Lovart error illustration; Events and Connections use `XiaoyueEmptyState` with `emotion='sad'` plus a retry action.
- **Branded loading on Connections (2026-06-05):** `pages/connections/index` uses `XiaoyueEmptyState` with `emotion='waiting'` for the initial loading surface instead of a raw spinner, keeping the experience on-brand while data hydrates.
- **Always pair `min-height` with flex centering.** `flex: 1` inside a flex parent with `min-height: 100dvh` also works (see `center-hub`).
- **Guardrails** now flags `&__loading` / `&__empty` / `&__error` blocks in page SCSS that use flex without `min-height`, `flex: 1`, `@include scroll-view-centered-state`, or `position: fixed`.

**Mini-program button styling (2026-05-23):**
- **CTA buttons use solid brand purple (`$color-primary`, `#8B5CF6`) — no gradient.** Gradient was purged from all mini-program CTAs to avoid "AI-generated" aesthetic. The web client's `docs/design/button-design.md` retains gradient specs for archived user-client; mini-program (launch-primary) uses solid fill exclusively.
- **Bottom action bar pattern:** Solid white background (`$color-surface`) + subtle top shadow (`rgba($color-text-primary, 0.04)`) creates floating CTA effect. Used across all onboarding steps.
- **Disabled buttons and platform styling (2026-10-16, render-caught):** WeChat/Taro inject their own disabled colour — H5 `taro-button-core[disabled] { color: rgba(255,255,255,.6) }` (0,1,1), WeChat's `button[disabled]:not([type])` higher still — and both outrank any single-class override. A custom-coloured `disabled` CTA therefore renders in the *platform's* colour; the ✓ 已评价 of the event-detail bar sat invisible white-on-white until it was fixed (no test could have caught it — only rendering the state did). Rule: keep the native attribute for real interactivity blocking, then re-assert colour from an ancestor selector (e.g. `&__action-stack .event-detail__cta--done[disabled]`, 0,3,0). Source-locked in `pages/event-detail/__tests__/eventDetailPage.test.ts`; rendering-guarded in `scripts/screenshot/generators-event-detail.mjs`.

**Mini-program page-stack lifecycle (swipe-back safety):** WeChat keeps pages in the navigation stack alive (hidden, not unmounted). If a page sets `isExiting`/`isPageExiting`/`isSubmitting` before navigating away, those flags survive. When the user swipes back, the page is re-shown but the CTA remains stuck. **Always reset transient exit/submit flags in `useDidShow`** — use `useResetOnShow(setIsPageExiting, setIsSubmitting)` from `apps/mini-program/src/hooks/useResetOnShow.ts`. The navigation hook `useJoyJoinNavigation` already carries an internal reset.

**Mini-program ScrollView trap:** `Taro.pageScrollTo` only works on page-level scroll, **not inside `<ScrollView>`**. For scroll-to-error inside a `ScrollView`, use the `scrollIntoView` prop on `ScrollView` with the target element's `id` (no `#` prefix): `<ScrollView scrollIntoView={scrollToErrorId}>…<View id='field-displayName'>…</View>…</ScrollView>`. Clear the id after ~500ms to prevent re-scrolling on re-render.

**桌友 Card-Deck UI reuse (2026-08-16):** `TablemateCard` (`apps/mini-program/src/components/TablemateCard/index.tsx`) is the single reusable portrait card for matched members across `matching-status` matched carousel, `pool-group-detail` deck strip, and the squad-unboxing front-face reference. Pair-chemistry display helpers (`getPairChemistryWord`, `getPairChemistryTier`, `CHEMISTRY_TIER_EMOJI`, `stripConnectionPointParens`, `shortenConnectionPointForPill`, `buildInterestHookText`) live in `apps/mini-program/src/lib/utils/pairChemistry.ts` and are consumed by all three surfaces. Member detail is surfaced in `TablemateDetailSheet` (drag-to-dismiss, hero-image fade-in, avatar preview, rarity-dotted connection points, `现场见` CTA, `catchMove` scroll containment). New matched-member surfaces must reuse these components rather than inventing a new card variant.

**Database schema drift guard (2026-06-03):**
- Server startup calls `validateDbSchema()` in `apps/server/src/db.ts` before accepting traffic.
- This fail-fast check runs `LIMIT 0` SELECTs on critical tables (`users`, `assessment_sessions`, `assessment_answers`, `event_pools`, `social_icebreaker_sessions`) to catch missing columns immediately.
- If a column defined in Drizzle schema is missing from the DB, the server crashes on startup with a clear message instead of serving 500s to users.
- Always run `npm run db:push` (local) or apply migrations (production) before deploying code that adds new columns.


---

## 7. Guardrails (CI-Enforced)

`npm run guardrails` checks:
- No committed `.env` files with real secrets
- No legacy onboarding identifiers (`hasCompletedRegistration`, `needsRegistration`, `registration_sessions`, `interestsTop`, `topicAvoidances`, `hasPets`, or the removed `hometown` column token)
- No imports from legacy `shared/` root directory
- No cross-app imports
- **Migration journal sync (`scripts/verify/verify-journal-sync.mjs`, added 2026-11-16):** every `.sql` in `apps/server/migrations/` is registered in `meta/_journal.json`. Was previously CI-only, which let PR #674's AC Hookah seed pass local guardrails and fail staging. Seeds count; register them like any migration.
- Admin/test-route RBAC is enforced by **server tests, not guardrails**: `apps/server/src/__tests__/adminRbacCoverage.test.ts` covers `/api/admin/*`, and `apps/server/src/__tests__/testAdminAuth.test.ts` covers `/api/test/**` (behavioural route introspection + source scan). The earlier AGENTS.md claim that guardrails itself checked this was inaccurate — it is why finding N1 (`/api/test/admin/*` unauthenticated) slipped through (2026-09-16)
- Page-level loading/empty/error state blocks must include centering safety (`min-height`, `flex: 1`, or `@include scroll-view-centered-state`)
- No inline emoji in `apps/mini-program/` TS/TSX (use `JoyJoinIcon` or CSS/text; server/admin files are exempt — the scanner reads full staged-file content, not the diff)
- **BEM class coverage (2026-07-27):** every static `__`-containing class referenced in mini-program TS/TSX must be defined in some stylesheet under `src` (`scripts/check/check-class-coverage.mjs`, which compiles every non-partial SCSS so nesting/mixins/interpolation are fully expanded). Regression guard for the 2026-07-26 SquadTableCard zero-CSS incident and the `match-compass` mixin-namespace mismatch it caught. Legacy orphans live in `scripts/check/class-coverage-baseline.json` as a ratchet — the gate fails only on NEW orphans; after fixing baseline entries regenerate with `node scripts/check/check-class-coverage.mjs --write-baseline`. Any new component MUST ship its CSS in the same PR.
- **Subpackage style-splitting regression gate (2026-08-03, hardened 2026-08-17):** Taro/Vite can chunk a component's WXSS into a subpackage page that never loads it, blanking the UI on device (2026-07-21 my-image stage, 2026-08-03 flow-animation intro, 2026-08-17 icebreaker-session phase views). `apps/mini-program/scripts/verify-subpackage-styles.mjs` runs after `npm run build:weapp` and fails if required selectors are missing from the owning page WXSS. **Fix pattern:** `@use` the component SCSS inside the consuming page SCSS and remove the matching `import './X.scss'` side effect from the component TSX — see `pages/icebreaker-session/index.scss` and the full incident runbook at `docs/runbooks/mini-program-asset-delivery.md` §1.3 / §4.6. **2026-08-17 hardening:** the per-subpackage `manualChunks` rule (`apps/mini-program/config/miniProgramChunks.ts`) routes modules shared inside one subpackage to `<subpackage>/sub-common`, and any SCSS riding those modules lands in `sub-common.wxss`, which no page ever loads. The gate now also fails on any non-empty `sub-common.wxss`. Verify locally with `npm run build:weapp -w mini-program && npm run verify:subpackage-styles -w mini-program`.
- **Icebreaker visual-language ratchet (2026-10-16, sprint icebreaker-uiux-wave1):** `scripts/check/check-icebreaker-visuals.mjs` (in the guardrails chain) freezes the unified material system for `pages/icebreaker-session/**` — scrim only {0.45 sheet, 0.55 ritual} (hard fail, never baselined), accent rgba alphas only {0.08 fill, 0.12 shadow, 0.32 border} (baseline ratchet at `check-icebreaker-visuals-baseline.json`; regenerate `--write-baseline`), and no new `font-size: 18|26|30rpx` off-scale literals (AC-17 ratchet). Material mixins live in `pages/icebreaker-session/styles/_ice-materials.scss` (`ice-card-primary/secondary/pill`, `ice-scrim($tier)`).
- **Reading-copy gate (2026-12-01, hardened 2026-12-02):** `scripts/check/check-reading-copy.mjs` scans the personality reading copy tables (128 curated strings) for deficit words, template smells, 5 structural template frames (`「X」不是 A。是 B。` / `让你…的，是…` / `想动一下的话` / `这名字/这个称呼/这三个字/四个字…` / `重点不在…在…`), judge patterns, non-canonical archetype names, and repeated 4-char openers (same field prefix >3/12), printing per-archetype length/field budgets. It is the mechanical half of the 气场精读 voice contract; `xiaoyueAnalysisVoiceContract.test.ts` is the behavioural half. Both must pass before editing `packages/shared/src/personality/readingBeats.ts` or the `xiaoyueAnalysisService.ts` copy tables.
- **Copy-length ratchet (2026-12-03, hardened 2026-12-04):** `scripts/check/check-copy-length.mjs` (in the guardrails chain) parses user-facing TSX with the TypeScript AST and fails any **new** JSX text or static string over **28 characters**, against baseline `scripts/check/copy-length-baseline.json` (10 grandfathered trust/FAQ/template lines). It scans the 7 onboarding/event screens, `packages/shared/src/copy` and matching-status `viewModels.ts`; it excludes admin/developer metadata (`featureFlags.ts`, `exceptions.ts`, `toneMap.ts`, `index.ts`, `terms.ts`). This is a hard ceiling, not the line budget — title 14 / body 20 / button 12 / status 18 / loading 14 / toast 20 still come from `docs/design/2026-12-02-copy-charter.md`. Never add a new baseline entry to pass a new sentence; shorten the copy instead. The 2026-12-04 hardening adds `--report` (per-screen/per-file strings + chars), `--fail-on-net-increase` (per-PR visible chars ≤0 vs `scripts/check/copy-length-report-baseline.json`; this is a freeze reference — do not regenerate it in a normal PR), `scripts/check/copy-length-protected.json` (26 payment/refund/compliance/trust/personality/Flash sentences; deletion or rewrite fails, and changing one requires a PM edit in the same PR), and `scripts/check/check-copy-length.test.mjs` (12 fixture tests, run in guardrails + CI). The 4×5 acceptance baseline is [`docs/design/2026-12-04-copy-compression-4x5-baseline.md`](./docs/design/2026-12-04-copy-compression-4x5-baseline.md).
- **Rendered-Truth Visual Gate occlusion guard (2026-08-03):** `scripts/visual-correctness-scan.mjs` now treats text-on-text overlap as benign when a higher-z opaque overlay (fixed/absolute + explicit z-index + ≥95% opaque background) fully covers the lower layer. This removes false blocking violations for legitimate overlay pages (originally observed on the since-removed Flow 1 `ExperienceDetail` over `FlowShell`) while still catching real collisions.
- **Diff-scoped design audit (2026-09-01):** `scripts/devtools/design-audit.mjs` supports `--scope full|files|changed`, `--base <ref>` (default `$DESIGN_AUDIT_BASE` → merge-base with origin/main), and `--fail-on none|warning|error`. CI (quality-gates guardrails job) runs `--scope changed --fail-on error` so only NEW anti-patterns on changed lines block the PR. Local: `npm run design:audit:changed`. Falls back to full scan (fail-open) when git/base is unresolvable.
- **Edit-time design-audit hook (2026-09-01):** `.opencode/plugin/design-audit-hook.js` runs the scanner on a frontend file immediately after an agent `edit`/`write` and appends error-severity findings to the tool output, so violations surface while the agent is still working. Fail-open, silent on clean/warn-only, kill switch `DESIGN_AUDIT_HOOK=0`. Requires opencode restart after plugin changes.
- **Render-integrity checklist (2026-09-01):** `.github/skills/ui-layout-audit/references/render-integrity-checklist.md` — R1–R8 taxonomy for render-layer layout defects code review can't catch (inline/block stacking, baseline traps, dead declarations). Origin: terms-page pill incident. Write-time rules L1–L5 live in `mini-program-frontend-excellence/references/taro-ui-framework.md` §WXSS layout semantics.

**Never commit:** `.env`, secrets, or generated build artifacts.

---

## 8. Observability

- Use `logger.info/warn/error()` from `apps/server/src/lib/logger.ts`. Avoid `console.*` in request handlers.
- Health: `GET /api/health`; Readiness: `GET /api/readyz`; Metrics: `GET /api/metrics`
- Admin audit log: `apps/server/src/lib/adminAuditLogger.ts`

---

## 9. Automations (CI Background Agents)

> **⚠️ DISABLED — All auto-* workflows (auto-fix, auto-debug, auto-docs, auto-test, auto-merge, auto-ci-fix) are turned off as of 2026-06-22. They produced zero merges and caused working-tree corruption. Do not re-enable without explicit discussion.**

Full reference: `docs/automations/README.md` (archive only)

---

## 10. Documentation Map

> **Start here:** §0 above lists which skill to load for each common task. This map covers the full doc inventory.

- `README.md` — quick start, env setup
- `DEVELOPER_QUICK_REFERENCE.md` — canonical engineering guardrails, active vs legacy
- `PRODUCT_REQUIREMENTS.md` — product canon, terminology
- `docs/README.md` — architecture docs index
- `docs/automations/README.md` — CI automation system (auto-debug, auto-docs, auto-digest, auto-test, auto-ci-fix, WeCom)
- `docs/design/registration-ceremony-spec-20260817.md` — 「订座」registration/payment ceremony spec (P1 narrative rework)
- `apps/server/src/README.md` — server domain ownership
- `packages/shared/src/README.md` — shared package boundaries
- `docs/agent-context/` — deep domain context extracted from §6 (load on demand per domain)
- `.agents/skills/` — **OpenCode auto-discovered** skill tree (mirrors `.github/skills/`; regenerate via `npm run setup:agent-skills`)
- `.github/skills/README.md` — canonical skill index for specific tasks
- `.github/skills/skill-taxonomy.md` — canonical skill classification (`ai-runtime` vs `internal`)
- `.opencode/agents/README.md` — OpenCode agent stubs (derived from `.github/agents/`)
- `.github/agents/README.md` — canonical full agent portfolio (30+ agents)

---

## 11. Surgical Edits Rule — Never Rewrite Entire Files

> **Prefer targeted `edit` tool operations over rewriting entire files.**

When an agent needs to change a subset of logic inside a file, it MUST:
1. Use the `edit` tool with precise `oldString` → `newString` replacement, scoped to the minimum lines necessary.
2. **Only** use `write` (full-file overwrite) when:
   - Creating a brand-new file.
   - The file's entire content is being replaced with a fundamentally different implementation (requires explicit justification).
   - Patching-in from a canonical source that must match byte-for-byte (e.g., config template).

**Rationale:** Full-file rewrites overwrite unrelated working-tree changes (uncommitted fixes, WIP experimentation) and break `git blame` continuity. This rule applies regardless of whether the uncommitted changes are from the agent's own session or from the user's editor.

**Enforcement:** If the user says "you rewrote my file" or a fix regresses because an unrelated part of the file was silently changed, the agent should be corrected to use `edit` and restore the original content for unaffected blocks.

### 11.1 Verify Every Edit Landed on Disk — No Exceptions

> **The `edit` tool can silently fail.** It may return "success" without actually writing to the file system (observed 2026-06-22: 3 sequential "successful" edits left no trace in `git diff`).

After every `edit` call, **immediately verify** the change landed:
```bash
git diff -- <file>          # for existing tracked files
```
Or for new files:
```bash
grep -n "<key line>" <file>  # confirm the new content exists
```

**Do not** skip this step, even for trivial one-liners. A false "success" wastes hours on phantom bugs that don't exist in source but appear in the stale build output. **This rule applies to all sessions, all agents, all edit calls — permanent.**

## 12. Engineering Practice Record (weekly retro)

> Full record: `docs/deliberations/2026-11-10-weekly-practice-retro.md` (event-card, matching-timing, docs) and `docs/deliberations/2026-12-15-ten-day-practice-retro.md` (ended nights, copy, reading surface, docs). Read the relevant one when starting work in its area. The rules below are the ones that keep repeating.

- **Copy compression is a contract, not a rewrite.** Four screens ship at 2/4/2/4 content layers (16→12) and the seven registration states at ≤3 layers + 1 action bar. A compression PR must state 一屏一命题, count layers before → after, and give every deleted sentence a destination (PR template). Never delete protected copy to hit a character target; the protected list is the veto. Origin: 2026-12-03 decision, closed out 2026-12-04.
- **Directional formulas need a table test.** Never trust `base - decay`-style arithmetic to encode "stricter earlier / looser later". Lock (distance → value) rows in the test file. Origin: the inverted 排桌 threshold curve (2026-11-10).
- **Verify the mechanism before the copy claims it.** If a sentence promises a schedule, a trigger, or an outcome, read the service that owns it first; if it cannot be proven, ship the weaker true sentence or nothing. Origin: 「截止后即排桌」 was false — matching is event-driven.
- **Every state that branches in JSX gets rendered once.** Happy-path screenshots are not coverage. Ended, cancelled, urgent, empty, and long-text states each need a generator or a captured frame. Origin: empty countdown pill on ended cards; price-only band on cancelled cards.
- **One fact, one home.** Parse compound values (`主题 · 区域`) before rendering a neighbouring field; if a fact appears twice on a card, fix the shared component, not the page.
- **No absolute positioning for primary facts.** Badges drift out of flow and stop reading as part of the card; join a rail instead.
- **Sample arrays are capped by truth, not by the visual cap** (`Math.min(cap, authoritativeCount)`). Origin: 10 faces beside `5/8`.
- **Contrast is measured, not eyeballed.** Text on a tinted or translucent surface needs ≥4.5:1; never use the muted token inside pills for the first-read word.
- **8rpx grid or a token.** No 2rpx nudges, no 210rpx widths. A 1rpx hairline and typographic line-height are the only exceptions.
- **One rule per card.** A second hairline turns a card into a filing cabinet.
- **Deleting an identifier is a repo-wide edit.** Grep `src/`, `docs/`, `.github/skills/`, and `AGENTS.md` for the class/mixin/variable name in the same commit — stale doc references are how the next agent rebuilds the thing you removed.
- **Comments that name a trigger, schedule, or owner are contract text.** Update them with the code, or they become folklore (origin: `preference_lock_at` claim in the completion sweep).
- **Change the source-lock assertion in the same edit as the structure**, then run the focused file before moving on.
- **Labels are named, not extracted.** A chip/pill/tag is not a compressed sentence: it must carry 领域 + 倾向 (`细节控` = 细节+控, `守规矩` = 规矩+守) and be deniable by the person it describes (`细节控` → "that's not me" works; `赋能`/`专业高效` → nobody can object, so nobody recognises it). `读空气` / `记得住` / `先接住人` have no 领域 and read as dead words. If the data supports one label, ship one — padding to three is the main source of repetition (the sentence version of the same table had 32 rows sharing 8 sentences). Playful register is allowed for labels (`圆场王`/`慢性子`), never for sentences. Diagnosis worth keeping: four failed copy rounds were treated as *提炼* (delete until tight) when the job was *命名* (find the right word); only a positive standard converges. Canonical: `docs/copy/brand-copy-strategy.md` §7「The label test」.
- **A field is dead only after you grep its render point.** `headlineHint` was declared unused (it renders at `FinalStage.tsx:713`); share analytics were declared missing (10 events exist in `useResultShareActions.ts`). Both judgements came from reading the name. When a value is "computed but not arriving", the **response interface** is the contract, not the derivation — `verdictLine` was computed at `xiaoyueAnalysisService.ts:614`, declared at `:78-79`, and absent from `XiaoyueAnalysisResult` (`:45-63`), so 12 verdicts never rendered. Canonical statement: `docs/copy/de-ai-copy-audit.md` §1.2.
- **State the population before you count.** Five judgements in one session failed the same way: the set was assumed, not measured. A `docs/`-scoped grep reported a documented commit as undocumented (`DEVELOPER_QUICK_REFERENCE.md` is at the repo root); a docs index was graded for completeness when it is curated on purpose (323 of 409 docs are unlinked **by design**; the defect is reachability, not coverage); a field's name was treated as evidence of its consumers. Name the set, show how you enumerated it, then report the number. Enumeration commands that worked: `git show --name-only <sha> | grep '\.md$'` for commit doc coverage; `docs/README.md` link-resolution + "is every `AGENTS.md`-cited doc reachable" for index health. Corollary: the docs index owes **reachability for canonical docs**, never completeness. Guarded since 2026-12-15 by `npm run doc-reachability:check` — it fails when a doc cited from `AGENTS.md`, `apps/mini-program/AGENTS.md` or `DEVELOPER_QUICK_REFERENCE.md` is missing or unindexed, and when an index link does not resolve.
- **A new shared component is named in `docs/agent-context/*` in the same PR.** `TablemateRosterCard` shipped inside a 1,529-line / 16-file commit with a zero-line docs diff and appeared in no document. If a component has a `composition.test.ts`, it has a paragraph. Corollary: a spec covering one half of a two-surface feature is half a spec — the recap had a server spec and no client doc.
- **A reply that cannot survive a re-entry is not a reply.** The reading denial channel (「这三段不太像我」) shipped 2026-12-09 and was deleted 2026-12-11: its acknowledgment lived in page state, so on re-entry the text returned to full ink and 「先不算」 remembered nothing. Persistence is part of the feature, or the feature is a receipt.
- **Run a new ratchet against the existing corpus before you push it.** A gate authored from the rule alone landed red on an old fixture. A gate that has never seen the corpus is an untested gate.
- **Version numbers, thresholds, and triggers in prose are contract text.** Bump them in the same commit as the version (`craft prompt v9` → `v10` went stale in the docs index). A comment naming a schedule or an owner is likewise contract text — update it with the code or it becomes folklore.
- **A verification item that survives two retros gets an owner or is deleted.** The 4×5 DevTools matrix, the two-device pass and the 5-second recall test have been listed since 2026-12-04 with no owner. Keeping it listed while nothing moves trains the team to ignore the list.
- **`.git/.orchestration` is not a history store.** `events.jsonl` last wrote on 2026-11-10 and `loop-state.json` still says `state: implementing` for a task last touched 2026-12-10 07:42 with temp QA artifacts in `proposedFiles`. The durable record is the decision doc.
- **A spent instruction has no job.** On a finished night the 怎么玩 card (booking journey, on-site guide, eight FAQ items) is not redundant — it is false: the venue is known, the table sat, nobody can cancel. Remove such surfaces; never dim them. Same rule for `{ recap: null }`: absence is a 200 with an honest empty state, never a 404 and never a fabricated artifact.

## Street Blind Box NPC Catalog Override (2026-07-30)

- The formal admin/product name is `街头盲盒运营`; `flash`, `/admin/alang`, and the separate `/admin/flash-ops` surface remain internal identifiers.
- The NPC catalog is extensible: there is no five-NPC cap and no closed species allow-list.
- The five built-in NPCs remain required seed content with their fixed weekdays. Additional NPCs are created inactive by operator/super_admin, receive operator-configured species, persona copy, structured dialogue, eligible weekdays, approved location links, and reviewed task links, and may be activated only after those runtime prerequisites are ready.
- Readiness validates every active NPC rather than requiring exactly five active NPCs.

## Flash R2 polish notes (2026-08-26)

- Home page `pages/alang/event` now shows a 15-slot story-fragment collection strip (5 NPCs × 3 slots), reusing `useFlashStoryFragments`; no new API.
- Celebration overlay copy on `pages/alang/search` varies by `encounterOrdinal`, a read-only count derived from `flash_npc_relationships.encounterCount` (falls back to 1, does not block arrival).
- New client analytics event `flash_search_started` is sent through the existing `/api/analytics/discover` whitelist; metadata only carries `appearanceId`.
- R2 touches: distance smoothing (`smoothAlangDistance`), map crossfade, archive ceremony skip (`pages/alang/archive`), "已收下" stamp on dialogue fragment cards, ended-state echo line.
- Structural regression test `flashTaskPersonalityAllocation.test.ts` locks the 30-task allocation (5 NPCs × 6 tasks).
- No new feature flags, no runtime LLM, no emoji in primary copy, and no `min()`/`max()`/`clamp()` in WeChat WXSS (use rpx + media queries).
- Canonical plan: `docs/deliberations/2026-08-26-flash-polish-strategy.md`; runtime context: `docs/agent-context/alang-flash.md`.
