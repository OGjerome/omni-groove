import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/**
 * Limitation des requêtes.
 * - Avec UPSTASH_REDIS_REST_URL / UPSTASH_REDIS_REST_TOKEN : compteur partagé
 *   entre toutes les instances (recommandé en production).
 * - Sans : repli en mémoire, par instance (protection partielle).
 */

export type LimitName = "api" | "export" | "search" | "auth";

const RULES: Record<LimitName, { limit: number; windowSec: number }> = {
  api: { limit: 60, windowSec: 60 },
  search: { limit: 30, windowSec: 60 },
  export: { limit: 10, windowSec: 60 },
  auth: { limit: 20, windowSec: 60 },
};

const hasUpstash = Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
const redis = hasUpstash ? Redis.fromEnv() : null;

const upstash = redis
  ? (Object.fromEntries(
      (Object.keys(RULES) as LimitName[]).map((name) => [
        name,
        new Ratelimit({
          redis,
          prefix: `omnigroove:${name}`,
          limiter: Ratelimit.slidingWindow(RULES[name].limit, `${RULES[name].windowSec} s`),
        }),
      ])
    ) as Record<LimitName, Ratelimit>)
  : null;

const memory = new Map<string, { count: number; reset: number }>();

function memoryLimit(name: LimitName, id: string) {
  const { limit, windowSec } = RULES[name];
  const key = `${name}:${id}`;
  const now = Date.now();
  const entry = memory.get(key);
  if (!entry || entry.reset < now) {
    memory.set(key, { count: 1, reset: now + windowSec * 1000 });
    if (memory.size > 10_000) memory.clear();
    return { success: true, limit, remaining: limit - 1, reset: now + windowSec * 1000 };
  }
  entry.count++;
  return { success: entry.count <= limit, limit, remaining: Math.max(0, limit - entry.count), reset: entry.reset };
}

export async function rateLimit(name: LimitName, id: string) {
  if (upstash) {
    try {
      const r = await upstash[name].limit(id);
      return { success: r.success, limit: r.limit, remaining: r.remaining, reset: r.reset };
    } catch (err) {
      console.error("Rate limit Upstash indisponible, repli mémoire:", err);
    }
  }
  return memoryLimit(name, id);
}

export function limitNameFor(pathname: string, method: string): LimitName {
  if (pathname.startsWith("/api/auth")) return "auth";
  if (pathname.startsWith("/api/spotify/export") || pathname.startsWith("/api/export/")) return "export";
  if (pathname.endsWith("/match")) return "export";
  if (pathname.startsWith("/api/search") || pathname.includes("/search")) return "search";
  if (method === "GET") return "api";
  return "api";
}
