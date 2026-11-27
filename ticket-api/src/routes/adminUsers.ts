import { Router } from 'express'
import { hashPassword, requireAuth, ROLES } from '../auth.js'
import type { Role } from '../auth.js'
import { pool } from '../db.js'
import { camelize, isUuid, text } from '../util.js'

export const adminUsers = Router()

const USER_ROWS = `
  SELECT u.id, u.username::text AS username, u.full_name, u.role, u.section_id, s.name::text AS section_name, u.is_active, u.created_at
  FROM users u LEFT JOIN sections s ON s.id = u.section_id`

adminUsers.get('/sections', requireAuth(), async (_req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT id, name::text AS name FROM sections WHERE is_active ORDER BY name')
    res.json({ data: rows })
  } catch (err) {
    next(err)
  }
})

/** Active technicians, used by supervisors when assigning a ticket. */
adminUsers.get('/technicians', requireAuth('general_admin', 'section_supervisor'), async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`${USER_ROWS} WHERE u.role = 'it_technician' AND u.is_active ORDER BY u.full_name`)
    res.json({ data: camelize(rows) })
  } catch (err) {
    next(err)
  }
})

adminUsers.get('/users', requireAuth('general_admin'), async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`${USER_ROWS} ORDER BY u.created_at`)
    res.json({ data: camelize(rows) })
  } catch (err) {
    next(err)
  }
})

adminUsers.post('/users', requireAuth('general_admin'), async (req, res, next) => {
  try {
    const username = text(req.body?.username, 30)
    const fullName = text(req.body?.fullName, 255)
    const role = text(req.body?.role, 30) as Role
    const sectionId = req.body?.sectionId || null
    const password = typeof req.body?.password === 'string' ? req.body.password : ''

    if (!/^[a-z0-9._-]{3,30}$/i.test(username)) return void res.status(400).json({ message: 'Username must be 3-30 letters, numbers, dot, dash or underscore.' })
    if (!fullName) return void res.status(400).json({ message: 'Full name is required.' })
    if (!ROLES.includes(role)) return void res.status(400).json({ message: 'Choose a valid role.' })
    if (password.length < 8) return void res.status(400).json({ message: 'Password must be at least 8 characters.' })
    if (role !== 'general_admin' && !isUuid(sectionId)) return void res.status(400).json({ message: 'Choose a section for this account.' })

    await pool.query(
      'INSERT INTO users (username, full_name, role, section_id, password_hash, must_change_password) VALUES ($1, $2, $3, $4, $5, true)',
      [username, fullName, role, role === 'general_admin' ? null : sectionId, await hashPassword(password)],
    )
    res.status(201).json({ data: { ok: true } })
  } catch (err) {
    if ((err as { code?: string }).code === '23505') return void res.status(409).json({ message: 'That username is already taken.' })
    next(err)
  }
})

adminUsers.patch('/users/:id', requireAuth('general_admin'), async (req, res, next) => {
  try {
    const id = req.params.id
    if (!isUuid(id)) return void res.status(404).json({ message: 'Account not found.' })
    const sets: string[] = []
    const params: unknown[] = []
    const add = (column: string, value: unknown) => {
      params.push(value)
      sets.push(`${column} = $${params.length}`)
    }

    if (typeof req.body?.isActive === 'boolean') {
      if (!req.body.isActive && id === res.locals.user.id) return void res.status(400).json({ message: "You can't deactivate your own account." })
      add('is_active', req.body.isActive)
    }
    if (req.body?.password !== undefined) {
      const password = typeof req.body.password === 'string' ? req.body.password : ''
      if (password.length < 8) return void res.status(400).json({ message: 'Password must be at least 8 characters.' })
      add('password_hash', await hashPassword(password))
      add('must_change_password', true)
    }
    if (req.body?.role !== undefined) {
      if (!ROLES.includes(req.body.role)) return void res.status(400).json({ message: 'Choose a valid role.' })
      if (id === res.locals.user.id && req.body.role !== 'general_admin') return void res.status(400).json({ message: "You can't change your own role." })
      add('role', req.body.role)
    }
    if (req.body?.sectionId !== undefined) {
      if (req.body.sectionId !== null && !isUuid(req.body.sectionId)) return void res.status(400).json({ message: 'Choose a valid section.' })
      add('section_id', req.body.sectionId)
    }
    if (!sets.length) return void res.status(400).json({ message: 'Nothing to update.' })

    params.push(id)
    const { rowCount } = await pool.query(`UPDATE users SET ${sets.join(', ')} WHERE id = $${params.length}`, params)
    if (!rowCount) return void res.status(404).json({ message: 'Account not found.' })
    res.json({ data: { ok: true } })
  } catch (err) {
    next(err)
  }
})
