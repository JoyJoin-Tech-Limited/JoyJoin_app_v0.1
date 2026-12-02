/**
 * Admin custom-interest review (Wave C AC-13/AC-14).
 * Every mutation is operator-or-above and audit-logged. Merge is a read-time
 * redirect, so approving a merge never rewrites persisted user selections.
 */
import type { Express } from "express";
import { z } from "zod";
import { requireAdmin, requireOperatorOrAbove } from "../../adminAuth";
import { getActingAdminId } from "../../lib/getActingAdminId";
import { logAdminAudit } from "../../lib/adminAuditLogger";
import { logger } from "../../lib/logger";
import {
  approveCustomInterestTopic,
  blacklistCustomInterestTopic,
  listCustomInterestTopics,
  mergeCustomInterestTopic,
  type CustomInterestTopicStatus,
} from "../../services/customInterestAdminService";

const statusSchema = z.enum(["pending", "approved", "merged", "blacklisted"]);
const mergeSchema = z.object({
  targetTopicId: z.string().min(1),
});

function topicNotFound(res: any) {
  return res.status(404).json({
    code: "CUSTOM_INTEREST_TOPIC_NOT_FOUND",
    message: "这个自定义兴趣不存在",
  });
}

function reviewError(res: any, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  const map: Record<string, { status: number; message: string }> = {
    CUSTOM_INTEREST_MERGE_SELF: { status: 400, message: "不能合并到自己" },
    CUSTOM_INTEREST_TARGET_BLACKLISTED: { status: 409, message: "目标兴趣已拉黑" },
    CUSTOM_INTEREST_TARGET_MERGED: { status: 409, message: "目标兴趣已被合并，请选择最终目标" },
    CUSTOM_INTEREST_TOPIC_BLACKLISTED: { status: 409, message: "已拉黑的兴趣不能通过" },
    CUSTOM_INTEREST_TOPIC_MERGED: { status: 409, message: "已合并的兴趣不能单独通过" },
  };
  const mapped = map[message];
  if (mapped) {
    return res.status(mapped.status).json({ code: message, message: mapped.message });
  }
  logger.error("[AdminInterests] review failed", { error: message });
  return res.status(500).json({
    code: "CUSTOM_INTEREST_REVIEW_FAILED",
    message: "审核操作失败，请稍后重试",
  });
}

export function registerAdminCustomInterestRoutes(app: Express): void {
  app.get("/api/admin/interests", requireAdmin, async (req, res) => {
    try {
      const rawStatus = typeof req.query.status === "string" ? req.query.status : undefined;
      const status = rawStatus ? statusSchema.safeParse(rawStatus) : null;
      if (status && !status.success) {
        return res.status(400).json({
          code: "CUSTOM_INTEREST_STATUS_INVALID",
          message: "状态筛选不正确",
        });
      }
      const requestedLimit = Number.parseInt(String(req.query.limit ?? "50"), 10);
      const limit = Number.isFinite(requestedLimit) ? requestedLimit : 50;
      const topics = await listCustomInterestTopics({
        status: status?.success ? (status.data as CustomInterestTopicStatus) : undefined,
        limit,
      });
      res.json({ topics });
    } catch (error) {
      logger.error("[AdminInterests] list failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      res.status(500).json({
        code: "CUSTOM_INTEREST_LIST_FAILED",
        message: "自定义兴趣列表加载失败",
      });
    }
  });

  app.post("/api/admin/interests/:id/approve", requireAdmin, requireOperatorOrAbove, async (req: any, res) => {
      try {
        const topic = await approveCustomInterestTopic(req.params.id);
        if (!topic) return topicNotFound(res);
        logAdminAudit({
          action: "CUSTOM_INTEREST_TOPIC_APPROVED",
          adminId: getActingAdminId(req),
          adminRole: req.adminAccount?.role ?? "unknown",
          targetEntityType: "custom_interest_topic",
          targetEntityId: topic.id,
          context: { slug: topic.slug, status: topic.status },
        });
        res.json({ topic });
      } catch (error) {
        reviewError(res, error);
      }
  });

  app.post("/api/admin/interests/:id/merge", requireAdmin, requireOperatorOrAbove, async (req: any, res) => {
      try {
        const parsed = mergeSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            code: "CUSTOM_INTEREST_MERGE_INVALID",
            message: "请选择要合并到的目标兴趣",
          });
        }
        const result = await mergeCustomInterestTopic(
          req.params.id,
          parsed.data.targetTopicId,
        );
        if (!result.topic) return topicNotFound(res);
        logAdminAudit({
          action: "CUSTOM_INTEREST_TOPIC_MERGED",
          adminId: getActingAdminId(req),
          adminRole: req.adminAccount?.role ?? "unknown",
          targetEntityType: "custom_interest_topic",
          targetEntityId: result.topic.id,
          context: {
            slug: result.topic.slug,
            targetTopicId: parsed.data.targetTopicId,
            targetSlug: result.target?.slug ?? null,
          },
        });
        res.json({ topic: result.topic, target: result.target });
      } catch (error) {
        reviewError(res, error);
      }
  });

  app.post("/api/admin/interests/:id/blacklist", requireAdmin, requireOperatorOrAbove, async (req: any, res) => {
      try {
        const topic = await blacklistCustomInterestTopic(req.params.id);
        if (!topic) return topicNotFound(res);
        logAdminAudit({
          action: "CUSTOM_INTEREST_TOPIC_BLACKLISTED",
          adminId: getActingAdminId(req),
          adminRole: req.adminAccount?.role ?? "unknown",
          targetEntityType: "custom_interest_topic",
          targetEntityId: topic.id,
          context: { slug: topic.slug, status: topic.status },
        });
        res.json({ topic });
      } catch (error) {
        reviewError(res, error);
      }
  });
}
