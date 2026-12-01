import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { AdminStalledUsersResponse } from "@shared/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import AdminQueryError from "@/components/admin/AdminQueryError";
import { getOnboardingStepLabel } from "@/lib/onboardingStepLabels";
import { resolveApiUrl } from "@/lib/queryClient";

const STALLED_PAGE_SIZE = 20;

interface StalledUsersTableProps {
  /** Window the funnel card is showing — the two surfaces must agree. */
  days: number;
  /** Optional terminal-step drill-down from the distribution card. */
  terminalStep?: string;
  /** Clearing the drill-down filter, so an empty result is recoverable. */
  onClearStep?: () => void;
  onOpenUser: (userId: string) => void;
}

async function fetchStalledUsers(queryString: string): Promise<AdminStalledUsersResponse> {
  const response = await fetch(resolveApiUrl(`/api/admin/users/stalled?${queryString}`), {
    credentials: "include",
  });
  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(body || `HTTP ${response.status}`);
  }
  return response.json();
}

function formatStalledDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${month}-${day}`;
}

export default function StalledUsersTable({ days, terminalStep, onClearStep, onOpenUser }: StalledUsersTableProps) {
  const [page, setPage] = useState(1);

  // A new window or a new drill-down is a different queue; keeping the page
  // number would land the operator on page 4 of a three-row list.
  useEffect(() => {
    setPage(1);
  }, [days, terminalStep]);

  const queryString = [
    `days=${days}`,
    `page=${page}`,
    `limit=${STALLED_PAGE_SIZE}`,
    terminalStep ? `terminalStep=${terminalStep}` : null,
  ]
    .filter(Boolean)
    .join("&");

  const { data, isLoading, isError, error, refetch } = useQuery<AdminStalledUsersResponse>({
    queryKey: [`/api/admin/users/stalled?${queryString}`],
    queryFn: () => fetchStalledUsers(queryString),
    // Paging keeps the last page on screen (and the real total with it) instead
    // of flashing skeletons over an impossible 「共 0 人 · 第 2/1 页」.
    placeholderData: keepPreviousData,
    retry: 2,
  });

  const users = data?.users ?? [];
  const total = data?.pagination.total ?? 0;
  const totalPages = Math.max(1, data?.pagination.totalPages ?? 1);
  const overWindowCount = data?.overWindowCount ?? 0;

  return (
    <Card data-testid="card-stalled-users">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <CardTitle className="text-sm font-medium">
            {terminalStep ? `${getOnboardingStepLabel(terminalStep)} · 滞留用户` : '滞留用户'}
          </CardTitle>
          <span className="text-xs tabular-nums text-muted-foreground">
            共 {total} 人 · 第 {page}/{totalPages} 页
          </span>
        </div>
        <CardDescription className="text-xs">
          仅列出已登录、可触达的用户；按可补救度排序（信息类缺失优先，其次资料确认，最后自助步骤），同组内最近活跃优先。
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        {isError ? (
          <AdminQueryError
            title="滞留用户加载失败"
            error={error as Error}
            onRetry={() => refetch()}
          />
        ) : isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-10 w-full" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <div
            className="flex flex-col items-center gap-2 py-8 text-center text-sm text-muted-foreground"
            data-testid="text-stalled-empty"
          >
            <span>
              {terminalStep
                ? `这个停点近 ${days} 天没有滞留用户。`
                : `近 ${days} 天没有滞留用户，换个时间窗试试`}
            </span>
            {terminalStep && onClearStep && (
              <Button
                variant="ghost"
                size="sm"
                className="h-auto p-0 text-xs underline underline-offset-2 hover:bg-transparent"
                onClick={onClearStep}
                data-testid="button-clear-terminal-step"
              >
                清除停点筛选，看全部
              </Button>
            )}
          </div>
        ) : (
          <div className="rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>用户</TableHead>
                  <TableHead className="w-28">停在哪一步</TableHead>
                  <TableHead className="w-24 text-right">停了多久</TableHead>
                  <TableHead>还差什么</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {users.map((user) => (
                  <TableRow
                    key={user.id}
                    className="cursor-pointer"
                    onClick={() => onOpenUser(user.id)}
                    data-testid={`stalled-user-${user.id}`}
                  >
                    <TableCell className="max-w-0">
                      <div className="flex flex-col gap-0.5">
                        <span className="truncate text-sm font-medium">
                          {user.displayName || user.phone || "未命名用户"}
                        </span>
                        <span className="flex items-center gap-2 text-xs tabular-nums text-muted-foreground">
                          {user.displayName && user.phone ? user.phone : null}
                          {user.hasPaid && (
                            <Badge variant="secondary" className="h-4 px-1 text-[10px]">
                              已支付
                            </Badge>
                          )}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-muted-foreground">
                        {getOnboardingStepLabel(user.terminalStep)}
                      </span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm tabular-nums">{user.stalledDays} 天</span>
                        <span className="text-[11px] tabular-nums text-muted-foreground">
                          {formatStalledDate(user.stalledSince)}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span
                        className="block truncate text-xs text-muted-foreground"
                        title={user.missingFields.join("、")}
                      >
                        {user.missingFields.length > 0 ? user.missingFields.join("、") : "—"}
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {!isLoading && !isError && users.length > 0 && (
          <div className="flex items-center justify-between">
            <p className="text-xs tabular-nums text-muted-foreground">
              共 {total} 人 · 第 {page}/{totalPages} 页
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                data-testid="button-stalled-prev-page"
              >
                <ChevronLeft className="mr-1 h-4 w-4" />
                上一页
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
                data-testid="button-stalled-next-page"
              >
                下一页
                <ChevronRight className="ml-1 h-4 w-4" />
              </Button>
            </div>
          </div>
        )}

        {overWindowCount > 0 && (
          <p className="text-[11px] text-muted-foreground" data-testid="text-stalled-over-window">
            另有 {overWindowCount} 人停留超过 {days} 天，仅计入统计，不进入名单
          </p>
        )}
      </CardContent>
    </Card>
  );
}
