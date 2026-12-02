import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/ui/use-toast";
import { useAuth } from "@/hooks/auth/useAuth";
import { apiRequest } from "@/lib/queryClient";
import AdminQueryError from "@/components/admin/AdminQueryError";
import { Check, GitMerge, ShieldBan } from "lucide-react";

type TopicStatus = "pending" | "approved" | "merged" | "blacklisted";
type StatusFilter = TopicStatus | "all";

interface CustomInterestTopic {
  id: string;
  slug: string;
  label: string;
  category: string;
  status: TopicStatus;
  mergedIntoTopicId: string | null;
  useCount: number;
  createdAt: string;
  updatedAt: string;
}

const STATUS_LABELS: Record<TopicStatus, string> = {
  pending: "待审核",
  approved: "已通过",
  merged: "已合并",
  blacklisted: "已拉黑",
};

const STATUS_VARIANTS: Record<TopicStatus, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "outline",
  approved: "default",
  merged: "secondary",
  blacklisted: "destructive",
};

const FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: "pending", label: "待审核" },
  { value: "approved", label: "已通过" },
  { value: "merged", label: "已合并" },
  { value: "blacklisted", label: "已拉黑" },
  { value: "all", label: "全部" },
];

export default function AdminInterestsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<StatusFilter>("pending");
  const [mergeSource, setMergeSource] = useState<CustomInterestTopic | null>(null);
  const [mergeTargetId, setMergeTargetId] = useState("");

  const canOperate = user?.role === "super_admin" || user?.role === "operator";

  const { data, isLoading, error, refetch } = useQuery<{ topics: CustomInterestTopic[] }>({
    queryKey: ["/api/admin/interests", status],
    queryFn: async () => {
      const query = status === "all" ? "" : `?status=${status}`;
      const response = await fetch(`/api/admin/interests${query}`, {
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("自定义兴趣列表加载失败");
      }
      return response.json();
    },
  });

  const allTopicsQuery = useQuery<{ topics: CustomInterestTopic[] }>({
    queryKey: ["/api/admin/interests", "merge-targets"],
    queryFn: async () => {
      const response = await fetch("/api/admin/interests?status=approved", {
        credentials: "include",
      });
      if (!response.ok) throw new Error("目标兴趣加载失败");
      return response.json();
    },
    enabled: mergeSource !== null,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/admin/interests"] });
  };

  const approveMutation = useMutation({
    mutationFn: (id: string) => apiRequest("POST", `/api/admin/interests/${id}/approve`),
    onSuccess: () => {
      toast({ title: "已通过", description: "该兴趣已可参与排桌。" });
      invalidate();
    },
    onError: () => toast({ title: "操作失败", variant: "destructive" }),
  });

  const blacklistMutation = useMutation({
    mutationFn: (id: string) => apiRequest("POST", `/api/admin/interests/${id}/blacklist`),
    onSuccess: () => {
      toast({ title: "已拉黑", description: "该兴趣不会再参与排桌。" });
      invalidate();
    },
    onError: () => toast({ title: "操作失败", variant: "destructive" }),
  });

  const mergeMutation = useMutation({
    mutationFn: ({ id, targetTopicId }: { id: string; targetTopicId: string }) =>
      apiRequest("POST", `/api/admin/interests/${id}/merge`, { targetTopicId }),
    onSuccess: () => {
      toast({ title: "已合并", description: "后续排桌会按目标兴趣计算。" });
      setMergeSource(null);
      setMergeTargetId("");
      invalidate();
    },
    onError: () => toast({ title: "合并失败", variant: "destructive" }),
  });

  const topics = data?.topics ?? [];
  const targetOptions = useMemo(
    () => (allTopicsQuery.data?.topics ?? []).filter((topic) => topic.id !== mergeSource?.id),
    [allTopicsQuery.data?.topics, mergeSource?.id],
  );
  const labelById = useMemo(
    () => new Map((allTopicsQuery.data?.topics ?? []).map((topic) => [topic.id, topic.label])),
    [allTopicsQuery.data?.topics],
  );

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">兴趣审核</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          自定义兴趣先进入待审核。通过后按普通兴趣参与排桌；合并只改变解释方向，不改写用户已选的兴趣。
        </p>
      </div>

      <Card>
        <CardHeader className="gap-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>自定义兴趣</CardTitle>
              <CardDescription>共 {topics.length} 条 · 每页最多 50 条</CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              {FILTERS.map((filter) => (
                <Button
                  key={filter.value}
                  type="button"
                  size="sm"
                  variant={status === filter.value ? "default" : "outline"}
                  onClick={() => setStatus(filter.value)}
                >
                  {filter.label}
                </Button>
              ))}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, index) => (
                <Skeleton key={index} className="h-12 w-full" />
              ))}
            </div>
          ) : error ? (
            <AdminQueryError title="自定义兴趣加载失败" onRetry={() => refetch()} />
          ) : topics.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-foreground">
              {status === "pending" ? "没有待审核的自定义兴趣。" : "这个筛选下没有记录。"}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>兴趣</TableHead>
                  <TableHead>分类</TableHead>
                  <TableHead>状态</TableHead>
                  <TableHead className="text-right">使用人数</TableHead>
                  {canOperate ? <TableHead className="text-right">操作</TableHead> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {topics.map((topic) => (
                  <TableRow key={topic.id}>
                    <TableCell>
                      <div className="font-medium">{topic.label}</div>
                      <div className="text-xs text-muted-foreground">{topic.slug}</div>
                    </TableCell>
                    <TableCell>{topic.category}</TableCell>
                    <TableCell>
                      <Badge variant={STATUS_VARIANTS[topic.status]}>
                        {STATUS_LABELS[topic.status]}
                      </Badge>
                      {topic.status === "merged" && topic.mergedIntoTopicId ? (
                        <div className="mt-1 text-xs text-muted-foreground">
                          → {labelById.get(topic.mergedIntoTopicId) ?? topic.mergedIntoTopicId}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{topic.useCount}</TableCell>
                    {canOperate ? (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={topic.status === "approved" || topic.status === "blacklisted"}
                            onClick={() => approveMutation.mutate(topic.id)}
                          >
                            <Check className="mr-1 h-3.5 w-3.5" />
                            通过
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={topic.status === "merged" || topic.status === "blacklisted"}
                            onClick={() => {
                              setMergeSource(topic);
                              setMergeTargetId("");
                            }}
                          >
                            <GitMerge className="mr-1 h-3.5 w-3.5" />
                            合并
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={topic.status === "blacklisted"}
                            onClick={() => blacklistMutation.mutate(topic.id)}
                          >
                            <ShieldBan className="mr-1 h-3.5 w-3.5" />
                            拉黑
                          </Button>
                        </div>
                      </TableCell>
                    ) : null}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Dialog open={mergeSource !== null} onOpenChange={(open) => !open && setMergeSource(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>合并「{mergeSource?.label}」</DialogTitle>
            <DialogDescription>
              用户已选的兴趣不会改写；排桌与解释会按目标兴趣计算。
            </DialogDescription>
          </DialogHeader>
          <Select value={mergeTargetId} onValueChange={setMergeTargetId}>
            <SelectTrigger>
              <SelectValue placeholder="选择已通过的目标兴趣" />
            </SelectTrigger>
            <SelectContent>
              {targetOptions.map((topic) => (
                <SelectItem key={topic.id} value={topic.id}>
                  {topic.label} · {topic.category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMergeSource(null)}>
              取消
            </Button>
            <Button
              disabled={!mergeTargetId || mergeMutation.isPending}
              onClick={() => {
                if (!mergeSource || !mergeTargetId) return;
                mergeMutation.mutate({ id: mergeSource.id, targetTopicId: mergeTargetId });
              }}
            >
              确认合并
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
