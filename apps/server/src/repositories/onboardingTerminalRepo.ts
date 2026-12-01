import { sql, type SQL } from "drizzle-orm";
import type {
  AdminOnboardingTerminalStepsResponse,
  AdminStalledUsersResponse,
  OnboardingFunnelStitchStats,
  OnboardingTerminalStepBucket,
  StalledOnboardingUser,
} from "@shared/api";

import { db } from "../db";

/**
 * Terminal-step reads for onboarding (2026-12-01).
 *
 * Both the 数据洞察 distribution card and the 用户管理 卡壳 list must answer the
 * same question —「这个会话最后停在哪一步」— so they share one CTE. Two
 * implementations would drift the first time either is touched.
 *
 * A session is "stalled" when its last `step_enter` in the window has no
 * `step_completed` for the same step. Post-onboarding surfaces (`discover`,
 * `welcome-back`) are deliberately excluded: their absence of a completion is
 * normal, and counting them would label finished users as churn.
 *
 * The distribution buckets only cover stalled sessions. Sessions that finished
 * or left between two completed steps are reported as separate counters so the
 * card can reconcile against the denominator instead of implying they vanished.
 */

const ONBOARDING_STEPS = [
  "login",
  "personality-test",
  "personality-test-results",
  "essential-data",
  "extended-data",
  "profile-review",
] as const;

/** Step-level checklist. Not a per-field diff — the step is what is missing. */
const STEP_MISSING_FIELDS: Record<string, string[]> = {
  login: ["微信登录"],
  "personality-test": ["完成性格测试"],
  "personality-test-results": ["确认测试结果"],
  "essential-data": ["昵称", "性别", "出生年份"],
  "extended-data": ["兴趣选择"],
  "profile-review": ["资料确认"],
};

/** A session that entered a step less than this before the window end is still live. */
const IN_PROGRESS_GRACE_MS = 30 * 60 * 1000;

/**
 * How far back the "stalled longer than the window" counter looks. Wide on
 * purpose: the footer promises a count of everyone who stalled beyond the
 * window, and onboarding analytics reach back to the first session ever, so a
 * shorter lookback would silently understate it while still reading as total.
 */
const OVER_WINDOW_LOOKBACK_DAYS = 3650;

export interface TerminalStepRange {
  from?: string;
  to?: string;
}

function resolveWindow(days: number, range?: TerminalStepRange) {
  const now = Date.now();
  const from = range?.from ? new Date(range.from) : new Date(now - days * 86400000);
  const to = range?.to ? new Date(range.to) : null;
  return { from, to };
}

function terminalCte(from: Date, to: Date | null): SQL {
  const upperBound = to ? sql`AND timestamp < ${to}` : sql``;
  // sql.join, not a bare array: drizzle expands an array param element-wise,
  // so `step = ANY(${[...]})` reaches Postgres as ANY($2, $3, …) and dies with
  // 42809. Tests mock db.execute, so only a live run can catch this.
  const stepList = sql.join(
    ONBOARDING_STEPS.map((step) => sql`${step}`),
    sql`, `
  );

  return sql`
    windowed AS (
      SELECT session_id, step, event_type, timestamp, user_id
      FROM onboarding_analytics
      WHERE timestamp >= ${from} ${upperBound}
    ),
    entered AS (
      SELECT session_id, step, MAX(timestamp) AS last_enter
      FROM windowed
      WHERE event_type IN ('step_enter', 'step_started')
        AND step IN (${stepList})
      GROUP BY session_id, step
    ),
    completed AS (
      SELECT DISTINCT session_id, step
      FROM windowed
      WHERE event_type = 'step_completed'
    ),
    open_steps AS (
      SELECT e.session_id, e.step, e.last_enter
      FROM entered e
      LEFT JOIN completed c
        ON c.session_id = e.session_id AND c.step = e.step
      WHERE c.session_id IS NULL
    ),
    terminal AS (
      SELECT DISTINCT ON (session_id) session_id, step, last_enter
      FROM open_steps
      ORDER BY session_id, last_enter DESC
    ),
    identified AS (
      SELECT DISTINCT ON (session_id) session_id, user_id
      FROM onboarding_analytics
      WHERE user_id IS NOT NULL
        AND session_id IN (SELECT session_id FROM terminal)
      ORDER BY session_id, timestamp ASC
    )
  `;
}

