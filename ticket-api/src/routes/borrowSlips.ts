import { Router } from 'express'
import { requireAuth } from '../auth.js'
import { pool } from '../db.js'

export const borrowSlips = Router()

const EQUIPMENT_KEYS = ['systemUnit', 'monitor', 'laptop', 'allInOne', 'printer', 'projector', 'accessories', 'other']

type FieldType = 'text' | 'date' | 'equipment'

/** [apiName, column, type]  -  the only fields the API accepts (everything else is ignored). */
const FIELDS: [string, string, FieldType][] = [
  ['office', 'office', 'text'],
  ['name', 'name', 'text'],
  ['date', 'date', 'date'],
  ['equipmentTypes', 'equipment_types', 'equipment'],
  ['otherSpecify', 'other_specify', 'text'],
  ['tagNumber', 'tag_number', 'text'],
  ['serialNumber', 'serial_number', 'text'],
  ['brand', 'brand', 'text'],
  ['model', 'model', 'text'],
  ['parNumber', 'par_number', 'text'],
  ['parAssignedTo', 'par_assigned_to', 'text'],
  ['amount', 'amount', 'text'],
  ['activity', 'activity', 'text'],
  ['activityDate', 'activity_date', 'date'],
  ['purpose', 'purpose', 'text'],
  ['borrowedBy', 'borrowed_by', 'text'],
  ['returnedBy', 'returned_by', 'text'],
  ['returnedDate', 'returned_date', 'date'],
]

const REQUIRED = ['office', 'name', 'activity', 'equipmentTypes']
const MAX_TEXT = 5000

interface Parsed {
  values?: Record<string, unknown>
  error?: string
}

/** Returns { values } or { error }. */
function parseBody(body: unknown): Parsed {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Invalid request body.' }
  const input = body as Record<string, unknown>
  const values: Record<string, unknown> = {}

  for (const [key, column, type] of FIELDS) {
    const raw = input[key]
    if (raw === undefined || raw === null || raw === '') continue

    if (type === 'equipment') {
      if (!Array.isArray(raw) || raw.some((k) => typeof k !== 'string' || !EQUIPMENT_KEYS.includes(k))) {
        return { error: `${key} must be a list of: ${EQUIPMENT_KEYS.join(', ')}.` }
      }
      if (raw.length) values[column] = [...new Set(raw)]
    } else {
      if (typeof raw !== 'string') return { error: `${key} must be text.` }
      const v = raw.trim()
      if (v.length > MAX_TEXT) return { error: `${key} is too long.` }
      if (type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return { error: `${key} must be a valid date.` }
      if (v) values[column] = v
    }
  }

  for (const key of REQUIRED) {
    const column = FIELDS.find(([k]) => k === key)![1]
    if (!values[column]) return { error: `${key} is required.` }
  }
  return { values }
}

const toCamel = (s: string) => s.replace(/_([a-z])/g, (_: string, c: string) => c.toUpperCase())
const mapRow = (row: Record<string, unknown>) => Object.fromEntries(Object.entries(row).map(([k, v]) => [toCamel(k), v]))

borrowSlips.post('/', async (req, res, next) => {
  const client = await pool.connect()
  try {
    const { values, error } = parseBody(req.body)
    if (error || !values) {
      res.status(400).json({ message: error })
      return
    }
    const refNo = typeof req.body.refNo === 'string' ? req.body.refNo.trim().toUpperCase() : ''
    if (!refNo) {
      res.status(400).json({ message: 'Enter the reference number of your accepted request letter first.' })
      return
    }

    await client.query('BEGIN')
    const found = await client.query('SELECT id, status FROM borrow_requests WHERE ref_no = $1 FOR UPDATE', [refNo])
    const request = found.rows[0]
    const problem = !request
      ? 'No request letter found with that reference number.'
      : request.status === 'pending'
        ? 'Your request letter has not been accepted by the admin yet.'
        : request.status === 'rejected'
          ? 'That request letter was rejected, so a borrow slip cannot be filled out.'
          : request.status !== 'accepted'
            ? 'A borrow slip was already submitted for that request.'
            : ''
    if (problem) {
      await client.query('ROLLBACK')
      res.status(request ? 409 : 404).json({ message: problem })
      return
    }

    const columns = [...Object.keys(values), 'borrow_request_id']
    const params = columns.map((_, i) => `$${i + 1}`)
    const { rows } = await client.query(
      `INSERT INTO borrow_slips (${columns.join(', ')}) VALUES (${params.join(', ')}) RETURNING *`,
      [...Object.keys(values).map((c) => values[c]), request.id],
    )
    await client.query("UPDATE borrow_requests SET status = 'slip_submitted', updated_at = now() WHERE id = $1", [request.id])
    await client.query('COMMIT')
    res.status(201).json({ data: mapRow(rows[0]) })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined)
    next(err)
  } finally {
    client.release()
  }
})

borrowSlips.get('/', requireAuth('general_admin'), async (_req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM borrow_slips ORDER BY created_at DESC LIMIT 500')
    res.json({ data: rows.map(mapRow) })
  } catch (err) {
    next(err)
  }
})
