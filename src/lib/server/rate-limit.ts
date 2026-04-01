type RateLimitBucket = {
  count: number;
  resetAt: number;
};

const buckets = new Map<string, RateLimitBucket>();

export function checkRateLimit(
  key: string,
  options?: {
    limit?: number;
    windowMs?: number;
  },
) {
  const limit = options?.limit ?? Number(process.env.CREATE_PROJECT_LIMIT ?? 8);
  const windowMs =
    options?.windowMs ?? Number(process.env.CREATE_PROJECT_WINDOW_MS ?? 10 * 60 * 1000);
  const now = Date.now();
  const current = buckets.get(key);

  if (!current || current.resetAt <= now) {
    const next = {
      count: 1,
      resetAt: now + windowMs,
    };
    buckets.set(key, next);

    return {
      allowed: true,
      remaining: Math.max(0, limit - next.count),
      resetAt: next.resetAt,
    };
  }

  if (current.count >= limit) {
    return {
      allowed: false,
      remaining: 0,
      resetAt: current.resetAt,
    };
  }

  current.count += 1;
  buckets.set(key, current);

  return {
    allowed: true,
    remaining: Math.max(0, limit - current.count),
    resetAt: current.resetAt,
  };
}
