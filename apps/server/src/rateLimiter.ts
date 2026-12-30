export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const DEFAULT_WINDOW_MS = 60_000;

/**
 * Sliding-window in-memory rate limiter keyed by agentId.
 */
export class AgentRateLimiter {
  private readonly windowMs: number;
  private readonly now: () => number;
  private readonly hits = new Map<string, number[]>();

  constructor(options: { windowMs?: number; now?: () => number } = {}) {
    this.windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
    this.now = options.now ?? (() => Date.now());
  }

  check(agentId: string, limitPerMinute: number): RateLimitResult {
    const currentTime = this.now();
    const cutoff = currentTime - this.windowMs;
    const recent = (this.hits.get(agentId) ?? []).filter((ts) => ts > cutoff);

    if (recent.length >= limitPerMinute) {
      this.hits.set(agentId, recent);
      const oldest = recent[0] ?? currentTime;
      const retryAfterMs = Math.max(1_000, oldest + this.windowMs - currentTime);
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1_000),
      };
    }

    recent.push(currentTime);
    this.hits.set(agentId, recent);
    return {
      allowed: true,
      remaining: Math.max(0, limitPerMinute - recent.length),
      retryAfterSeconds: 0,
    };
  }

  reset(agentId?: string): void {
    if (agentId) {
      this.hits.delete(agentId);
      return;
    }
    this.hits.clear();
  }
}
