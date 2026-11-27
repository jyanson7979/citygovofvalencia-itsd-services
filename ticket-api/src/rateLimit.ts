import type { RequestHandler } from 'express'

/** Tiny in-memory limiter (per IP) for login and ticket lookups. */
export function rateLimit(max: number, windowMs: number): RequestHandler {
  const hits = new Map<string, { count: number; reset: number }>()
  return (req, res, next) => {
    const now = Date.now()
    if (hits.size > 2000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k)
    const key = req.ip ?? 'unknown'
    const entry = hits.get(key)
    if (!entry || entry.reset < now) {
      hits.set(key, { count: 1, reset: now + windowMs })
      next()
      return
    }
    if (entry.count >= max) {
      res.status(429).json({ message: 'Too many attempts. Please wait a few minutes and try again.' })
      return
    }
    entry.count += 1
    next()
  }
}
