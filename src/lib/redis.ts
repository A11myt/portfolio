import { Redis } from "@upstash/redis";

/**
 * Upstash client from REDIS_REST_URL / REDIS_REST_TOKEN (custom names, see
 * .env.example), or null when either is unset. Callers decide how to fall
 * back.
 */
export function getRedis(): Redis | null {
  const url = process.env.REDIS_REST_URL;
  const token = process.env.REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return new Redis({ url, token });
}
