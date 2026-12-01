import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import { Link } from "wouter";
import type { AdminOnboardingTerminalStepsResponse } from "@shared/api";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import AdminQueryError from "@/components/admin/AdminQueryError";
import { getOnboardingStepLabel } from "@/lib/onboardingStepLabels";
import { resolveApiUrl } from "@/lib/queryClient";

/** Below this a step cannot be read as a rate, so the row prints counts only. */
const MIN_SAMPLE = 20;
/** A stitch-rate move smaller than this is noise, not a warning. */
const STITCH_ALERT_POINTS = 2;
const DAY_MS = 24 * 60 * 60 * 1000;

const HATCH_STYLE: React.CSSProperties = {
  backgroundImage:
    "repeating-linear-gradient(45deg, hsl(var(--muted-foreground) / 0.35) 0, hsl(var(--muted-foreground) / 0.35) 2px, transparent 2px, transparent 6px)",
};

interface TerminalStepDistributionProps {
  days: number;
  fromDate: string;
  toDate: string;
  rangeActive: boolean;
}

async function fetchTerminalSteps(queryString: string): Promise<AdminOnboardingTerminalStepsResponse> {
  const response = await fetch(
    resolveApiUrl(`/api/admin/analytics/onboarding-terminal-steps?${queryString}`),
    { credentials: "include" }
  );
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(body || `HTTP ${response.status}`);
  }
  return response.json();
}

