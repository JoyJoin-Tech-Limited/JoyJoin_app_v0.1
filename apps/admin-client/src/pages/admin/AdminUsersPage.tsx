import { useState, useEffect, useCallback } from "react";
import { keepPreviousData, useQuery, useMutation } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/ui/use-toast";
import {
  Search,
  UserX,
  UserCheck,
  Trash2,
  Crown,
  Filter,
  X,
  Download,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { exportAdminUsersCsv } from "@/lib/adminUserCsvExport";
import { AdminUserStarRating } from "@/components/admin/AdminUserStarRating";
import AdminQueryError from "@/components/admin/AdminQueryError";
import { AdminUserDetailSheet } from "./AdminUserDetailSheet";
import { apiRequest, queryClient, resolveApiUrl } from "@/lib/queryClient";
import { useAuth } from "@/hooks/auth/useAuth";
import { Link, useLocation } from "wouter";
import { ONBOARDING_STEP_ORDER, getOnboardingStepLabel } from "@/lib/onboardingStepLabels";
import StalledUsersTable from "@/pages/admin/StalledUsersTable";
import { getCanonicalDisplayName, getGenderDisplay } from "@/lib/userFieldMappings";
import { fmtDate } from "@/lib/dateUtils";
import { useUrlFilters } from "@/lib/useUrlFilters";
import { useScrollRestoration } from "@/lib/useScrollRestoration";
import { CURRENT_CITY_OPTIONS } from "@shared/constants";
import type { AdminUser, UserDetail } from "./types";
import { getArchetypeBadgeStyle, getStuckStatus } from "./adminUserBadges";

// fix the filter white screen
const ALL_FILTER_VALUE = "__all__";

/** Rows per page. Mirrors the audit-log page so the console has one rhythm. */
const USERS_PAGE_SIZE = 20;

/**
 * Hard ceiling for the CSV export. The server list endpoint has no export
 * route and no upper limit on `limit`, so the client must bound the request
 * itself; when the population is larger we export a documented prefix and say
 * so instead of silently shipping one page and calling it "all users".
 */
const EXPORT_MAX_ROWS = 5000;

/**
 * Filter keys this page owns in the query string.
 * `maxCompleteness` is a public deep-link contract (dashboard card + the
 * server-rendered console queue both link to `/admin/users?maxCompleteness=50`).
 */
const USER_FILTER_DEFAULTS: {
  status: string;
  city: string;
  archetype: string;
  maxCompleteness: string;
  page: string;
  /** Terminal-step drill-down from the 数据洞察 distribution card. */
  terminalStep: string;
  /** Window for the 卡壳 queue / 新注册 segment; mirrors the funnel window by default. */
  within: string;
  /** Empty = use the active segment's default order. */
  sort: string;
  /** Legacy `?status=banned` is normalised into this key. */
  accountStatus: string;
} = {
  status: "all",
  city: "",
  archetype: "",
  maxCompleteness: "",
  page: "1",
  terminalStep: "",
  within: "30",
  sort: "",
  accountStatus: "all",
};

type UserSegment = "all" | "new" | "tested_no_booking" | "attended" | "repeat";
type UserStatusFilter = UserSegment | "banned" | "stuck";
type UserSort =
  | "created_desc"
  | "created_asc"
  | "last_attended_desc"
  | "events_desc"
  | "last_login_desc";

/** Peer tabs. 卡壳 is deliberately not here — it uses a different CTE/denominator. */
const SEGMENT_TABS: ReadonlyArray<{ value: UserSegment; label: string; testId: string }> = [
  { value: "all", label: "全部", testId: "filter-all" },
  { value: "new", label: "新注册", testId: "filter-new" },
  { value: "tested_no_booking", label: "测完未报名", testId: "filter-tested-no-booking" },
  { value: "attended", label: "参加过活动", testId: "filter-attended" },
  { value: "repeat", label: "复购", testId: "filter-repeat" },
];

const SEGMENT_LABELS: Record<UserStatusFilter, string> = {
  all: "全部用户",
  new: "新注册",
  tested_no_booking: "测完未报名",
  attended: "参加过活动",
  repeat: "复购",
  banned: "已封禁",
  stuck: "卡壳用户",
};

const SORT_LABELS: Record<UserSort, string> = {
  created_desc: "注册时间 · 最新在前",
  created_asc: "注册时间 · 最早在前",
  last_attended_desc: "最近成局 · 最新在前",
  events_desc: "成局次数 · 最多在前",
  last_login_desc: "最近登录 · 最新在前",
};

const SEGMENT_DEFAULT_SORT: Record<UserSegment, UserSort> = {
  all: "created_desc",
  new: "created_desc",
  tested_no_booking: "created_desc",
  attended: "last_attended_desc",
  repeat: "events_desc",
};

const USER_STATUS_VALUES: readonly string[] = [
  "all",
  "new",
  "tested_no_booking",
  "attended",
  "repeat",
  "banned",
  "stuck",
];
const USER_SORT_VALUES: readonly string[] = [
  "created_desc",
  "created_asc",
  "last_attended_desc",
  "events_desc",
  "last_login_desc",
];

interface AdminUsersResponse {
  users: AdminUser[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  meta?: {
    segment: string;
    sort: string;
    segmentCounts: Record<UserSegment, number>;
    hiddenTestBots: number;
    hiddenAdmins: number;
    /** Share of the filtered population with a last-login timestamp in 30 days. */
    lastLoginCoverage30d?: number;
  };
}

export default function AdminUsersPage() {
  const [filters, setFilter, resetFilters] = useUrlFilters(USER_FILTER_DEFAULTS, {
    allowed: {
      status: USER_STATUS_VALUES,
      city: CURRENT_CITY_OPTIONS as readonly string[],
      maxCompleteness: ["35", "50", "75"],
      terminalStep: ONBOARDING_STEP_ORDER,
      within: ["7", "30", "90"],
      sort: USER_SORT_VALUES,
      accountStatus: ["all", "banned"],
    },
  });

  const rawStatus = filters.status as UserStatusFilter;
  const isStuckView = rawStatus === "stuck";
  // `?status=banned` is a legacy deep link: it now means 全部 + 已封禁 account filter.
  const filterStatus: UserStatusFilter = rawStatus === "banned" ? "all" : rawStatus;
  const segment: UserSegment = filterStatus === "stuck" ? "all" : filterStatus;
  const accountStatusFilter =
    filters.accountStatus === "banned" || rawStatus === "banned" ? "banned" : "all";
  const cityFilter = filters.city;
  const archetypeFilter = filters.archetype;
  const maxCompleteness = filters.maxCompleteness;
  const terminalStepFilter = filters.terminalStep;
  const parsedWithin = Number.parseInt(filters.within, 10);
  const withinDays = Number.isFinite(parsedWithin) && parsedWithin > 0 ? parsedWithin : 30;
  const parsedPage = Number.parseInt(filters.page, 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const effectiveSort: UserSort = (
    USER_SORT_VALUES.includes(filters.sort)
      ? filters.sort
      : SEGMENT_DEFAULT_SORT[segment]
  ) as UserSort;
  const activeSegmentLabel = SEGMENT_LABELS[filterStatus];

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearchQuery, setDebouncedSearchQuery] = useState("");
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const { user: authUser } = useAuth();
  const canMutate = authUser?.adminRole !== "viewer";
  const [showFilters, setShowFilters] = useState(false);
  const [showBanDialog, setShowBanDialog] = useState(false);
  const [banReason, setBanReason] = useState("");
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [isExporting, setIsExporting] = useState(false);

  // Entering through a deep link (?maxCompleteness=… / ?status=stuck) must
  // reveal the filter panel, otherwise the list looks filtered for no visible reason.
  useEffect(() => {
    if (maxCompleteness || isStuckView || accountStatusFilter === "banned") {
      setShowFilters(true);
    }
  }, [maxCompleteness, isStuckView, accountStatusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearchQuery(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  /** Changing a filter resets pagination — page 5 of a 1-page result is a blank table. */
  const setUserFilter = useCallback(
    (key: keyof typeof USER_FILTER_DEFAULTS, value: string) => {
      setFilter(key, value);
      // Each segment owns a default order. Switching tabs must not carry a
      // 复购 sort into 新注册, and a stuck drill-down must not keep a dead sort.
      if (key === "status") {
        setFilter("sort", "");
        setFilter("terminalStep", "");
      }
      if (key !== "page") setFilter("page", USER_FILTER_DEFAULTS.page);
    },
    [setFilter],
  );

  const buildUserQuery = useCallback(
    (pageArg: number, limitArg: number) => {
      const params = new URLSearchParams();
      if (debouncedSearchQuery) params.append("search", debouncedSearchQuery);
      params.append("status", isStuckView ? "stuck" : segment);
      if (accountStatusFilter === "banned") params.append("accountStatus", "banned");
      if (filters.sort) params.append("sort", filters.sort);
      // The window drives both 新注册 and the 新注册 tab count; send it on
      // every request so counts and rows share one denominator.
      params.append("within", String(withinDays));
      if (cityFilter) params.append("city", cityFilter);
      if (archetypeFilter) params.append("archetype", archetypeFilter);
      if (maxCompleteness) params.append("maxCompleteness", maxCompleteness);
      params.append("page", String(pageArg));
      params.append("limit", String(limitArg));
      return params;
    },
    [
      debouncedSearchQuery,
      isStuckView,
      segment,
      accountStatusFilter,
      filters.sort,
      withinDays,
      cityFilter,
      archetypeFilter,
      maxCompleteness,
    ],
  );

  const {
    data,
    isLoading,
    isPlaceholderData,
    isError,
    error,
    refetch,
  } = useQuery<AdminUsersResponse>({
    queryKey: [
      "/api/admin/users",
      {
        status: isStuckView ? "stuck" : segment,
        accountStatus: accountStatusFilter,
        sort: effectiveSort,
        city: cityFilter,
        archetype: archetypeFilter,
        maxCompleteness,
        within: withinDays,
        page,
        limit: USERS_PAGE_SIZE,
        search: debouncedSearchQuery,
      },
    ],
    enabled: !isStuckView,
    // Keep the previous page on screen while the next one loads (page flips used
    // to blank the whole grid behind a skeleton).
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const params = buildUserQuery(page, USERS_PAGE_SIZE);
      const response = await fetch(resolveApiUrl(`/api/admin/users?${params}`), {
        credentials: "include",
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      const users: AdminUser[] = payload.users || [];
      return {
        users,
        pagination: payload.pagination ?? {
          page,
          limit: USERS_PAGE_SIZE,
          total: users.length,
          totalPages: 1,
        },
        meta: payload.meta,
      };
    },
    retry: 2,
  });

  const users = data?.users ?? [];
  const pagination = data?.pagination;
  const total = pagination?.total ?? users.length;
  const totalPages = Math.max(1, pagination?.totalPages ?? Math.ceil(total / USERS_PAGE_SIZE));
  const segmentCounts = data?.meta?.segmentCounts;
  const hiddenTestBots = data?.meta?.hiddenTestBots ?? 0;
  const hiddenAdmins = data?.meta?.hiddenAdmins ?? 0;

  // 最近登录 is a Phase 2 fact: legacy users have no timestamp, so the sort is
  // only offered once at least 60% of the filtered population has one. The
  // server enforces the same gate and reports the sort it actually applied.
  const lastLoginCoverage = data?.meta?.lastLoginCoverage30d ?? 0;
  const lastLoginSortAvailable = lastLoginCoverage >= 0.6;
  const sortOptions = lastLoginSortAvailable
    ? USER_SORT_VALUES
    : USER_SORT_VALUES.filter((value) => value !== "last_login_desc");
  const metaSort = data?.meta?.sort;
  const displayedSort: UserSort = USER_SORT_VALUES.includes(metaSort ?? "")
    ? (metaSort as UserSort)
    : effectiveSort;

  // Remember where the operator was in the list across tab navigation.
  useScrollRestoration(undefined, { ready: !isLoading });

  const {
    data: userDetail,
    isLoading: isLoadingDetail,
    isError: isDetailError,
    error: detailError,
    refetch: refetchDetail,
  } = useQuery<UserDetail>({
    queryKey: ["/api/admin/users", selectedUser, "detail"],
    queryFn: async () => {
      const response = await fetch(`/api/admin/users/${selectedUser}/detail`, { credentials: "include" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    },
    enabled: !!selectedUser,
  });

  const banMutation = useMutation({
    mutationFn: async ({ userId, reason }: { userId: string; reason: string }) => {
      try {
        const res = await fetch(`/api/admin/users/${userId}/ban`, {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason }),
        });
        if (!res.ok) {
          const err = await res.json().catch(() => ({ message: `HTTP ${res.status}` }));
          throw new Error(err.message || `Failed to ban user: ${res.status}`);
        }
        return res.json();
      } catch (err) {
        throw err;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      setShowBanDialog(false);
      setBanReason("");
      setSelectedUser(null);
    },
    onError: (error: any) => {
      toast({
        title: "封禁失败",
        description: error.message || "无法封禁用户，请重试",
        variant: "destructive",
      });
    },
  });

  const unbanMutation = useMutation({
    mutationFn: async (userId: string) => {
      const res = await apiRequest("PATCH", `/api/admin/users/${userId}/unban`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      setSelectedUser(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (userId: string) =>
      fetch(`/api/admin/users/${userId}/data`, {
        method: "DELETE",
        credentials: "include",
      }).then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({ message: `HTTP ${res.status}` }));
          throw new Error(err.message || `Failed to delete user data: ${res.status}`);
        }
        return res.json();
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      setShowDeleteDialog(false);
      setSelectedUser(null);
      toast({
        title: "用户数据已删除",
        description: "该用户的所有数据已从数据库清除",
      });
    },
    onError: (error: any) => {
      toast({
        title: "删除失败",
        description: error.message || "无法删除用户数据，请重试",
        variant: "destructive",
      });
    },
  });

  const clearFilters = () => {
    resetFilters();
  };

  const hasActiveFilters = Boolean(
    cityFilter || archetypeFilter || maxCompleteness || accountStatusFilter === "banned",
  );

  /**
   * Export every row that matches the active filters — not the page on screen.
   *
   * There is no server export endpoint for users, and the list route slices
   * `limit`/`page` out of a full in-memory scan, so we re-request the whole
   * filtered set in one call, bounded by EXPORT_MAX_ROWS. If the population is
   * larger we export the documented prefix and tell the operator exactly how
   * many rows they got out of how many.
   */
  const handleExportCsv = async () => {
    setIsExporting(true);
    const exportCount = Math.min(
      Math.max(total, USERS_PAGE_SIZE),
      EXPORT_MAX_ROWS,
    );
    try {
      const params = buildUserQuery(1, exportCount);
      const response = await fetch(resolveApiUrl(`/api/admin/users?${params}`), {
        credentials: "include",
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const payload = await response.json();
      const exportRows: AdminUser[] = payload.users || [];
      const exportTotal: number = payload.pagination?.total ?? exportRows.length;

      if (exportRows.length === 0) {
        toast({ title: "没有可导出的用户", description: "当前筛选条件下没有匹配的用户。" });
        return;
      }

      // The filename carries the same scope sentence as the toast. A file called
      // `用户管理-2026-10-23.csv` cannot tell the operator, a week later and out
      // of toast context, which segment it holds or whether it is everyone.
      const truncated = exportTotal > exportRows.length;
      const scope = truncated
        ? `前${exportRows.length}人-共${exportTotal}人`
        : `全部${exportRows.length}人`;
      exportAdminUsersCsv(exportRows, {
        filenameHint: `${activeSegmentLabel}-${scope}`,
      });

      toast({
        title: truncated ? "已导出部分用户" : "已导出全部用户",
        description: truncated
          ? `${activeSegmentLabel}：已导出前 ${exportRows.length} 条，共 ${exportTotal} 人。请缩小筛选范围后分批导出。`
          : `${activeSegmentLabel}：已导出 ${exportRows.length} 人。`,
      });
    } catch (err) {
      toast({
        title: "导出失败",
        description: err instanceof Error ? err.message : "无法导出用户列表，请重试",
        variant: "destructive",
      });
    } finally {
      setIsExporting(false);
    }
  };

  /**
   * One segment fact per card. `null` facts must never render as 0 — a missing
   * value is 未知, not "never happened".
   */
  const getSegmentFact = (
    user: AdminUser,
  ): { label: string; value: string; hasDate: boolean } | null => {
    const facts = user.segmentFacts;

    // When the list is ordered by 最近登录, that is the fact the operator is
    // scanning for. Keep a 成局 count beside it because the same cards can be
    // sorted this way inside the 复购 / 参加过活动 tabs.
    if (displayedSort === "last_login_desc") {
      const lastLogin = user.lastLoginAt;
      const eventCount = facts?.completedEventCount ?? 0;
      return {
        label: "最近登录",
        value: lastLogin
          ? `${fmtDate(lastLogin)}${eventCount > 0 ? ` · 成局 ${eventCount} 场` : ""}`
          : "未知",
        hasDate: Boolean(lastLogin),
      };
    }

    if (segment === "new") {
      const created = user.createdAt ? new Date(user.createdAt) : null;
      const day = created
        ? Math.max(1, Math.floor((Date.now() - created.getTime()) / 86_400_000) + 1)
        : null;
      return {
        label: "注册",
        value: `${day ? `第 ${day} 天` : "时间未知"} · ${facts?.hasEventBooking ? "已报名" : "尚未报名"}`,
        hasDate: false,
      };
    }
    if (segment === "tested_no_booking") {
      const completed = facts?.personalityTestCompletedAt;
      return {
        label: "测评",
        value: `完成 ${completed ? fmtDate(completed) : "时间未知"} · 未报名`,
        hasDate: Boolean(completed),
      };
    }
    if (segment === "attended" || segment === "repeat") {
      const count = facts?.completedEventCount ?? 0;
      const last = facts?.lastCompletedEventAt;
      return {
        label: "成局",
        value: `${count} 场${last ? ` · 最近 ${fmtDate(last)}` : ""}`,
        hasDate: Boolean(last),
      };
    }
    if ((facts?.completedEventCount ?? 0) > 0) {
      return { label: "成局", value: `${facts?.completedEventCount} 场`, hasDate: false };
    }
    return null;
  };

  const emptyState = (() => {
    if (searchQuery) {
      return {
        title: "未找到匹配的用户",
        description: "换个关键词，或清除搜索查看全部用户。",
        action: (
          <Button variant="outline" size="sm" onClick={() => setSearchQuery("")}>
            清除搜索
          </Button>
        ),
      };
    }
    switch (segment) {
      case "new":
        return {
          title: "这个时间窗口还没有新注册",
          description: `近 ${withinDays} 天没有新用户。可以把窗口放宽到 90 天。`,
          action:
            withinDays < 90 ? (
              <Button variant="outline" size="sm" onClick={() => setUserFilter("within", "90")}>
                查看近 90 天
              </Button>
            ) : null,
        };
      case "tested_no_booking":
        return {
          title: "没有测完未报名的用户",
          description: "完成测评的用户都已经报过名，或还没有人完成测评。",
          action: (
            <Button variant="outline" size="sm" onClick={() => setUserFilter("status", "all")}>
              查看全部用户
            </Button>
          ),
        };
      case "attended":
        return {
          title: "还没有用户成局",
          description: "活动池完成排桌后，成局用户会出现在这里。",
          action: (
            <Button variant="outline" size="sm" onClick={() => setLocation("/admin/event-pools")}>
              去活动池管理
            </Button>
          ),
        };
      case "repeat":
        return {
          title: "还没有复购用户",
          description: "成局满 2 场的用户会进入这里。",
          action: (
            <Button variant="outline" size="sm" onClick={() => setUserFilter("status", "attended")}>
              查看参加过活动的用户
            </Button>
          ),
        };
      default:
        return {
          title: "暂无用户",
          description: "当前条件下没有可展示的用户。",
          action: null,
        };
    }
  })();

  return (
    <div className="p-8 space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">用户管理</h1>
          <p className="text-muted-foreground mt-1">查看和管理所有用户账户</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleExportCsv}
          disabled={isExporting || isLoading || total === 0}
          data-testid="button-export-users-csv"
        >
          <Download className="h-4 w-4 mr-2" />
          {isExporting ? "导出中…" : "导出当前结果"}
        </Button>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="搜索用户（姓名、邮箱、手机号）"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
              data-testid="input-search-users"
            />
          </div>
          <Button
            variant={showFilters ? "secondary" : "outline"}
            size="default"
            onClick={() => setShowFilters(!showFilters)}
            data-testid="button-toggle-filters"
          >
            <Filter className="h-4 w-4 mr-2" />
            筛选
            {hasActiveFilters && (
              <Badge
                variant="default"
                className="ml-2 h-5 w-5 p-0 flex items-center justify-center text-xs"
              >
                !
              </Badge>
            )}
          </Button>
        </div>

        {/* Segment tabs and the 卡壳 entry deliberately sit on their own row.
            卡壳 is a distinct support queue with a different denominator, so it
            is styled as a text entry, not a peer tab. */}
        <div className="flex items-center justify-between gap-3 border-b pb-2">
          <div className="relative min-w-0 flex-1">
            <div className="overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <Tabs
              value={isStuckView ? "" : filterStatus}
              onValueChange={(v) => setUserFilter("status", v)}
            >
              <TabsList className="h-9 w-max min-w-full justify-start">
                {SEGMENT_TABS.map((tab) => {
                  const count = segmentCounts?.[tab.value];
                  return (
                    <TabsTrigger key={tab.value} value={tab.value} data-testid={tab.testId}>
                      <span>{tab.label}</span>
                      {typeof count === "number" && !isStuckView && (
                        <span className="ml-1 text-xs tabular-nums text-muted-foreground">
                          {count}
                        </span>
                      )}
                    </TabsTrigger>
                  );
                })}
              </TabsList>
            </Tabs>
            </div>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-0 w-8 bg-gradient-to-r from-background to-transparent lg:hidden"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-background to-transparent lg:hidden"
            />
          </div>
          <button
            type="button"
            onClick={() => setUserFilter("status", "stuck")}
            aria-current={isStuckView ? "page" : undefined}
            className={
              isStuckView
                ? "inline-flex shrink-0 items-center gap-1 rounded-md bg-secondary px-2 py-1.5 text-sm font-medium text-secondary-foreground"
                : "inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            }
            data-testid="entry-stuck-users"
          >
            卡壳用户
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {showFilters && (
          <Card className="p-4">
            <div className="flex flex-wrap gap-4 items-end">
              {!isStuckView && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-muted-foreground">城市</label>
                  <Select
                    value={cityFilter || ALL_FILTER_VALUE}
                    onValueChange={(value) => setUserFilter("city", value === ALL_FILTER_VALUE ? "" : value)}
                  >
                    <SelectTrigger className="w-32" data-testid="select-city-filter">
                      <SelectValue placeholder="全部城市" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_FILTER_VALUE}>全部城市</SelectItem>
                      {CURRENT_CITY_OPTIONS.map((city) => (
                        <SelectItem key={city} value={city}>{city}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {!isStuckView && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-muted-foreground">资料完整度</label>
                  <Select
                    value={maxCompleteness || ALL_FILTER_VALUE}
                    onValueChange={(value) => setUserFilter("maxCompleteness", value === ALL_FILTER_VALUE ? "" : value)}
                  >
                    <SelectTrigger className="w-36" data-testid="select-completeness-filter">
                      <SelectValue placeholder="不限" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_FILTER_VALUE}>不限</SelectItem>
                      <SelectItem value="35">薄弱 (&lt;35%)</SelectItem>
                      <SelectItem value="50">待提升 (&lt;50%)</SelectItem>
                      <SelectItem value="75">一般 (&lt;75%)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {!isStuckView && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-muted-foreground">账号状态</label>
                  <Select
                    value={accountStatusFilter}
                    onValueChange={(value) =>
                      setUserFilter("accountStatus", value === "all" ? "" : value)
                    }
                  >
                    <SelectTrigger className="w-32" data-testid="select-account-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">全部</SelectItem>
                      <SelectItem value="banned">仅已封禁</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {isStuckView && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-muted-foreground">时间窗口</label>
                  <Select
                    value={String(withinDays)}
                    onValueChange={(value) => setUserFilter("within", value)}
                  >
                    <SelectTrigger className="w-32" data-testid="select-stuck-window">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="7">近 7 天</SelectItem>
                      <SelectItem value="30">近 30 天</SelectItem>
                      <SelectItem value="90">近 90 天</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              {isStuckView && (
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs text-muted-foreground">停在哪一步</label>
                  <Select
                    value={terminalStepFilter || ALL_FILTER_VALUE}
                    onValueChange={(value) => setUserFilter("terminalStep", value === ALL_FILTER_VALUE ? "" : value)}
                  >
                    <SelectTrigger className="w-36" data-testid="select-terminal-step-filter">
                      <SelectValue placeholder="全部停点" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value={ALL_FILTER_VALUE}>全部停点</SelectItem>
                      {ONBOARDING_STEP_ORDER.map((step) => (
                        <SelectItem key={step} value={step}>{getOnboardingStepLabel(step)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {(hasActiveFilters || (isStuckView && terminalStepFilter)) && (
                <Button variant="ghost" size="sm" onClick={clearFilters} data-testid="button-clear-filters">
                  <X className="h-4 w-4 mr-1" />
                  清除筛选
                </Button>
              )}
            </div>
          </Card>
        )}
      </div>

      {/* The page-sample funnel used to sit here. It counted only the current
          page while the total beside it counted the population, and the real
          distribution now lives on 数据洞察 where the denominator can be whole. */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/30 px-3 py-2"
        data-testid="user-result-bar"
      >
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium">{activeSegmentLabel}</span>
          <span className="text-muted-foreground">·</span>
          <span className="text-muted-foreground">
            {isStuckView ? `近 ${withinDays} 天` : `共 ${total} 人`}
          </span>
          <span className="text-muted-foreground">·</span>
          <span className="text-xs text-muted-foreground">
            {isStuckView ? "按可补救度排序，不可更改" : SORT_LABELS[displayedSort]}
          </span>

          {filterStatus === "new" && (
            <Select value={String(withinDays)} onValueChange={(v) => setUserFilter("within", v)}>
              <SelectTrigger className="h-7 w-[104px] text-xs" data-testid="select-new-window">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">近 7 天</SelectItem>
                <SelectItem value="30">近 30 天</SelectItem>
                <SelectItem value="90">近 90 天</SelectItem>
              </SelectContent>
            </Select>
          )}

          {accountStatusFilter === "banned" && (
            <button
              type="button"
              onClick={() => setUserFilter("accountStatus", "")}
              className="inline-flex items-center gap-1 rounded-full border bg-muted/40 px-2 py-1 text-xs text-foreground transition-colors hover:bg-muted"
              aria-label="清除账号状态筛选：仅已封禁"
              data-testid="chip-account-status"
            >
              仅已封禁
              <X className="h-3 w-3" />
            </button>
          )}

          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="inline-flex items-center gap-1 rounded-full border bg-muted/40 px-2 py-1 text-xs text-foreground transition-colors hover:bg-muted"
              aria-label={`清除搜索：${searchQuery}`}
              data-testid="chip-user-search"
            >
              搜索：{searchQuery}
              <X className="h-3 w-3" />
            </button>
          )}
        </div>

        {!isStuckView && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">排序</span>
            <Select value={displayedSort} onValueChange={(v) => setUserFilter("sort", v)}>
              <SelectTrigger className="h-8 w-[190px] text-xs" data-testid="select-user-sort">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {sortOptions.map((value) => (
                  <SelectItem key={value} value={value}>
                    {SORT_LABELS[value as UserSort]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        {!isStuckView && (
          <span data-testid="text-hidden-users">
            {hiddenTestBots > 0 || hiddenAdmins > 0
              ? `已隐藏 ${hiddenTestBots} 个测试号 · ${hiddenAdmins} 个管理员`
              : "不含测试号与管理员账号"}
          </span>
        )}
        <span data-testid="text-terminal-steps-link">
          {authUser?.adminRole === "super_admin" || authUser?.role === "super_admin" ? (
            <Link href="/admin/insights?tab=funnel" className="text-primary hover:underline">
              终端步骤分布见数据洞察
            </Link>
          ) : (
            "终端步骤分布仅超级管理员可见"
          )}
        </span>
      </div>

      {filterStatus === "stuck" && terminalStepFilter && (
        <div className="mb-3 flex items-center gap-2 text-xs" data-testid="row-terminal-step-chip">
          <span className="text-muted-foreground">停点</span>
          <button
            type="button"
            onClick={() => setUserFilter("terminalStep", "")}
            className="inline-flex items-center gap-1 rounded-full border bg-muted/40 px-2 py-1 text-foreground transition-colors hover:bg-muted"
            aria-label={`清除停点筛选：${getOnboardingStepLabel(terminalStepFilter)}`}
            data-testid="chip-terminal-step"
          >
            {getOnboardingStepLabel(terminalStepFilter)}
            <X className="h-3 w-3" />
          </button>
        </div>
      )}

      {filterStatus === "stuck" ? (
        <StalledUsersTable
          days={withinDays}
          terminalStep={terminalStepFilter || undefined}
          onClearStep={() => setUserFilter("terminalStep", "")}
          onOpenUser={setSelectedUser}
        />
      ) : isError ? (
        <AdminQueryError
          title="加载用户失败"
          error={error}
          onRetry={() => {
            void refetch();
          }}
          className="py-12"
        />
      ) : isLoading ? (
        <div className="grid gap-4 grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardHeader className="space-y-2">
                <div className="h-4 bg-muted rounded w-3/4" />
                <div className="h-3 bg-muted rounded w-1/2" />
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="h-3 bg-muted rounded" />
                  <div className="h-3 bg-muted rounded w-5/6" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : users.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <div className="space-y-1">
              <p className="font-medium text-foreground">{emptyState.title}</p>
              <p className="text-sm text-muted-foreground">{emptyState.description}</p>
            </div>
            {emptyState.action}
          </CardContent>
        </Card>
      ) : (
        <div
          className={
            isPlaceholderData
              ? "grid gap-4 grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 opacity-60 transition-opacity"
              : "grid gap-4 grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 transition-opacity"
          }
          aria-busy={isPlaceholderData}
        >
          {users.map((user) => {
            const segmentFact = getSegmentFact(user);
            return (
            <Card
              key={user.id}
              className="cursor-pointer hover-elevate active-elevate-2 transition-all"
              onClick={() => setSelectedUser(user.id)}
              data-testid={`card-user-${user.id}`}
            >
              <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0 pb-3">
                <div className="flex-1 min-w-0">
                  <CardTitle className="text-lg flex items-center gap-2">
                    {getCanonicalDisplayName(user)}
                    {user.isAdmin && <Crown className="h-4 w-4 text-amber-500" />}
                  </CardTitle>
                  <p className="text-sm text-muted-foreground truncate">{user.email || user.phoneNumber}</p>
                </div>
                <div className="flex shrink-0 flex-col gap-1 items-end">
                  {user.profileCompleteness && <AdminUserStarRating rating={user.profileCompleteness.starRating} />}
                  {(() => {
                    const stuck = getStuckStatus(user);
                    return stuck.isStuck ? <Badge variant={stuck.variant} className="text-xs">{stuck.label}</Badge> : null;
                  })()}
                  {user.isBanned && <Badge variant="destructive">已封禁</Badge>}
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {user.currentCity && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">城市</span>
                    <span className="font-medium">{user.currentCity}</span>
                  </div>
                )}
                {user.gender && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">性别</span>
                    <span className="font-medium">{getGenderDisplay(user.gender)}</span>
                  </div>
                )}
                {user.archetype && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">原型</span>
                    {(() => {
                      const style = getArchetypeBadgeStyle(user.primaryArchetype || user.archetype);
                      return (
                        <Badge
                          variant="outline"
                          className="text-xs"
                          style={style ? {
                            backgroundColor: style.backgroundColor,
                            color: style.color,
                            borderColor: style.borderColor,
                          } : undefined}
                        >
                          {user.archetype}
                        </Badge>
                      );
                    })()}
                  </div>
                )}
                {user.profileCompleteness && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">资料完整度</span>
                    <Badge
                      variant={user.profileCompleteness.score < 50 ? "destructive" : user.profileCompleteness.score < 75 ? "secondary" : "default"}
                      className="text-xs"
                    >
                      {user.profileCompleteness.score}%
                    </Badge>
                  </div>
                )}
                {segmentFact && (
                  <div className="flex items-center justify-between rounded-md bg-muted/50 px-2 py-1.5">
                    <span className="text-xs text-muted-foreground">{segmentFact.label}</span>
                    <span className="text-sm font-medium tabular-nums">{segmentFact.value}</span>
                  </div>
                )}
                {!segmentFact?.hasDate && (
                  <div className="flex justify-between pt-2 border-t">
                    <span className="text-muted-foreground">注册时间</span>
                    <span className="text-xs">{fmtDate(user.createdAt)}</span>
                  </div>
                )}
              </CardContent>
            </Card>
            );
          })}
        </div>
      )}

      {/* Pagination — the list used to render exactly the server's default 50
          rows with no way to see (or even notice) the rest. */}
      {!isStuckView && !isLoading && users.length > 0 && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 border-t pt-4"
          data-testid="users-pagination"
        >
          <div className="flex items-baseline gap-2 text-sm text-muted-foreground">
            <span data-testid="text-users-pagination-summary">
              共 {total} 人 · 第 {page}/{totalPages} 页
            </span>
            {isPlaceholderData && (
              <span className="text-xs" data-testid="text-users-updating">
                更新中…
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1 || isPlaceholderData}
              onClick={() => setUserFilter("page", String(Math.max(1, page - 1)))}
              data-testid="button-users-prev-page"
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              上一页
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages || isPlaceholderData}
              onClick={() => setUserFilter("page", String(Math.min(totalPages, page + 1)))}
              data-testid="button-users-next-page"
            >
              下一页
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}

      <AdminUserDetailSheet
        selectedUser={selectedUser}
        onClose={() => setSelectedUser(null)}
        userDetail={userDetail}
        isLoadingDetail={isLoadingDetail}
        detailError={isDetailError ? detailError : undefined}
        onRetryDetail={() => {
          void refetchDetail();
        }}
        onBan={() => setShowBanDialog(true)}
        onUnban={() => {
          if (userDetail) unbanMutation.mutate(userDetail.user.id);
        }}
        onDelete={() => setShowDeleteDialog(true)}
        banPending={banMutation.isPending}
        unbanPending={unbanMutation.isPending}
        deletePending={deleteMutation.isPending}
        canMutate={canMutate}
      />

      <AlertDialog open={showBanDialog} onOpenChange={setShowBanDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <UserX className="h-5 w-5 text-destructive" />
              确认封禁用户
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3">
              {userDetail && (
                <>
                  <p>
                    你即将封禁用户 <strong>{userDetail.user.displayName || userDetail.user.wechatNickname || userDetail.user.phoneNumber}</strong>。
                    此操作将立即生效，该用户将无法登录、参加活动或接收匹配。
                  </p>
                  <div className="space-y-2">
                    <label className="text-sm font-medium">
                      封禁原因 <span className="text-destructive">*</span>
                    </label>
                    <Input
                      placeholder="请填写封禁原因（至少5个字符）"
                      value={banReason}
                      onChange={(e) => setBanReason(e.target.value)}
                      data-testid="input-ban-reason"
                    />
                    <p className="text-xs text-muted-foreground">
                      封禁原因将记录在审计日志中，供后续查阅。
                    </p>
                  </div>
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setBanReason("")}>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (userDetail && banReason.trim().length >= 5) {
                  banMutation.mutate({ userId: userDetail.user.id, reason: banReason.trim() });
                }
              }}
              disabled={banMutation.isPending || banReason.trim().length < 5}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-ban"
            >
              {banMutation.isPending ? "封禁中..." : "确认封禁"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-destructive" />
              确认删除用户数据
            </AlertDialogTitle>
            <AlertDialogDescription className="space-y-3">
              {userDetail && (
                <>
                  <p>
                    你即将永久删除用户 <strong>{userDetail.user.displayName || userDetail.user.wechatNickname || userDetail.user.phoneNumber}</strong> 的<strong>所有数据</strong>。
                  </p>
                  <p className="text-destructive font-medium">
                    此操作不可撤销！以下数据将被永久清除：
                  </p>
                  <ul className="text-sm list-disc pl-4 space-y-1">
                    <li>个人资料、职业信息、兴趣偏好</li>
                    <li>人格测试结果与性格原型</li>
                    <li>活动报名、参与记录、匹配历史</li>
                    <li>支付记录、订阅、优惠券</li>
                    <li>通知消息、聊天记录、连接关系</li>
                    <li>经验值、Joy币、等级数据</li>
                  </ul>
                </>
              )}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setShowDeleteDialog(false)}>取消</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (userDetail) {
                  deleteMutation.mutate(userDetail.user.id);
                }
              }}
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              data-testid="button-confirm-delete-user-data"
            >
              {deleteMutation.isPending ? "删除中..." : "确认永久删除"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
