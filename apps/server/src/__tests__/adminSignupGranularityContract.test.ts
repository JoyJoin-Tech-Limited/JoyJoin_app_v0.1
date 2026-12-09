/**
 * Sprint Contract admin-signup-granularity (Tier 2).
 *
 * 运营指挥台 reported 新增报名 0 while two people had signed up, because the
 * only registration card counts `event_pool_registrations` and excludes test
 * pools by design — a fact the card never disclosed. Two things are locked here:
 *
 * 1. 注册用户 and 报名 are two separate granularities, both computed in
 *    `lib/adminMetrics.ts` (the single metric source) and both reachable from a
 *    drill-down that actually honours its filter.
 * 2. Test data is excluded with `is_test_pool IS NOT TRUE`, never `= false`.
 *    The column is nullable and the user-facing pool list treats NULL as a real
 *    pool, so `= false` hid a pool users could see. Every metric that drops rows
 *    must also report how many it dropped.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const TEST_FILE_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(TEST_FILE_DIR, "../../../..");

function read(relativePath: string): string {
  return readFileSync(path.join(REPO_ROOT, relativePath), "utf8");
}

const adminMetricsSource = read("apps/server/src/lib/adminMetrics.ts");
const adminUsersRouteSource = read("apps/server/src/routes/domains/adminUsers.ts");
const usersRepoSource = read("apps/server/src/repositories/usersRepo.ts");
const usersPageSource = read("apps/admin-client/src/pages/admin/AdminUsersPage.tsx");
const dashboardSource = read("apps/admin-client/src/pages/admin/AdminDashboardV2.tsx");

describe("admin signup granularity contract", () => {
  describe("metric source (adminMetrics.ts)", () => {
    it("never uses `is_test_pool = false` — NULL must count as a real pool", () => {
      expect(adminMetricsSource).not.toMatch(/is_test_pool\s*=\s*false/);
    });

    it("counts new users with the test-bot and staff exclusions", () => {
      expect(adminMetricsSource).toContain("export async function countNewUsers");
      expect(adminMetricsSource).toMatch(/u\.is_test_bot IS NOT TRUE/);
      expect(adminMetricsSource).toMatch(/u\.is_admin IS NOT TRUE/);
    });

    it("returns the excluded test-account count so the card can disclose it", () => {
      expect(adminMetricsSource).toContain("excludedTestAccounts");
      expect(adminMetricsSource).toMatch(/COUNT\(\*\) FILTER \(WHERE u\.is_test_bot IS TRUE\)/);
    });

    it("computes 报名人次 and 报名人数 in one query", () => {
      expect(adminMetricsSource).toContain("registrantUsers");
      expect(adminMetricsSource).toMatch(/COUNT\(DISTINCT r\.user_id\) FILTER/);
      expect(adminMetricsSource).toMatch(/excludedTestPoolRegistrations/);
      expect(adminMetricsSource).toMatch(/COUNT\(\*\) FILTER \(WHERE p\.is_test_pool IS TRUE\)/);
    });

    it("emits 新增注册用户 before 新增报名 in the KPI order", () => {
      const usersIndex = adminMetricsSource.indexOf('key: "new_users"');
      const registrationsIndex = adminMetricsSource.indexOf('key: "new_registrations"');
      expect(usersIndex).toBeGreaterThan(-1);
      expect(registrationsIndex).toBeGreaterThan(usersIndex);
    });

    it("drills 新增注册用户 into the users page with a window the page accepts", () => {
      expect(adminMetricsSource).toMatch(/drillWindowDays/);
      expect(adminMetricsSource).toMatch(/\/admin\/users\?status=new&within=\$\{drillWindowDays\(range\)\}/);
      expect(adminMetricsSource).toMatch(/if \(days <= 7\) return 7;/);
    });

    it("discloses the excluded registrations in the 新增报名 baseline", () => {
      expect(adminMetricsSource).toMatch(/excludedSuffix/);
      expect(adminMetricsSource).toMatch(/已排除 \$\{count\} \$\{unit\}/);
    });

    it("trends 新增注册用户 on the same buckets as the other funnel series", () => {
      expect(adminMetricsSource).toMatch(/new_users: newUsers/);
      expect(adminMetricsSource).toMatch(/u\.created_at >= b\.bucket_start/);
    });
  });

  describe("users list drill-down", () => {
    it("accepts the new segment and derives its window from `within`", () => {
      // 2026-12-08 segmentation replaced the one-off `filter === "new"` branch:
      // `status`/`filter` normalize into a single segment key, and the window
      // is turned into `newWindowStart` before the segment predicate runs.
      expect(adminUsersRouteSource).toMatch(/normalizeAdminUserSegment/);
      expect(adminUsersRouteSource).toMatch(/newWindowStart/);
      // Test bots / staff are excluded in memory so the response can disclose
      // how many rows were hidden instead of silently shrinking the denominator.
      expect(adminUsersRouteSource).toMatch(/hiddenTestBots/);
      expect(adminUsersRouteSource).toMatch(/hiddenAdmins/);
    });

    it("applies the exclusions in SQL so pagination.total matches the KPI", () => {
      expect(usersRepoSource).toContain("createdAfter?: Date");
      expect(usersRepoSource).toMatch(/\$\{users\.isTestBot\} IS NOT TRUE/);
      expect(usersRepoSource).toMatch(/\$\{users\.isAdmin\} IS NOT TRUE/);
    });

    it("exposes a 新注册 tab that sends the window and states the exclusions", () => {
      expect(usersPageSource).toContain('testId: "filter-new"');
      // The window is sent on every request (not only when the tab is active)
      // so the tab count and the rows share one denominator.
      expect(usersPageSource).toMatch(/params\.append\("within", String\(withinDays\)\)/);
      expect(usersPageSource).toContain("不含测试号与管理员账号");
    });
  });

  describe("event-pool drill-down", () => {
    const poolsRouteSource = read("apps/server/src/routes/domains/adminEventPools.ts");
    const poolsPageSource = read("apps/admin-client/src/pages/admin/AdminEventPoolsPage.tsx");

    it("applies registeredFrom in SQL instead of after the 200-pool cap", () => {
      expect(poolsRouteSource).toMatch(/registeredFromParsed/);
      expect(poolsRouteSource).toMatch(/EXISTS \(\s*SELECT 1 FROM event_pool_registrations/);
    });

    it("sends the window from the page and lets the operator clear it", () => {
      expect(poolsPageSource).toMatch(/registeredFrom=\$\{encodeURIComponent/);
      expect(poolsPageSource).toContain('data-testid="button-clear-registered-from"');
    });
  });

  describe("console rendering", () => {
    it("keeps the seven-card grid from collapsing into a six-column strip", () => {
      expect(dashboardSource).not.toContain("2xl:grid-cols-6");
      expect(dashboardSource).toContain("2xl:grid-cols-4");
    });

    it("renders a skeleton per card", () => {
      expect(dashboardSource).toMatch(/length: 7/);
    });

    it("explains 0 报名 next to a non-zero 注册 count instead of leaving two numbers to argue", () => {
      expect(dashboardSource).toMatch(/有账号但没人报名/);
    });
  });

  describe("data-insights convergence", () => {
    const legacyRepoSource = read("apps/server/src/repositories/legacyStorageRepo.ts");
    const insightsPageSource = read("apps/admin-client/src/pages/admin/AdminDataInsightsPage.tsx");
    const userEventPoolsSource = read("apps/server/src/routes/domains/userEventPools.ts");

    it("delegates 新增用户 to the single metric source instead of re-deriving it", () => {
      expect(legacyRepoSource).toMatch(/await countNewUsers\(/);
      expect(legacyRepoSource).toMatch(/await countUserPopulation\(\)/);
      expect(legacyRepoSource).toMatch(/await getNewUserDailySeries\(/);
    });

    it("has no inline user-count window left in the insights payload", () => {
      expect(legacyRepoSource).not.toMatch(/created_at >= NOW\(\) - INTERVAL '7 days'/);
      expect(legacyRepoSource).not.toMatch(/INTERVAL '14 days'/);
    });

    it("reports the excluded accounts and the empty fallback keeps the field", () => {
      expect(legacyRepoSource).toContain("newUsersExcludedTestAccounts");
      expect(userEventPoolsSource).toContain("newUsersExcludedTestAccounts: 0");
    });

    it("labels the card 新增注册用户 and states its scope on screen", () => {
      expect(insightsPageSource).toContain("新增注册用户（7天）");
      expect(insightsPageSource).toContain('data-testid="text-new-users-scope"');
      expect(insightsPageSource).toContain("以上用户数不含测试账号与管理员账号");
    });
  });
});
