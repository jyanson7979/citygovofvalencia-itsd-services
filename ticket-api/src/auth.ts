import { createHmac, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import type { RequestHandler, Response } from 'express'
import { pool } from './db.js'

export const ROLES = ['general_admin', 'section_supervisor', 'it_technician'] as const
export type Role = (typeof ROLES)[number]

export interface AuthUser {
  id: string
  username: string
  fullName: string
  role: Role
  sectionId: string | null
  sectionName: string | null
  mustChangePassword: boolean
}

/* ---------- passwords (scrypt, no extra packages) ---------- */
const scrypt = (password: string, salt: Buffer): Promise<Buffer> =>
  new Promise((resolve, reject) => scryptCb(password, salt, 64, (err, key) => (err ? reject(err) : resolve(key))))

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const key = await scrypt(password, salt)
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, saltHex, keyHex] = stored.split('$')
  if (scheme !== 'scrypt' || !saltHex || !keyHex) return false
  const expected = Buffer.from(keyHex, 'hex')
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'))
  return expected.length === actual.length && timingSafeEqual(expected, actual)
}

/* ---------- signed login tokens (HMAC-SHA256, 12 hours) ---------- */
function loadSecret(): string {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET
  const file = fileURLToPath(new URL('../.auth-secret', import.meta.url))
  try {
    if (existsSync(file)) return readFileSync(file, 'utf8').trim()
    const secret = randomBytes(32).toString('hex')
    writeFileSync(file, secret, { mode: 0o600 })
    return secret
  } catch {
    return randomBytes(32).toString('hex') // tokens simply stop working after a restart
  }
}
const SECRET = loadSecret()
const TOKEN_HOURS = 12

const sign = (body: string) => createHmac('sha256', SECRET).update(body).digest('base64url')

export function signToken(userId: string): string {
  const body = Buffer.from(JSON.stringify({ sub: userId, exp: Date.now() + TOKEN_HOURS * 3_600_000 })).toString('base64url')
  return `${body}.${sign(body)}`
}

function verifyToken(token: string): string | null {
  const [body, sig] = token.split('.')
  if (!body || !sig) return null
  const expected = Buffer.from(sign(body))
  const given = Buffer.from(sig)
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null
  try {
    const { sub, exp } = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as { sub: string; exp: number }
    return typeof sub === 'string' && exp > Date.now() ? sub : null
  } catch {
    return null
  }
}

/* ---------- middleware ---------- */
export const USER_SELECT = `
  SELECT u.id, u.username::text AS username, u.full_name, u.role, u.section_id, s.name::text AS section_name, u.must_change_password
  FROM users u LEFT JOIN sections s ON s.id = u.section_id`

export function toAuthUser(row: Record<string, any>): AuthUser {
  return {
    id: row.id,
    username: row.username,
    fullName: row.full_name,
    role: row.role,
    sectionId: row.section_id,
    sectionName: row.section_name,
    mustChangePassword: row.must_change_password,
  }
}

/** Requires a valid login. Pass roles to restrict who may use the route. */
export const requireAuth = (...roles: Role[]): RequestHandler => async (req, res, next) => {
  try {
    const header = req.headers.authorization ?? ''
    const userId = header.startsWith('Bearer ') ? verifyToken(header.slice(7)) : null
    if (!userId) {
      res.status(401).json({ message: 'Please log in.' })
      return
    }
    const { rows } = await pool.query(`${USER_SELECT} WHERE u.id = $1 AND u.is_active`, [userId])
    if (!rows[0]) {
      res.status(401).json({ message: 'Please log in.' })
      return
    }
    const user = toAuthUser(rows[0])
    if (roles.length && !roles.includes(user.role)) {
      res.status(403).json({ message: "Your account can't do this." })
      return
    }
    res.locals.user = user
    next()
  } catch (err) {
    next(err)
  }
}

export const currentUser = (res: Response): AuthUser => res.locals.user as AuthUser
