/**
 * Page-level contract for 用户管理 (AdminUsersPage).
 *
 * The page used to have no test at all, so the 2026-12 audit fixes lived only
 * in the rendered UI: a cached pagination footer leaked into the 卡壳 queue, the
 * super_admin gate read `role` instead of `adminRole`, tab counts could drift
 * from the export denominator, and the server-applied sort was ignored in
 * favour of the local default. Each of those is a case below.
 *
 * The segmentation maths itself is covered server-side by
 * `adminUserSegmentation.test.ts`; this file only locks the page contract.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { AdminUser } from "../types";
import AdminUsersPage from "../AdminUsersPage";

const state = vi.hoisted(() => ({
  /** Seeded into the mocked `useUrlFilters` on mount, so each test starts deep-linked. */
  filterOverrides: {} as Record<string, string>,
  authUser: { id: "admin-1", isAdmin: true, adminRole: "super_admin" } as {
    id: string;
    isAdmin: boolean;
    adminRole: string;
  },
  exportSpy: vi.fn(),
}));

vi.mock("@/hooks/auth/useAuth", () => ({
  useAuth: () => ({ user: state.authUser, isLoading: false, isError: false }),
}));

vi.mock("wouter", async () => {
  const React = await import("react");
  return {
    Link: (props: { href: string; className?: string; children: ReactNode }) =>
      React.createElement(
        "a",
        { href: props.href, className: props.className },
        props.children,
      ),
    useLocation: () => ["/admin/users", vi.fn()],
  };
});

vi.mock("@/lib/useUrlFilters", async () => {
  const React = await import("react");
  return {
    useUrlFilters: (defaults: Record<string, string>) => {
      const [filters, setFilters] = React.useState<Record<string, string>>(() => ({
        ...defaults,
        ...state.filterOverrides,
      }));
      const setFilter = (key: string, value: string) =>
        setFilters((prev) => ({ ...prev, [key]: value }));
      const resetFilters = () => setFilters({ ...defaults });
      return [filters, setFilter, resetFilters];
    },
  };
});

vi.mock("@/lib/useScrollRestoration", () => ({
  useScrollRestoration: () => {},
}));

vi.mock("@/lib/adminUserCsvExport", () => ({
  exportAdminUsersCsv: (...args: unknown[]) => state.exportSpy(...args),
}));

vi.mock("@/pages/admin/StalledUsersTable", () => ({
  default: () => <div data-testid="stalled-users-table" />,
}));

// Radix primitives observe their trigger/viewport; jsdom has neither.
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver =
  ResizeObserverStub;
if (!Element.prototype.hasPointerCapture) {
  Element.prototype.hasPointerCapture = () => false;
}
Element.prototype.scrollIntoView = () => {};

function makeUser(overrides: Partial<AdminUser> = {}): AdminUser {
  return {
    id: "user-1",
    displayName: "陈知遥",
    email: "chen@example.com",
    phoneNumber: "13800000000",
    currentCity: "深圳",
    gender: "Woman",
    createdAt: "2026-10-10T10:00:00.000Z",
    isAdmin: false,
    isBanned: false,
    hasCompletedPersonalityTest: true,
    profileCompleteness: { score: 83, starRating: 4, missingFields: [] },
    segmentFacts: {
      completedEventCount: 4,
      lastCompletedEventAt: "2026-06-05T10:00:00.000Z",
    },
    ...overrides,
  } as unknown as AdminUser;
}

const BASE_META = {
  segment: "all",
  sort: "created_desc",
  segmentCounts: {
    all: 29,
    new: 0,
    tested_no_booking: 1,
    attended: 6,
    repeat: 6,
  },
  hiddenTestBots: 106,
  hiddenAdmins: 0,
  lastLoginCoverage30d: 0.1,
};

function payload(
  overrides: {
    users?: AdminUser[];
    pagination?: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
    meta?: Partial<typeof BASE_META>;
  } = {},
) {
  return {
    users: overrides.users ?? [makeUser()],
    pagination:
      overrides.pagination ?? { page: 1, limit: 20, total: 29, totalPages: 2 },
    meta: { ...BASE_META, ...overrides.meta },
  };
}

