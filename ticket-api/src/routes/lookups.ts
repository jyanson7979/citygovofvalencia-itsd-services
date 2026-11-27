import { Router } from 'express'
import type { RequestHandler } from 'express'
import { pool } from '../db.js'

export const lookups = Router()

const listActive = (table: 'offices' | 'categories'): RequestHandler => async (_req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, name::text AS name FROM ${table} WHERE is_active ORDER BY name`,
    )
    res.json({ data: rows })
  } catch (err) {
    next(err)
  }
}

lookups.get('/offices', listActive('offices'))
lookups.get('/categories', listActive('categories'))
