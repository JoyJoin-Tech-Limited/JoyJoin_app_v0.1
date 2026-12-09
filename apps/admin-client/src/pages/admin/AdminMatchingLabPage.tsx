import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Separator } from "@/components/ui/separator";
import { Sliders, TestTube2, Zap, Play, Users, ChevronDown, ChevronUp, RefreshCw } from "lucide-react";
import FieldInfoTooltip from "@/components/discover/FieldInfoTooltip";
import AdminQueryError from "@/components/admin/AdminQueryError";
import { queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/ui/use-toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";

interface MatchingConfig {
  configName: string;
  personalityWeight: number;
  interestsWeight: number;
  intentWeight: number;
  backgroundWeight: number;
  cultureWeight: number;
  minGroupSize: number;
  maxGroupSize: number;
  preferredGroupSize: number;
  maxSameArchetypeRatio: number;
  minChemistryScore: number;
  isActive: boolean;
}

interface ActivePairScoreModel {
  chemistryWeight: number;
  interestWeight: number;
  languageWeight: number;
  preferenceWeight: number;
  hometownWeight: number;
  backgroundWeight: number;
  groupScoreWeights: {
    avgPairScore: number;
    groupDiversity: number;
    energyBalance: number;
  };
}

const formatPercent = (weight?: number): string => {
  if (weight === undefined || weight === null || Number.isNaN(weight)) {
    return "—";
  }
  return `${Math.round(weight * 100)}%`;
};

interface User {
  id: string;
  firstName: string | null;
  lastName: string | null;
  displayName: string | null;
  archetype: string | null;
}

interface UsersResponse {
  users: User[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

interface MatchGroup {
  groupId: string;
  userIds: string[];
  avgPairScore?: number;
  avgChemistryScore: number;
  diversityScore: number;
  energyBalance?: number;
  overallScore: number;
  users: User[];
}

interface TestResult {
  testId: string;
  groups: MatchGroup[];
  metrics: {
    totalUsers: number;
    groupCount: number;
    avgChemistryScore: number;
    avgDiversityScore: number;
    overallMatchQuality: number;
    executionTimeMs: number;
  };
}

interface ChemistryCalibrationRow {
  archetypeA: string;
  archetypeB: string;
  baseScore: number;
  empiricalScore: number | null;
  calibratedScore: number;
  appliedDelta: number;
  sampleCount: number;
  avgMeetAgain: number | null;
  avgAtmosphere: number | null;
  hasSufficientSamples: boolean;
}

interface ChemistryCalibrationResponse {
  minSamples: number;
  maxDelta: number;
  rows: ChemistryCalibrationRow[];
}

const DEFAULT_CONFIG: MatchingConfig = {
  configName: "default",
  personalityWeight: 40,
  interestsWeight: 25,
  intentWeight: 10,
  backgroundWeight: 15,
  cultureWeight: 10,
  minGroupSize: 5,
  maxGroupSize: 10,
  preferredGroupSize: 7,
  maxSameArchetypeRatio: 40,
  minChemistryScore: 60,
  isActive: true,
};

export default function AdminMatchingLabPage() {
  const [config, setConfig] = useState<MatchingConfig>(DEFAULT_CONFIG);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [expandedGroupId, setExpandedGroupId] = useState<string | null>(null);
  const { toast } = useToast();

  // 加载当前配置
  const { data: currentConfig, isLoading: configLoading, isError: configError, error: configErrorDetail, refetch: refetchConfig } = useQuery<MatchingConfig>({
    queryKey: ["/api/matching/config"],
  });

  // 当配置加载完成时更新本地状态
  useEffect(() => {
    if (currentConfig) {
      setConfig(currentConfig);
    }
  }, [currentConfig]);

  // 加载所有用户（用于测试场景）- 请求更多用户以确保有足够archetype用户。
  // 匹配实验室刻意把测试号纳入候选；用户管理默认隐藏它们，因此这里显式传
  // includeTestBots=1，否则候选池会从 100+ 缩到几十个真实用户。
  const { data: usersResponse, isLoading: usersLoading, isError: usersError, error: usersErrorDetail, refetch: refetchUsers } = useQuery<UsersResponse>({
    queryKey: ["/api/admin/users?limit=200&includeTestBots=1"],
  });

  const allUsers = usersResponse?.users || [];

  // 运行测试场景
  const runTestMutation = useMutation({
    mutationFn: ({ userIds, config: testConfig }: { userIds: string[]; config: MatchingConfig }) =>
      fetch("/api/matching/test-scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ userIds, config: testConfig }),
      }).then((r) => {
        if (!r.ok) throw new Error("Failed to run test");
        return r.json();
      }),
    onSuccess: (data: TestResult) => {
      setTestResult(data);
      toast({
        title: "测试完成",
        description: `成功创建 ${data.groups.length} 个小组`,
      });
    },
    onError: (error: any) => {
      toast({
        title: "测试失败",
        description: error.message || "无法运行测试场景",
        variant: "destructive",
      });
    },
  });

  const totalWeight = config.personalityWeight + config.interestsWeight + 
                      config.intentWeight + config.backgroundWeight + config.cultureWeight;

  const handleWeightChange = (key: keyof MatchingConfig, value: number) => {
    setConfig({ ...config, [key]: value });
  };

  const handleRunTest = () => {
    if (selectedUserIds.length < 5) {
      toast({
        title: "用户数量不足",
        description: "至少需要选择5个用户进行测试",
        variant: "destructive",
      });
      return;
    }
    runTestMutation.mutate({ userIds: selectedUserIds, config });
  };

  const toggleUserSelection = (userId: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId]
    );
  };

  const selectRandomUsers = (count: number) => {
    const usersWithArchetype = allUsers.filter(u => u.archetype);
    const shuffled = [...usersWithArchetype].sort(() => Math.random() - 0.5);
    setSelectedUserIds(shuffled.slice(0, count).map(u => u.id));
  };

  const { data: activePairModel, isError: pairModelError, error: pairModelErrorDetail, refetch: refetchPairModel } = useQuery<ActivePairScoreModel>({
    queryKey: ["/api/admin/matching/active-pair-model"],
    queryFn: async () => {
      const res = await fetch("/api/admin/matching/active-pair-model");
      if (!res.ok) {
        throw new Error("Failed to load active pair model");
      }
      return res.json();
    },
  });

  const { data: chemistryCalibrationData, isLoading: chemistryCalibrationLoading, isFetching: chemistryCalibrationFetching, isError: chemistryCalibrationError, error: chemistryCalibrationErrorDetail, refetch: refetchChemistryCalibration } = useQuery<ChemistryCalibrationResponse>({
    queryKey: ["/api/admin/matching/chemistry-calibration"],
    queryFn: async () => {
      const res = await fetch("/api/admin/matching/chemistry-calibration", {
        credentials: "include",
      });
      if (!res.ok) {
        throw new Error("Failed to load chemistry calibration");
      }
      return res.json();
    },
  });

  const handleRefreshChemistryCalibration = async () => {
    const res = await fetch("/api/admin/matching/chemistry-calibration?refresh=1", {
      credentials: "include",
    });
    if (!res.ok) {
      toast({
        title: "刷新失败",
        description: "无法刷新经验校准数据",
        variant: "destructive",
      });
      return;
    }

    const refreshedData = await res.json();
    queryClient.setQueryData(["/api/admin/matching/chemistry-calibration"], refreshedData);
    toast({
      title: "经验校准已刷新",
      description: "已基于活动反馈重新聚合原型配对表现",
    });
  };

  if (configLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-muted-foreground">加载中...</div>
      </div>
    );
  }

  if (configError) {
    return (
      <div className="p-8">
        <AdminQueryError
          title="匹配配置加载失败"
          error={configErrorDetail}
          onRetry={() => refetchConfig()}
        />
      </div>
    );
  }

  return (
    <div className="p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight" data-testid="text-page-title">匹配实验室</h1>
        <p className="text-muted-foreground mt-1">调整AI匹配算法参数和测试场景</p>
      </div>

      {/* Active Factor Structure — full-width info card */}
      <Card data-testid="card-active-factor-structure">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <Zap className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle>当前配对因子结构（Active Pair-Score Model）</CardTitle>
              <CardDescription>
                poolMatchingService.ts 中实际运行的 6 维度权重——此卡为只读参考，修改需更新服务端代码。
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {pairModelError ? (
            <AdminQueryError
              title="配对因子结构加载失败"
              error={pairModelErrorDetail}
              onRetry={() => refetchPairModel()}
            />
          ) : (
          <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {/* Chemistry */}
            <div className="rounded-lg border p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">性格化学反应</span>
                <Badge>{formatPercent(activePairModel?.chemistryWeight)}</Badge>
              </div>
              <p className="text-xs text-muted-foreground">原型兼容性矩阵（Chemistry Matrix）</p>
            </div>
            {/* Interest */}
            <div className="rounded-lg border p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">兴趣重叠度</span>
                <Badge>28%</Badge>
              </div>
              <p className="text-xs text-muted-foreground">Heat 加权 Jaccard 相似度（user_interests 表）</p>
            </div>
            {/* Social Affinity */}
            <div className="rounded-lg border p-3 space-y-1 bg-blue-50/50 border-blue-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">社交同频度</span>
                <Badge variant="secondary">20%</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                同频信号（相似 → 高分）：人生阶段亲和力（workMode / LIFE_STAGE_AFFINITY 矩阵）
                + 学历同频度（学历接近 = 高分，非多样性奖励）
                + 同乡亲和力（双方启用时）
              </p>
            </div>
            {/* Background Diversity */}
            <div className="rounded-lg border p-3 space-y-1 bg-orange-50/50 border-orange-200">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">背景多样性</span>
                <Badge variant="secondary">15%</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                多样性信号（不同 → 高分）：行业多样性 + 性别多样性。
                <span className="font-medium text-orange-700"> 注：学历已移至社交同频，不再作为多样性维度。</span>
              </p>
            </div>
            {/* Preference */}
            <div className="rounded-lg border p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">活动偏好</span>
                <Badge variant="outline">5%</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                社交目的 + 酒局主题/饮酒程度（低权重：现有酒吧/饭店场景分化力有限）
              </p>
            </div>
            {/* Language */}
            <div className="rounded-lg border p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">语言沟通</span>
                <Badge variant="outline">4%</Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                共同语言覆盖（低权重：普通话普及率高，区分度有限）
              </p>
            </div>
          </div>
          <Separator className="my-4" />
          <div className="grid gap-3 sm:grid-cols-2 text-xs text-muted-foreground">
            <div>
              <p className="font-semibold text-foreground mb-1">矩阵说明</p>
              <ul className="space-y-0.5 list-disc list-inside">
                <li><span className="font-medium">原型兼容性矩阵</span>：archetypeChemistry.ts — 12×12，分数 0–100</li>
                <li><span className="font-medium">人生阶段亲和力矩阵</span>：LIFE_STAGE_AFFINITY（7×7，非对称，双向平均）</li>
              </ul>
            </div>
            <div>
              <p className="font-semibold text-foreground mb-1">小组综合得分</p>
              <p>
                avgPairScore × {formatPercent(activePairModel?.groupScoreWeights?.avgPairScore)} +{" "}
                groupDiversity × {formatPercent(activePairModel?.groupScoreWeights?.groupDiversity)} +{" "}
                energyBalance × {formatPercent(activePairModel?.groupScoreWeights?.energyBalance)}
              </p>
              <p className="mt-1">groupDiversity 维度：行业 + 性别 + 原型 + 人生阶段（均为多样性信号）</p>
            </div>
          </div>
          </>
          )}
        </CardContent>
      </Card>

      <Card data-testid="card-chemistry-calibration">
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle>化学反应经验校准</CardTitle>
              <CardDescription>
                基于活动后配对结果聚合的经验修正。样本不足时保持静态矩阵不变，单次修正幅度限制在 ±{chemistryCalibrationData?.maxDelta ?? "—"} 分。
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleRefreshChemistryCalibration}
              disabled={chemistryCalibrationFetching}
              data-testid="button-refresh-chemistry-calibration"
            >
              <RefreshCw className={cn("mr-2 h-4 w-4", chemistryCalibrationFetching && "animate-spin")} />
              刷新聚合
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            <Badge variant="secondary">启用阈值 ≥ {chemistryCalibrationData?.minSamples ?? "—"} 样本</Badge>
            <Badge variant="outline">Sparse pairs 保持静态矩阵</Badge>
            <Badge variant="outline">展示 Base / Empirical / Final</Badge>
          </div>

          <ScrollArea className="h-[280px] rounded-md border">
            {chemistryCalibrationError ? (
              <div className="p-4">
                <AdminQueryError
                  title="经验校准数据加载失败"
                  error={chemistryCalibrationErrorDetail}
                  onRetry={() => refetchChemistryCalibration()}
                />
              </div>
            ) : (
            <div className="min-w-[760px]">
              <div className="grid grid-cols-[160px_90px_90px_90px_90px_90px_90px_120px] gap-3 border-b bg-muted/40 px-4 py-3 text-xs font-medium text-muted-foreground">
                <div>原型配对</div>
                <div>Base</div>
                <div>Empirical</div>
                <div>Final</div>
                <div>Δ</div>
                <div>样本</div>
                <div>Meet-again</div>
                <div>Atmosphere</div>
              </div>

              {chemistryCalibrationLoading ? (
                <div className="px-4 py-6 text-sm text-muted-foreground">加载经验校准数据...</div>
              ) : (
                chemistryCalibrationData?.rows.map((row) => (
                  <div
                    key={`${row.archetypeA}-${row.archetypeB}`}
                    className="grid grid-cols-[160px_90px_90px_90px_90px_90px_90px_120px] gap-3 border-b px-4 py-3 text-sm"
                  >
                    <div className="font-medium">{row.archetypeA} × {row.archetypeB}</div>
                    <div>{row.baseScore}</div>
                    <div>{row.empiricalScore?.toFixed(1) ?? "—"}</div>
                    <div className="font-semibold">{row.calibratedScore.toFixed(1)}</div>
                    <div className={row.appliedDelta === 0 ? "text-muted-foreground" : row.appliedDelta > 0 ? "text-green-700" : "text-amber-700"}>
                      {row.appliedDelta > 0 ? "+" : ""}
                      {row.appliedDelta.toFixed(1)}
                    </div>
                    <div>
                      <Badge variant={row.hasSufficientSamples ? "default" : "outline"}>
                        {row.sampleCount}
                      </Badge>
                    </div>
                    <div>{row.avgMeetAgain === null ? "—" : `${Math.round(row.avgMeetAgain * 100)}%`}</div>
                    <div>{row.avgAtmosphere === null ? "—" : row.avgAtmosphere.toFixed(2)}</div>
                  </div>
                ))
              )}
            </div>
            )}
          </ScrollArea>
        </CardContent>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        {/* 左侧：算法权重配置 */}
        <div className="space-y-6">
          <Card data-testid="card-algorithm-weights">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-primary/10 rounded-lg">
                    <Sliders className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle>算法权重配置（已弃用 · 仅实验室预览）</CardTitle>
                    <CardDescription>旧版实验权重，仅供下方测试场景预览使用</CardDescription>
                  </div>
                </div>
                <Badge variant={totalWeight === 100 ? "default" : "destructive"} data-testid="badge-total-weight">
                  {totalWeight}%
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* DEPRECATED: 保存入口已移除（POST /api/matching/config 返回 410）。
                  这些滑杆只影响本页"测试场景"的预览结果，不影响线上匹配。 */}
              <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3 text-xs text-amber-800 space-y-1">
                <p className="font-semibold">此配置已弃用，不影响线上匹配</p>
                <p>
                  这里的 5 维旧版权重仅用于本页测试场景的预览计算。线上匹配阈值请在
                  「匹配配置」(/admin/matching-config) 调整；自适应权重由服务端
                  /api/admin/evolution/weights 管理。
                </p>
              </div>

              {/* 性格化学反应权重 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">性格化学反应</Label>
                  <span className="text-sm font-semibold text-primary" data-testid="text-personality-weight">
                    {config.personalityWeight}%
                  </span>
                </div>
                <Slider
                  value={[config.personalityWeight]}
                  onValueChange={([value]) => handleWeightChange("personalityWeight", value)}
                  min={0}
                  max={100}
                  step={5}
                  data-testid="slider-personality-weight"
                />
                <p className="text-xs text-muted-foreground">
                  基于12种社交原型的兼容性评分
                </p>
              </div>

              <Separator />

              {/* 兴趣重叠度权重 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">兴趣重叠度</Label>
                  <span className="text-sm font-semibold text-primary" data-testid="text-interests-weight">
                    {config.interestsWeight}%
                  </span>
                </div>
                <Slider
                  value={[config.interestsWeight]}
                  onValueChange={([value]) => handleWeightChange("interestsWeight", value)}
                  min={0}
                  max={100}
                  step={5}
                  data-testid="slider-interests-weight"
                />
                <p className="text-xs text-muted-foreground">
                  共同兴趣和话题的匹配度
                </p>
              </div>

              <Separator />

              {/* 背景多样性权重 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">背景多样性</Label>
                  <span className="text-sm font-semibold text-primary" data-testid="text-background-weight">
                    {config.backgroundWeight}%
                  </span>
                </div>
                <Slider
                  value={[config.backgroundWeight]}
                  onValueChange={([value]) => handleWeightChange("backgroundWeight", value)}
                  min={0}
                  max={100}
                  step={5}
                  data-testid="slider-background-weight"
                />
                <p className="text-xs text-muted-foreground">
                  年龄、行业、地域等背景的多样性
                </p>
              </div>

              <Separator />

              {/* 对话平衡权重 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">意图对齐</Label>
                  <span className="text-sm font-semibold text-primary" data-testid="text-intent-weight">
                    {config.intentWeight}%
                  </span>
                </div>
                <Slider
                  value={[config.intentWeight]}
                  onValueChange={([value]) => handleWeightChange("intentWeight", value)}
                  min={0}
                  max={100}
                  step={5}
                  data-testid="slider-intent-weight"
                />
                <p className="text-xs text-muted-foreground">
                  社交目的和意图的一致性
                </p>
              </div>

              <Separator />

              {/* 文化适应权重 */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">文化适应</Label>
                  <span className="text-sm font-semibold text-primary" data-testid="text-culture-weight">
                    {config.cultureWeight}%
                  </span>
                </div>
                <Slider
                  value={[config.cultureWeight]}
                  onValueChange={([value]) => handleWeightChange("cultureWeight", value)}
                  min={0}
                  max={100}
                  step={5}
                  data-testid="slider-culture-weight"
                />
                <p className="text-xs text-muted-foreground">
                  语言偏好和文化背景的匹配度
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 右侧：测试场景 */}
        <div className="space-y-6">
          <Card data-testid="card-test-scenarios">
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <TestTube2 className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <CardTitle className="flex items-center gap-1.5">
                    测试场景
                    <FieldInfoTooltip
                      title="匹配测试"
                      description="选择至少 5 个用户运行匹配算法测试。系统会根据当前的权重配置计算最佳分组。测试结果仅用于预览，不会影响实际活动分组。"
                    />
                  </CardTitle>
                  <CardDescription>选择用户运行匹配测试</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="text-sm">
                  已选择 <span className="font-semibold text-primary" data-testid="text-selected-count">{selectedUserIds.length}</span> 个用户
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => selectRandomUsers(10)}
                    data-testid="button-select-10-users"
                  >
                    随机10人
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => selectRandomUsers(20)}
                    data-testid="button-select-20-users"
                  >
                    随机20人
                  </Button>
                </div>
              </div>

              <ScrollArea className="h-[300px] rounded-md border p-4">
                {usersLoading ? (
                  <div className="text-sm text-muted-foreground">加载用户列表...</div>
                ) : usersError ? (
                  <AdminQueryError
                    title="用户列表加载失败"
                    error={usersErrorDetail}
                    onRetry={() => refetchUsers()}
                  />
                ) : allUsers.filter(u => u.archetype).length === 0 ? (
                  <div className="text-sm text-muted-foreground">暂无可用用户</div>
                ) : (
                  <div className="space-y-2">
                    {allUsers.filter(u => u.archetype).map((user) => (
                      <div
                        key={user.id}
                        className={`flex items-center justify-between p-2 rounded-md cursor-pointer hover-elevate ${
                          selectedUserIds.includes(user.id) ? "bg-primary/10" : ""
                        }`}
                        onClick={() => toggleUserSelection(user.id)}
                        data-testid={`user-item-${user.id}`}
                      >
                        <div className="flex items-center gap-2">
                          <div className="text-sm font-medium">
                            {user.displayName || user.firstName || "未命名用户"}
                          </div>
                          {user.archetype && (
                            <Badge variant="outline" className="text-xs">
                              {user.archetype}
                            </Badge>
                          )}
                        </div>
                        {selectedUserIds.includes(user.id) && (
                          <div className="w-2 h-2 rounded-full bg-primary" />
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>

              <Button
                onClick={handleRunTest}
                disabled={selectedUserIds.length < 5 || runTestMutation.isPending}
                className="w-full"
                data-testid="button-run-test"
              >
                <Play className="mr-2 h-4 w-4" />
                运行测试 ({selectedUserIds.length} 人)
              </Button>
            </CardContent>
          </Card>

          {/* 测试结果 */}
          {testResult && (
            <Card data-testid="card-test-results">
              <CardHeader>
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-primary/10 rounded-lg">
                    <Zap className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle>匹配结果</CardTitle>
                    <CardDescription>
                      {testResult.metrics.groupCount} 个小组 · 
                      执行时间 {testResult.metrics.executionTimeMs}ms
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* 整体指标 */}
                <div className="grid grid-cols-3 gap-4">
                  <div className={`text-center p-3 rounded-lg ${testResult.metrics.avgChemistryScore >= 80 ? 'bg-green-50 text-green-700' : testResult.metrics.avgChemistryScore >= 60 ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'}`}>
                    <div className="text-2xl font-bold" data-testid="text-avg-chemistry">
                      {testResult.metrics.avgChemistryScore}
                    </div>
                    <div className="text-xs mt-1">化学反应</div>
                  </div>
                  <div className={`text-center p-3 rounded-lg ${testResult.metrics.avgDiversityScore >= 80 ? 'bg-green-50 text-green-700' : testResult.metrics.avgDiversityScore >= 60 ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'}`}>
                    <div className="text-2xl font-bold" data-testid="text-avg-diversity">
                      {testResult.metrics.avgDiversityScore}
                    </div>
                    <div className="text-xs mt-1">多样性</div>
                  </div>
                  <div className={`text-center p-3 rounded-lg ${testResult.metrics.overallMatchQuality >= 80 ? 'bg-green-50 text-green-700' : testResult.metrics.overallMatchQuality >= 60 ? 'bg-amber-50 text-amber-700' : 'bg-red-50 text-red-700'}`}>
                    <div className="text-2xl font-bold" data-testid="text-overall-quality">
                      {testResult.metrics.overallMatchQuality}
                    </div>
                    <div className="text-xs mt-1">整体质量</div>
                  </div>
                </div>

                <Separator />

                {/* 各组详情 */}
                <ScrollArea className="h-[300px]">
                  <div className="space-y-3">
                    {testResult.groups.map((group, idx) => (
                      <div
                        key={group.groupId}
                        className="rounded-lg border"
                        data-testid={`group-result-${idx}`}
                      >
                        <button
                          type="button"
                          className="w-full p-3 text-left cursor-pointer hover:bg-muted/50 rounded-lg"
                          onClick={() => setExpandedGroupId(expandedGroupId === group.groupId ? null : group.groupId)}
                          data-testid={`group-expand-${idx}`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center gap-2">
                              <Users className="h-4 w-4 text-muted-foreground" />
                              <span className="font-semibold">小组 {idx + 1}</span>
                              <Badge variant="outline">{group.userIds.length}人</Badge>
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="text-sm">
                                <span className="text-muted-foreground">总分 </span>
                                <span className="font-semibold">{group.overallScore}</span>
                              </div>
                              {expandedGroupId === group.groupId ? (
                                <ChevronUp className="h-4 w-4 text-muted-foreground" />
                              ) : (
                                <ChevronDown className="h-4 w-4 text-muted-foreground" />
                              )}
                            </div>
                          </div>
                          <div className="flex gap-4 text-xs text-muted-foreground">
                            <div>配对: {group.avgPairScore ?? group.avgChemistryScore}</div>
                            <div>多样: {group.diversityScore}</div>
                            <div>平衡: {group.energyBalance ?? '–'}</div>
                          </div>
                        </button>

                        {/* 成员详情展开区 */}
                        {expandedGroupId === group.groupId && group.users && group.users.length > 0 && (
                          <div className="border-t px-3 pb-3 space-y-2 pt-2">
                            <div className="text-xs text-muted-foreground mb-1 font-medium">▼ 成员列表（组级得分仅供参考）</div>
                            <div className="flex flex-wrap gap-2 text-xs text-muted-foreground pb-1">
                              <span>配对均分: <strong>{group.avgPairScore ?? '–'}</strong></span>
                              <span>组化学: <strong>{group.avgChemistryScore}</strong></span>
                              <span>组多样性: <strong>{group.diversityScore}</strong></span>
                              <span>沟通平衡: <strong>{group.energyBalance ?? '–'}</strong></span>
                              <span>组总分: <strong>{group.overallScore}</strong></span>
                            </div>
                            {group.users.map((user) => (
                              <div key={user.id} className="rounded-md bg-muted/40 px-3 py-2 text-xs">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium">{user.displayName || user.firstName || "未命名"}</span>
                                  {user.archetype && <Badge variant="outline" className="text-[10px] h-4">{user.archetype}</Badge>}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
