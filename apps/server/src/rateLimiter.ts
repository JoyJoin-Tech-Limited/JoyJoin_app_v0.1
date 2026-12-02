/**
 * Rate Limiter Middleware
 * 
 * Simple in-memory rate limiting for AI-powered endpoints
 * 
 * TODO: Migrate to Redis-backed rate limiting for horizontal scalability.
 * The current in-memory Map will not share state across multiple server instances,
 * allowing distributed attackers to bypass limits by hitting different processes.
 * Consider packages like `rate-limit-redis` or moving rate limiting to the API gateway.
 */

import { Request, Response, NextFunction } from 'express';

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimitStore = new Map<string, RateLimitEntry>();

const CLEANUP_INTERVAL_MS = 60000;
const cleanupInterval = setInterval(() => {
  const now = Date.now();
  const keysToDelete: string[] = [];
  
  // Collect expired entries
  for (const [key, entry] of rateLimitStore.entries()) {
    if (now > entry.resetTime) {
      keysToDelete.push(key);
    }
  }
  
  // Batch delete
  for (const key of keysToDelete) {
    rateLimitStore.delete(key);
  }
  
  if (keysToDelete.length > 0) {
    console.log(`[RateLimiter] Cleaned up ${keysToDelete.length} expired entries`);
  }
}, CLEANUP_INTERVAL_MS);

// Do not keep the Node process alive solely for cache cleanup. This also
// avoids accumulating process-level listeners under test/hot module reloads.
cleanupInterval.unref?.();

interface RateLimitConfig {
  windowMs: number;
  maxRequests: number;
  keyPrefix?: string;
  keyResolver?: (req: Request) => string;
  errorCode?: string;
}

export function createRateLimiter(config: RateLimitConfig) {
  const { windowMs, maxRequests, keyPrefix = 'rl', keyResolver, errorCode } = config;

  return (req: Request, res: Response, next: NextFunction) => {
    const userId = keyResolver?.(req) ||
                   (req as any).session?.userId ||
                   (req as any).user?.id ||
                   req.ip ||
                   'anonymous';
    
    const key = `${keyPrefix}:${userId}`;
    const now = Date.now();
    
    let entry = rateLimitStore.get(key);
    
    if (!entry || now > entry.resetTime) {
      entry = {
        count: 1,
        resetTime: now + windowMs,
      };
      rateLimitStore.set(key, entry);
      return next();
    }
    
    if (entry.count >= maxRequests) {
      const retryAfter = Math.ceil((entry.resetTime - now) / 1000);
      res.set('Retry-After', String(retryAfter));
      return res.status(429).json({
        ...(errorCode ? { code: errorCode } : {}),
        message: '请求过于频繁，请稍后再试',
        retryAfterSeconds: retryAfter,
      });
    }
    
    entry.count++;
    rateLimitStore.set(key, entry);
    next();
  };
}

export const aiEndpointLimiter = createRateLimiter({
  windowMs: 60000,
  maxRequests: 10,
  keyPrefix: 'ai',
});

export const kpiEndpointLimiter = createRateLimiter({
  windowMs: 60000,
  maxRequests: 30,
  keyPrefix: 'kpi',
});

/**
 * Auth endpoint limiter — applied to WeChat login, phone auth, etc.
 * Conservative limit for beta: 20 attempts per minute per IP/user.
 */
export const authEndpointLimiter = createRateLimiter({
  windowMs: 60000,
  maxRequests: 20,
  keyPrefix: 'auth',
});

/**
 * Payment endpoint limiter — applied to payment creation and subscription renewal.
 * Prevents abuse of payment creation while keeping normal user flows unblocked.
 */
export const paymentEndpointLimiter = createRateLimiter({
  windowMs: 60000,
  maxRequests: 10,
  keyPrefix: 'pay',
});

/**
 * Tencent Maps proxy limiter. These endpoints consume a metered upstream
 * service, so keep the budget per authenticated user instead of per keyword
 * or coordinate.
 */
export const geoEndpointLimiter = createRateLimiter({
  windowMs: 60000,
  maxRequests: 60,
  keyPrefix: 'geo',
});

/**
 * Hidden Flash encounter lookup is deliberately much tighter than ordinary
 * map traffic. The key includes the appearance so repeated synthetic points
 * cannot cheaply probe one NPC's hidden location.
 */
