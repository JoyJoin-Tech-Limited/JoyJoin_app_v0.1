import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AdminOnboardingTerminalStepsResponse } from "@shared/api";

// wouter's Link needs a router in scope; the href is the only thing this test
// cares about, so render it as a plain anchor.
vi.mock("wouter", () => ({
  Link: ({ href, children, ...rest }: any) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

import TerminalStepDistribution from "../TerminalStepDistribution";

const CURRENT: AdminOnboardingTerminalStepsResponse = {
  days: 30,
  since: "2026-11-01T00:00:00.000Z",
  until: null,
  totalSessions: 52,
  completedSessions: 20,
  betweenStepsSessions: 3,
  enteredSessions: 130,
  stitch: { anonymousSessions: 130, stitchedSessions: 120, stitchRate: 0.92 },
  steps: [
    { step: "login", reachable: 3, unreachable: 1, inProgress: 0, total: 4 },
    { step: "extended-data", reachable: 40, unreachable: 6, inProgress: 2, total: 48 },
  ],
};

const PREVIOUS = {
  ...CURRENT,
  stitch: { anonymousSessions: 150, stitchedSessions: 144, stitchRate: 0.96 },
};

function renderCard({
  current = CURRENT,
  previous = PREVIOUS,
  rangeActive = false,
}: {
  current?: AdminOnboardingTerminalStepsResponse;
  previous?: AdminOnboardingTerminalStepsResponse;
  rangeActive?: boolean;
} = {}) {
  const currentMarker = rangeActive ? "from=2026-11-01" : "days=30";
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    const body = url.includes(currentMarker) ? current : previous;
    return { ok: true, json: async () => body } as Response;
  });
  vi.stubGlobal("fetch", fetchMock);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const utils = render(
    <QueryClientProvider client={client}>
      <TerminalStepDistribution
        days={30}
        fromDate={rangeActive ? "2026-11-01" : ""}
        toDate={rangeActive ? "2026-11-30" : ""}
        rangeActive={rangeActive}
      />
    </QueryClientProvider>
  );
  return { ...utils, fetchMock };
}

describe("TerminalStepDistribution", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.unstubAllGlobals());

  it("renders rows in funnel order with the three reachability counts", async () => {
    renderCard();

    const rows = await screen.findAllByTestId(/^terminal-step-/);
    expect(rows.map((row) => row.getAttribute("data-testid"))).toEqual([
      "terminal-step-login",
      "terminal-step-extended-data",
    ]);
    expect(rows[0].textContent).toContain("登录");
    expect(rows[1].textContent).toContain("兴趣选择");
    expect(rows[1].textContent).toContain("40/6/2");
    expect(rows[1].textContent).toContain("48");
  });

  it("states the denominator and links each step to its own list", async () => {
    renderCard();

    expect(
      await screen.findByText(/分母：已进入 onboarding 的会话/)
    ).toBeTruthy();
    expect(screen.getByText(/共 52 个会话/)).toBeTruthy();
    const link = screen.getByTestId("link-terminal-step-extended-data");
    expect(link.getAttribute("href")).toBe(
      "/admin/users?status=stuck&terminalStep=extended-data&within=30"
    );
  });

  it("prints 样本不足 instead of a rate when a step is too thin", async () => {
    renderCard();

    await screen.findAllByTestId(/^terminal-step-/);
    expect(screen.getAllByText("样本不足")).toHaveLength(1);
    expect(screen.getByTestId("terminal-step-login").textContent).toContain("样本不足");
  });

  // The per-test deadline has to outlast the findBy deadline below, otherwise
  // vitest kills the test at its 5s default while the query is still waiting.
  it("warns when the stitch rate drops against a comparable period", { timeout: 15_000 }, async () => {
    renderCard();

    // The delta needs the previous equal-length window, so this card resolves
    // one query later than the rest. Ten seconds is headroom for a loaded CI
    // runner, not a measured requirement.
    const alert = await screen.findByTestId("alert-stitch-drop", undefined, { timeout: 10_000 });
    expect(alert.textContent).toContain("下降 4.0pt");
    expect(alert.textContent).toContain("不可触达");
  });

  it("fetches the baseline window once and never re-requests it on re-render", async () => {
    const { fetchMock } = renderCard();

    await screen.findByTestId("alert-stitch-drop", undefined, { timeout: 10_000 });

    // A relative window used to derive its span from Date.now(), so the query
    // key moved on every render and the card refetched in a loop. Settling the
    // count is what the alert depends on — not just that it appeared once.
    const settled = fetchMock.mock.calls.length;
    expect(settled).toBe(2);
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(fetchMock.mock.calls.length).toBe(settled);
  });

  it("stays quiet when the previous period has too few anonymous sessions", async () => {
    const { fetchMock } = renderCard({
      previous: { ...PREVIOUS, stitch: { anonymousSessions: 5, stitchedSessions: 5, stitchRate: 0.6 } },
    });

    await screen.findAllByTestId(/^terminal-step-/);
    // Wait until the previous window has actually been fetched; asserting
    // absence before that would pass for the wrong reason.
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2), { timeout: 10_000 });
    expect(screen.queryByTestId("alert-stitch-drop")).toBeNull();
  });

  it("says there are no anonymous samples instead of printing 0%", async () => {
    renderCard({
      current: { ...CURRENT, stitch: { anonymousSessions: 0, stitchedSessions: 0, stitchRate: 0 } },
    });

    expect(await screen.findByTestId("text-stitch-rate")).toHaveProperty(
      "textContent",
      "关联率 本期无匿名样本"
    );
  });

  it("does not deep-link a custom range into a day-windowed list", async () => {
    // A custom range and the list's day window are two different denominators;
    // sending the click through would silently swap one for the other.
    renderCard({ rangeActive: true });

    await screen.findAllByTestId(/^terminal-step-/);
    expect(screen.queryByTestId("link-terminal-step-extended-data")).toBeNull();
    expect(screen.getByText(/自定义区间不提供跳转/)).toBeTruthy();
  });
});
