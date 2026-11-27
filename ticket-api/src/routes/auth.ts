import { Router } from 'express'
import { currentUser, hashPassword, requireAuth, signToken, toAuthUser, USER_SELECT, verifyPassword } from '../auth.js'
import { pool } from '../db.js'
import { rateLimit } from '../rateLimit.js'
import { text } from '../util.js'

export const authRoutes = Router()

authRoutes.post('/login', rateLimit(30, 15 * 60 * 1000), async (req, res, next) => {
  try {
    const username = text(req.body?.username, 100)
    const password = typeof req.body?.password === 'string' ? req.body.password : ''
    const { rows } = await pool.query(`${USER_SELECT} WHERE u.username = $1 AND u.is_active`, [username])
    const hash = rows[0] ? (await pool.query('SELECT password_hash FROM users WHERE id = $1', [rows[0].id])).rows[0].password_hash : ''
    if (!rows[0] || !(await verifyPassword(password, hash))) {
      res.status(401).json({ message: 'Wrong username or password.' })
      return
    }
    res.json({ data: { token: signToken(rows[0].id), user: toAuthUser(rows[0]) } })
  } catch (err) {
    next(err)
  }
})

authRoutes.get('/me', requireAuth(), (_req, res) => {
  res.json({ data: currentUser(res) })
})

authRoutes.post('/change-password', requireAuth(), async (req, res, next) => {
  try {
    const user = currentUser(res)
    const current = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : ''
    const next_ = typeof req.body?.newPassword === 'string' ? req.body.newPassword : ''
    if (next_.length < 8) {
      res.status(400).json({ message: 'The new password must be at least 8 characters.' })
      return
    }
    const { rows } = await pool.query('SELECT password_hash FROM users WHERE id = $1', [user.id])
    if (!(await verifyPassword(current, rows[0].password_hash))) {
      res.status(400).json({ message: 'Your current password is incorrect.' })
      return
    }
    await pool.query('UPDATE users SET password_hash = $1, must_change_password = false WHERE id = $2', [await hashPassword(next_), user.id])
    res.json({ data: { ok: true } })
  } catch (err) {
    next(err)
  }
})