export const flashLocateEndpointLimiter = createRateLimiter({
  windowMs: 10 * 60 * 1000,
  maxRequests: 360,
  keyPrefix: 'flash-locate',
  keyResolver: (req) => {
    const actor = (req as any).session?.userId || (req as any).user?.id || req.ip || 'anonymous';
    return `${actor}:${req.params.id || 'unknown'}`;
  },
  errorCode: 'FLASH_LOCATE_RATE_LIMITED',
});

/**
 * Login-free location bootstrap limiter. Reverse geocoding and IP lookup are
 * intentionally public so the landing/onboarding flow can establish a city,
 * but they still consume the metered Tencent Maps key. Always budget these by
 * client IP, even when an optional session happens to be present.
 */
export const publicGeoEndpointLimiter = createRateLimiter({
  windowMs: 60000,
  maxRequests: 60,
  keyPrefix: 'geo-public',
  keyResolver: (req) => req.ip || req.socket.remoteAddress || 'anonymous',
});

/**
 * Webhook endpoint limiter — applied to /api/webhooks/wechat-pay.
 * WeChat Pay may retry failed deliveries; allow a reasonable burst.
 */
export const webhookEndpointLimiter = createRateLimiter({
  windowMs: 60000,
  maxRequests: 120,
  keyPrefix: 'wh',
});

/**
 * Moment Card PNG endpoint limiter — canvas rendering is CPU/memory intensive.
 * Allow 5 requests per minute per user; bursts are unlikely for share cards.
 */
export const momentCardLimiter = createRateLimiter({
  windowMs: 60000,
  maxRequests: 5,
  keyPrefix: 'mc',
});

/**
 * Host-only icebreaker agent decision limiter (M1 copilot). An accepted Ask
 * can trigger an LLM-backed topic regeneration, so retries need a budget even
 * though the action itself is idempotent by `idempotencyKey`. 20 per minute
 * leaves room for a genuine 6s-timeout retry loop while bounding cost.
 */
export const icebreakerAgentLimiter = createRateLimiter({
  windowMs: 60000,
  maxRequests: 20,
  keyPrefix: 'ib-agent',
  errorCode: 'ICEBREAKER_AGENT_RATE_LIMITED',
});

/**
 * Animated share-clip limiter — canvas frames + ffmpeg are significantly
 * heavier than a single PNG. Allow 2 requests per minute per user.
 */
export const shareClipLimiter = createRateLimiter({
  windowMs: 60000,
  maxRequests: 2,
  keyPrefix: 'sclip',
});

/**
 * Share QR-code limiter — one wxacode round-trip per share tap; results are
 * cached per referral code, so 5/min per user is generous headroom.
 */
export const shareQrCodeLimiter = createRateLimiter({
  windowMs: 60000,
  maxRequests: 5,
  keyPrefix: 'sqr',
});

/**
 * Chat-report submission limiter — bounds abuse-report flooding. Same shape
 * as the reports-domain limiter (routes/domains/reports.ts): 5 submissions
 * per user per 5 minutes.
 */
export const chatReportSubmissionLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000, // 5 minutes
  maxRequests: 5, // 5 reports per user per window
  keyPrefix: 'chatReports',
});

/**
 * Custom-interest submission limiter — each write can create a reviewable
 * topic row. Keep the same 5-per-5-minutes budget as chat reports so a
 * scribble-and-retry loop cannot fill the admin review queue.
 */
export const customInterestSubmissionLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  maxRequests: 5,
  keyPrefix: 'customInterests',
  errorCode: 'CUSTOM_INTEREST_RATE_LIMITED',
});

/**
 * Public duo-invite lookup limiter (GET /api/duo-invites/:code). The endpoint
 * is unauthenticated so it can render the share landing banner, but it leaks
 * an inviter's display name per valid code — budget by client IP.
 */
export const duoInviteLookupLimiter = createRateLimiter({
  windowMs: 60000,
  maxRequests: 30,
  keyPrefix: 'duo-lookup',
  keyResolver: (req) => req.ip || req.socket.remoteAddress || 'anonymous',
  errorCode: 'DUO_LOOKUP_RATE_LIMITED',
});

/**
 * Public guest event-preview limiter (GET /api/event-pools/guest-preview,
 * 对标平台 AC-08). Unauthenticated landing-page surface — always budget by client
 * IP, never by a session that may not exist for guests.
 */
export const guestEventPreviewLimiter = createRateLimiter({
  windowMs: 60000,
  maxRequests: 30,
  keyPrefix: 'guest-preview',
  keyResolver: (req) => req.ip || req.socket.remoteAddress || 'anonymous',
  errorCode: 'GUEST_EVENT_PREVIEW_RATE_LIMITED',
});
