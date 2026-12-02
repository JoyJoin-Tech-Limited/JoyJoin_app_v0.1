/**
 * Audit: custom-interest shadow gate (Wave C AC-11).
 *
 * Gate: 0 test pools may change membership after custom interests participate.
 * Requires `--min-pools` eligible pools (default 10). Below that the audit is
 * INSUFFICIENT_DATA, never a pass.
 *
 * Run: npm run audit:custom-interest-shadow -- --min-pools=10
 */
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "../db";
import {
  eventPoolRegistrations,
  eventPools,
  matchingShadowExperiments,
} from "@shared/schema";

type Args = {
  minPools: number;
  verbose: boolean;
};

function parseArgs(argv: string[]): Args {
  let minPools = 10;
  let verbose = false;
  for (const arg of argv) {
    if (arg.startsWith("--min-pools=")) {
      const value = Number.parseInt(arg.split("=")[1] ?? "", 10);
      if (Number.isFinite(value) && value > 0) minPools = value;
    } else if (arg === "--verbose") {
      verbose = true;
    }
  }
  return { minPools, verbose };
}

type ShadowSummary = {
  customInterestShadow?: {
    liveMode?: string;
    shadowMode?: string;
    membershipDelta?: number;
    customSelectionCount?: number;
  };
};

async function main() {
  const { minPools, verbose } = parseArgs(process.argv.slice(2));

  const poolRows = (await db
    .select({
      id: eventPools.id,
      title: eventPools.title,
      registrantCount: sql<number>`count(${eventPoolRegistrations.id})::int`,
    })
    .from(eventPools)
    .leftJoin(
      eventPoolRegistrations,
      eq(eventPoolRegistrations.poolId, eventPools.id),
    )
    .where(eq(eventPools.isTestPool, true))
    .groupBy(eventPools.id, eventPools.title)) as Array<{
    id: string;
    title: string | null;
    registrantCount: number;
  }>;

  const eligiblePoolIds = new Set(
    poolRows
      .filter((row) => row.registrantCount >= 6)
      .map((row) => row.id),
  );
  const titleByPool = new Map(poolRows.map((row) => [row.id, row.title]));

  const experiments = await db
    .select({
      poolId: matchingShadowExperiments.poolId,
      createdAt: matchingShadowExperiments.createdAt,
      summary: matchingShadowExperiments.summary,
    })
    .from(matchingShadowExperiments)
    .where(
      and(
        eq(matchingShadowExperiments.mode, "custom_interest"),
        eq(matchingShadowExperiments.modelVersion, "custom-interests-shadow-v1"),
      ),
    )
    .orderBy(desc(matchingShadowExperiments.createdAt));

  const latestByPool = new Map<
    string,
    { membershipDelta: number; customSelectionCount: number }
  >();
  for (const row of experiments) {
    if (latestByPool.has(row.poolId)) continue;
    const summary = (row.summary ?? {}) as ShadowSummary;
    const evidence = summary.customInterestShadow;
    if (!evidence) continue;
    latestByPool.set(row.poolId, {
      membershipDelta: evidence.membershipDelta ?? 0,
      customSelectionCount: evidence.customSelectionCount ?? 0,
    });
  }

  const eligible = Array.from(latestByPool.entries())
    .filter(
      ([poolId, evidence]) =>
        eligiblePoolIds.has(poolId) && evidence.customSelectionCount >= 1,
    )
    .map(([poolId, evidence]) => ({
      poolId,
      title: titleByPool.get(poolId) ?? poolId,
      ...evidence,
    }));

  const poolsWithMembershipDelta = eligible.filter(
    (row) => row.membershipDelta > 0,
  ).length;

  const report = {
    gate: "custom_interest_shadow",
    modelVersion: "custom-interests-shadow-v1",
    minPools,
    eligiblePools: eligible.length,
    poolsWithMembershipDelta,
    status:
      eligible.length < minPools
        ? "INSUFFICIENT_DATA"
        : poolsWithMembershipDelta > 0
          ? "FAIL"
          : "PASS",
    pools: eligible,
  };

  if (verbose || eligible.length < minPools || poolsWithMembershipDelta > 0) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(
      `[custom-interest-shadow] PASS — ${eligible.length}/${minPools} eligible test pools, 0 membership changes`,
    );
  }

  if (report.status === "INSUFFICIENT_DATA") {
    console.error(
      `[custom-interest-shadow] INSUFFICIENT_DATA — ${eligible.length}/${minPools} eligible test pools. Run shadow matching on more test pools.`,
    );
    process.exitCode = 1;
    return;
  }
  if (report.status === "FAIL") {
    console.error(
      `[custom-interest-shadow] FAIL — ${poolsWithMembershipDelta} pool(s) changed membership. Do not enable the flag.`,
    );
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("[custom-interest-shadow] audit failed", error);
  process.exitCode = 1;
});