function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export default function TerminalStepDistribution({
  days,
  fromDate,
  toDate,
  rangeActive,
}: TerminalStepDistributionProps) {
  const queryString = rangeActive ? `from=${fromDate}&to=${toDate}` : `days=${days}`;
  const windowLabel = rangeActive ? `${fromDate} 至 ${toDate}` : `近 ${days} 天`;

  const { data, isLoading, isError, error, refetch } = useQuery<AdminOnboardingTerminalStepsResponse>({
    queryKey: [`/api/admin/analytics/onboarding-terminal-steps?${queryString}`],
    queryFn: () => fetchTerminalSteps(queryString),
    retry: 2,
  });

  // The current period is the only honest baseline for the stitch delta, and it
  // is only known once the main response lands (it carries the resolved window).
  const since = data?.since;
  const until = data?.until ?? null;
  const previousQueryString = (() => {
    if (!since) return null;
    const from = new Date(since).getTime();
    // A relative window is exactly `days` long by definition, so the previous
    // window ends where this one starts. `Date.now()` here made the query key
    // move on every render: the clock advances, the key changes, the fetch
    // restarts, and the drop alert flickers instead of settling.
    const span = until ? new Date(until).getTime() - from : days * DAY_MS;
    if (!Number.isFinite(span) || span <= 0) return null;
    return `from=${new Date(from - span).toISOString()}&to=${since}`;
  })();

  const { data: previous } = useQuery<AdminOnboardingTerminalStepsResponse>({
    queryKey: [`/api/admin/analytics/onboarding-terminal-steps?${previousQueryString ?? "previous"}`],
    queryFn: () => fetchTerminalSteps(previousQueryString as string),
    enabled: Boolean(previousQueryString),
    retry: 1,
  });

  if (isError) {
    return (
      <Card data-testid="card-terminal-steps">
        <CardContent className="pt-6">
          <AdminQueryError
            title="终端步骤分布加载失败"
            error={error as Error}
            onRetry={() => refetch()}
          />
        </CardContent>
      </Card>
    );
  }

  if (isLoading || !data) {
    return (
      <Card data-testid="card-terminal-steps">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">终端步骤分布</CardTitle>
          <CardDescription className="text-xs">正在统计每个会话最后停在哪一步…</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-7 w-full" />
          ))}
        </CardContent>
      </Card>
    );
  }

  const steps = data.steps ?? [];
  const maxTotal = steps.reduce((max, step) => Math.max(max, step.total), 0);
  const stitchRate = data.stitch?.stitchRate ?? 0;
  const anonymousSessions = data.stitch?.anonymousSessions ?? 0;

  const previousRate = previous?.stitch?.stitchRate ?? null;
  const previousAnonymous = previous?.stitch?.anonymousSessions ?? 0;
  const deltaPoints =
    previousRate !== null && anonymousSessions >= MIN_SAMPLE && previousAnonymous >= MIN_SAMPLE
      ? (stitchRate - previousRate) * 100
      : null;
  const showDropAlert = deltaPoints !== null && deltaPoints <= -STITCH_ALERT_POINTS;

  return (
    <Card data-testid="card-terminal-steps">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-sm font-medium">终端步骤分布</CardTitle>
          <span className="text-xs tabular-nums text-muted-foreground">
            {windowLabel} · 共 {data.totalSessions} 个会话
          </span>
        </div>
        <CardDescription className="text-xs">
          分母：已进入 onboarding 的会话 · 不含打开小程序但未进入的人（当前无法观测）
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm bg-primary" />
            可触达
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="h-2.5 w-4 rounded-sm border border-dashed border-muted-foreground/60"
              style={HATCH_STYLE}
            />
            不可触达（匿名，无法定向触达）
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-sm bg-primary/30" />
            进行中 · 未知（未到终态，不算流失）
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums" data-testid="text-stitch-rate">
            关联率 {anonymousSessions > 0 ? formatPercent(stitchRate) : '本期无匿名样本'}
            {deltaPoints !== null && Math.abs(deltaPoints) >= 0.1 && (
              <span
                className={
                  deltaPoints < 0
                    ? 'inline-flex items-center gap-0.5 text-amber-600'
                    : 'inline-flex items-center gap-0.5 text-emerald-600'
                }
              >
                {deltaPoints < 0 ? (
                  <ArrowDownRight className="h-3 w-3" />
                ) : (
                  <ArrowUpRight className="h-3 w-3" />
                )}
                {Math.abs(deltaPoints).toFixed(1)}pt
              </span>
            )}
          </span>
        </div>

        {showDropAlert && deltaPoints !== null && (
          <Alert data-testid="alert-stitch-drop">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="text-xs">
              关联率较上一周期下降 {Math.abs(deltaPoints).toFixed(1)}pt（
              {formatPercent(stitchRate)} ← {formatPercent(previousRate as number)}），「不可触达」可能被低估。
            </AlertDescription>
          </Alert>
        )}

        {steps.length === 0 || data.totalSessions === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">本期没有进入 onboarding 的会话</p>
        ) : (
          <div className="space-y-3">
            {steps.map((step) => {
              const share = maxTotal > 0 ? (step.total / maxTotal) * 100 : 0;
              const reachableShare = step.total > 0 ? (step.reachable / step.total) * 100 : 0;
              const inProgressShare = step.total > 0 ? (step.inProgress / step.total) * 100 : 0;
              const unreachableShare = step.total > 0 ? (step.unreachable / step.total) * 100 : 0;
              const lowSample = step.total < MIN_SAMPLE;

              return (
                <div
                  key={step.step}
                  className="flex items-center gap-3"
                  data-testid={`terminal-step-${step.step}`}
                  role="group"
                  aria-label={`${getOnboardingStepLabel(step.step)}：共 ${step.total} 个会话，可触达 ${step.reachable}，不可触达 ${step.unreachable}，进行中 ${step.inProgress}`}
                >
                  <span className="w-20 shrink-0 truncate text-xs text-muted-foreground">
                    {getOnboardingStepLabel(step.step)}
                  </span>

                  <div className="relative h-7 flex-1 overflow-hidden rounded bg-muted/30">
                    {lowSample ? (
                      <span className="absolute inset-0 flex items-center justify-center text-[11px] text-muted-foreground">
                        样本不足
                      </span>
                    ) : (
                      <div className="flex h-full" style={{ width: `${share}%` }}>
                        {reachableShare > 0 && (
                          <div className="h-full bg-primary" style={{ width: `${reachableShare}%` }} />
                        )}
                        {unreachableShare > 0 && (
                          <div
                            className="h-full border border-dashed border-muted-foreground/60"
                            style={{ width: `${unreachableShare}%`, ...HATCH_STYLE }}
                          />
                        )}
                        {inProgressShare > 0 && (
                          <div
                            className="h-full rounded-r-sm bg-primary/30"
                            style={{ width: `${inProgressShare}%` }}
                          />
                        )}
                      </div>
                    )}
                  </div>

                  <span className="w-36 shrink-0 text-right text-xs tabular-nums text-muted-foreground">
                    <span className="font-medium text-foreground">{step.total}</span>
                    {' · '}
                    {step.reachable}/{step.unreachable}/{step.inProgress}
                  </span>

                  {!rangeActive && (
                    <Link
                      href={`/admin/users?status=stuck&terminalStep=${step.step}&within=${days}`}
                      className="inline-flex shrink-0 items-center gap-0.5 text-xs text-primary hover:underline"
                      data-testid={`link-terminal-step-${step.step}`}
                    >
                      查看名单
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <p className="text-[11px] text-muted-foreground">
          数字依次为 共 N · 可触达 / 不可触达 / 进行中；行序与漏斗一致，不按人数排序。
          {rangeActive && " 名单按天窗口统计，自定义区间不提供跳转。"}
        </p>
      </CardContent>
    </Card>
  );
}