function stubUsersFetch(body: unknown) {
  const fetchMock = vi.fn(
    async (_input: RequestInfo | URL) =>
      new Response(JSON.stringify(body), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderPage(seed?: { key: unknown[]; data: unknown }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  if (seed) {
    client.setQueryData(seed.key, seed.data);
  }
  return render(
    <QueryClientProvider client={client}>
      <AdminUsersPage />
    </QueryClientProvider>,
  );
}

function lastUsersFetchUrl(fetchMock: ReturnType<typeof stubUsersFetch>) {
  const call = [...fetchMock.mock.calls]
    .reverse()
    .find(([input]) => String(input).includes("/api/admin/users"));
  return call ? String(call[0]) : "";
}

beforeEach(() => {
  state.filterOverrides = {};
  state.authUser = { id: "admin-1", isAdmin: true, adminRole: "super_admin" };
  state.exportSpy.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("AdminUsersPage population tabs", () => {
  it("renders five explicit tabs with the server's counts", async () => {
    stubUsersFetch(payload());
    renderPage();
    await screen.findByTestId("card-user-user-1");

    const expected: Array<[string, string, number]> = [
      ["filter-all", "全部", 29],
      ["filter-new", "新注册", 0],
      ["filter-tested-no-booking", "测完未报名", 1],
      ["filter-attended", "参加过活动", 6],
      ["filter-repeat", "复购", 6],
    ];
    for (const [testId, label, count] of expected) {
      const tab = screen.getByTestId(testId);
      expect(tab.textContent).toContain(label);
      expect(tab.textContent).toContain(String(count));
    }
    // 卡壳 is a support queue, not a peer tab.
    expect(screen.getByTestId("entry-stuck-users").textContent).toContain(
      "卡壳用户",
    );
  });

  it("shows the sort the server actually applied, not the local default", async () => {
    stubUsersFetch(payload({ meta: { sort: "events_desc" } }));
    renderPage();
    await screen.findByTestId("card-user-user-1");

    const bar = screen.getByTestId("user-result-bar").textContent ?? "";
    expect(bar).toContain("全部");
    expect(bar).toContain("共 29 人");
    expect(bar).toContain("成局次数 · 最多在前");
  });

  it("reports one denominator across the list, the bar and pagination", async () => {
    stubUsersFetch(payload());
    renderPage();
    await screen.findByTestId("card-user-user-1");

    expect(screen.getByTestId("user-result-bar").textContent).toContain(
      "共 29 人",
    );
    expect(
      screen.getByTestId("text-users-pagination-summary").textContent,
    ).toContain("共 29 人 · 第 1/2 页");
    expect(screen.getByTestId("text-hidden-users").textContent).toContain(
      "已隐藏 106 个测试号",
    );
  });

  it("resets sort and pagination when the operator switches population", async () => {
    state.filterOverrides = { status: "all", sort: "created_asc", page: "3" };
    const fetchMock = stubUsersFetch(payload());
    renderPage();
    await screen.findByTestId("card-user-user-1");

    // Radix Tabs activates on mouse down, not click.
    fireEvent.mouseDown(screen.getByTestId("filter-repeat"), { button: 0 });

    await waitFor(() => {
      const url = lastUsersFetchUrl(fetchMock);
      expect(url).toContain("status=repeat");
      expect(url).not.toContain("sort=created_asc");
      expect(url).toContain("page=1");
    });
  });
});

describe("AdminUsersPage 最近登录 gate", () => {
  it("hides the 最近登录 sort below 60% 30-day coverage", async () => {
    stubUsersFetch(payload({ meta: { lastLoginCoverage30d: 0.5 } }));
    renderPage();
    await screen.findByTestId("card-user-user-1");

    fireEvent.pointerDown(screen.getByTestId("select-user-sort"), {
      button: 0,
      ctrlKey: false,
      pointerType: "mouse",
    });
    expect(
      await screen.findByRole("option", { name: "注册时间 · 最新在前" }),
    ).toBeTruthy();
    expect(
      screen.queryByRole("option", { name: "最近登录 · 最新在前" }),
    ).toBeNull();
  });

  it("offers the 最近登录 sort once coverage clears the gate", async () => {
    stubUsersFetch(payload({ meta: { lastLoginCoverage30d: 0.8 } }));
    renderPage();
    await screen.findByTestId("card-user-user-1");

    fireEvent.pointerDown(screen.getByTestId("select-user-sort"), {
      button: 0,
      ctrlKey: false,
      pointerType: "mouse",
    });
    expect(
      await screen.findByRole("option", { name: "最近登录 · 最新在前" }),
    ).toBeTruthy();
  });
});

describe("AdminUsersPage 卡壳 queue", () => {
  it("swaps the list for the stalled queue and drops list chrome", async () => {
    state.filterOverrides = { status: "stuck" };
    const fetchMock = stubUsersFetch(payload());
    // Seed the exact cache entry the page would read if the stuck view ever
    // shared the list query again: that is the state that produced the bug.
    renderPage({
      key: [
        "/api/admin/users",
        {
          status: "stuck",
          accountStatus: "all",
          sort: "created_desc",
          city: "",
          archetype: "",
          maxCompleteness: "",
          within: 30,
          page: 1,
          limit: 20,
          search: "",
        },
      ],
      data: payload(),
    });

    expect(await screen.findByTestId("stalled-users-table")).toBeTruthy();
    // Regression: the cached 共 6 人 / 更新中… footer used to sit under the
    // stalled table, putting two different totals on one page.
    expect(screen.queryByTestId("users-pagination")).toBeNull();
    expect(screen.queryByTestId("select-user-sort")).toBeNull();

    const bar = screen.getByTestId("user-result-bar").textContent ?? "";
    expect(bar).toContain("卡壳用户");
    expect(bar).toContain("按可补救度排序，不可更改");

    // The stuck queue has its own endpoint; the users list query stays disabled.
    expect(lastUsersFetchUrl(fetchMock)).toBe("");
  });

  it("keeps the 卡壳 deep link addressable", async () => {
    state.filterOverrides = { status: "stuck" };
    stubUsersFetch(payload());
    renderPage();
    await screen.findByTestId("stalled-users-table");

    expect(screen.getByTestId("entry-stuck-users").getAttribute("aria-current")).toBe(
      "page",
    );
  });
});

describe("AdminUsersPage super_admin gate", () => {
  it("links to the terminal-step distribution for super admins", async () => {
    state.authUser = { id: "admin-1", isAdmin: true, adminRole: "super_admin" };
    stubUsersFetch(payload());
    renderPage();
    await screen.findByTestId("card-user-user-1");

    const link = screen.getByTestId("text-terminal-steps-link");
    expect(link.textContent).toContain("终端步骤分布见数据洞察");
    expect(link.querySelector("a")?.getAttribute("href")).toBe(
      "/admin/insights?tab=funnel",
    );
  });

  it("explains the missing link to non-super-admins", async () => {
    state.authUser = { id: "admin-2", isAdmin: true, adminRole: "viewer" };
    stubUsersFetch(payload());
    renderPage();
    await screen.findByTestId("card-user-user-1");

    // Regression: the page read `role`, which admin sessions never carry, so a
    // super_admin saw the "no access" line and nobody saw the link.
    expect(screen.getByTestId("text-terminal-steps-link").textContent).toBe(
      "终端步骤分布仅超级管理员可见",
    );
  });
});

describe("AdminUsersPage export", () => {
  it("exports the active segment with the same denominator as the list", async () => {
    state.filterOverrides = { status: "repeat" };
    const fetchMock = stubUsersFetch(
      payload({
        users: [makeUser(), makeUser({ id: "user-2" })],
        meta: { segment: "repeat", sort: "events_desc" },
      }),
    );
    renderPage();
    await screen.findByTestId("card-user-user-1");

    const button = screen.getByTestId(
      "button-export-users-csv",
    ) as HTMLButtonElement;
    await waitFor(() => expect(button.disabled).toBe(false));
    fireEvent.click(button);

    await waitFor(() => expect(state.exportSpy).toHaveBeenCalledTimes(1));
    const exportUrl = lastUsersFetchUrl(fetchMock);
    expect(exportUrl).toContain("status=repeat");
    expect(exportUrl).toContain("limit=29");
    expect(state.exportSpy).toHaveBeenCalledWith(expect.any(Array), {
      filenameHint: "复购-前2人-共29人",
    });
  });

  it("offers the 90-day escape hatch when a window is empty", async () => {
    state.filterOverrides = { status: "new" };
    stubUsersFetch({
      users: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
      meta: { ...BASE_META, segment: "new", sort: "created_desc" },
    });
    renderPage();

    expect(
      await screen.findByText("这个时间窗口还没有新注册"),
    ).toBeTruthy();
    expect(screen.getByText("查看近 90 天")).toBeTruthy();
    expect(
      (screen.getByTestId("button-export-users-csv") as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
});