interface BucketRow {
  step: string;
  reachable: string | number;
  unreachable: string | number;
  in_progress: string | number;
  total: string | number;
}

interface CountRow {
  total: string | number;
}

function toInt(value: string | number | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const parsed = typeof value === "number" ? value : Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

async function readStitch(
  from: Date,
  to: Date | null
): Promise<OnboardingFunnelStitchStats> {
  const upperBound = to ? sql`AND timestamp < ${to}` : sql``;
  const result = await db.execute(sql`
    WITH first_seen AS (
      SELECT DISTINCT ON (session_id) session_id, user_id
      FROM onboarding_analytics
      WHERE timestamp >= ${from} ${upperBound}
      ORDER BY session_id, timestamp ASC
    )
    SELECT
      COUNT(*) FILTER (WHERE user_id IS NULL) AS anonymous,
      COUNT(*) FILTER (
        WHERE user_id IS NULL
          AND EXISTS (
            SELECT 1 FROM onboarding_analytics later
            WHERE later.session_id = first_seen.session_id
              AND later.user_id IS NOT NULL
          )
      ) AS stitched
    FROM first_seen
  `);

  const row = (result.rows as unknown as Array<{ anonymous: string; stitched: string }>)[0];
  const anonymousSessions = toInt(row?.anonymous);
  const stitchedSessions = toInt(row?.stitched);
  return {
    anonymousSessions,
    stitchedSessions,
    stitchRate: anonymousSessions > 0 ? stitchedSessions / anonymousSessions : 0,
  };
}

export async function getOnboardingTerminalStepStats(
  days: number,
  range?: TerminalStepRange
): Promise<AdminOnboardingTerminalStepsResponse> {
  const { from, to } = resolveWindow(days, range);
  const cte = terminalCte(from, to);
  const cutoff = new Date((to ?? new Date()).getTime() - IN_PROGRESS_GRACE_MS);

  const bucketResult = await db.execute(sql`
    WITH ${cte}
    SELECT
      t.step,
      COUNT(*) FILTER (WHERE i.session_id IS NOT NULL AND t.last_enter < ${cutoff}) AS reachable,
      COUNT(*) FILTER (WHERE i.session_id IS NULL AND t.last_enter < ${cutoff}) AS unreachable,
      COUNT(*) FILTER (WHERE t.last_enter >= ${cutoff}) AS in_progress,
      COUNT(*) AS total
    FROM terminal t
    LEFT JOIN identified i ON i.session_id = t.session_id
    GROUP BY t.step
  `);

  const rows = bucketResult.rows as unknown as BucketRow[];
  const byStep = new Map(rows.map((row) => [row.step, row]));

  // Funnel order, always — a distribution sorted by volume hides the shape.
  const steps: OnboardingTerminalStepBucket[] = ONBOARDING_STEPS.map((step) => {
    const row = byStep.get(step);
    return {
      step,
      reachable: toInt(row?.reachable),
      unreachable: toInt(row?.unreachable),
      inProgress: toInt(row?.in_progress),
      total: toInt(row?.total),
    };
  });

  const totalSessions = steps.reduce((sum, step) => sum + step.total, 0);

  const enteredResult = await db.execute(sql`
    WITH ${cte}
    SELECT
      -- Sessions, not step-instances: the other two counters are session
      -- counts, and betweenStepsSessions subtracts them. Counting rows here
      -- made 5 sessions read as 16 and broke the reconciliation.
      (SELECT COUNT(DISTINCT session_id) FROM entered) AS entered_sessions,
      (
        SELECT COUNT(DISTINCT c.session_id) FROM completed c
        WHERE c.step = 'profile-review'
          AND NOT EXISTS (SELECT 1 FROM terminal t WHERE t.session_id = c.session_id)
      ) AS completed_sessions
  `);

  const counts = (
    enteredResult.rows as unknown as Array<{ entered_sessions: string; completed_sessions: string }>
  )[0];
  const enteredSessions = toInt(counts?.entered_sessions);
  const completedSessions = toInt(counts?.completed_sessions);
  // A session that restarted after finishing can appear in both sets; clamping
  // keeps the three counters reconcilable instead of printing a negative slice.
  const betweenStepsSessions = Math.max(
    0,
    enteredSessions - totalSessions - completedSessions
  );

  return {
    days,
    since: from.toISOString(),
    until: to ? to.toISOString() : null,
    totalSessions,
    completedSessions,
    betweenStepsSessions,
    enteredSessions,
    stitch: await readStitch(from, to),
    steps,
  };
}

interface StalledRow {
  id: string;
  display_name: string | null;
  phone_number: string | null;
  step: string;
  last_enter: string;
  has_paid: boolean;
}

export async function getStalledOnboardingUsers(params: {
  days: number;
  range?: TerminalStepRange;
  terminalStep?: string;
  page: number;
  limit: number;
}): Promise<AdminStalledUsersResponse> {
  const { days, range, terminalStep, page, limit } = params;
  const { from, to } = resolveWindow(days, range);
  const cte = terminalCte(from, to);
  const stepFilter = terminalStep ?? null;
  const offset = (page - 1) * limit;
  // Same grace as the distribution card: someone who entered the step minutes
  // ago is 进行中, not a stalled lead. Without this the queue hands support a
  // person who is still on the page.
  const cutoff = new Date((to ?? new Date()).getTime() - IN_PROGRESS_GRACE_MS);

  const listResult = await db.execute(sql`
    WITH ${cte}
    SELECT
      u.id,
      u.display_name,
      u.phone_number,
      t.step,
      t.last_enter,
      EXISTS (
        SELECT 1 FROM payments p
        WHERE p.user_id = u.id AND p.status = 'completed'
      ) AS has_paid
    FROM terminal t
    JOIN identified i ON i.session_id = t.session_id
    JOIN users u ON u.id = i.user_id
    WHERE (${stepFilter}::text IS NULL OR t.step = ${stepFilter})
      AND t.last_enter < ${cutoff}
    ORDER BY
      CASE
        WHEN t.step IN ('essential-data', 'extended-data') THEN 0
        WHEN t.step = 'profile-review' THEN 1
        ELSE 2
      END,
      t.last_enter DESC
    LIMIT ${limit} OFFSET ${offset}
  `);

  const countResult = await db.execute(sql`
    WITH ${cte}
    SELECT COUNT(*) AS total
    FROM terminal t
    JOIN identified i ON i.session_id = t.session_id
    JOIN users u ON u.id = i.user_id
    WHERE (${stepFilter}::text IS NULL OR t.step = ${stepFilter})
      AND t.last_enter < ${cutoff}
  `);

  const overWindowResult = await db.execute(sql`
    WITH ${terminalCte(
      new Date(from.getTime() - OVER_WINDOW_LOOKBACK_DAYS * 86400000),
      from
    )}
    SELECT COUNT(DISTINCT i.user_id) AS total
    FROM terminal t
    JOIN identified i ON i.session_id = t.session_id
    WHERE t.last_enter < ${from}
  `);

  const now = (to ?? new Date()).getTime();
  const rows = listResult.rows as unknown as StalledRow[];
  const total = toInt((countResult.rows as unknown as CountRow[])[0]?.total);

  const users: StalledOnboardingUser[] = rows.map((row) => {
    const stalledSince = new Date(row.last_enter);
    return {
      id: row.id,
      displayName: row.display_name,
      phone: row.phone_number,
      terminalStep: row.step,
      stalledSince: stalledSince.toISOString(),
      stalledDays: Math.max(
        0,
        Math.floor((now - stalledSince.getTime()) / 86400000)
      ),
      missingFields: STEP_MISSING_FIELDS[row.step] ?? [],
      hasPaid: row.has_paid === true,
    };
  });

  return {
    users,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
    overWindowCount: toInt(
      (overWindowResult.rows as unknown as CountRow[])[0]?.total
    ),
    windowDays: days,
  };
}
