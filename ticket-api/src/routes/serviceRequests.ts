import { Router } from 'express'
import { requireAuth } from '../auth.js'
import { pool } from '../db.js'

export const serviceRequests = Router()

type FieldType = 'text' | 'date' | 'datetime' | 'boolean' | readonly string[]

/** [apiName, column, type]  -  the only fields the API accepts (everything else is ignored). */
const FIELDS: [string, string, FieldType][] = [
  ['isrfNo', 'isrf_no', 'text'],
  ['office', 'office', 'text'],
  ['contactNumber', 'contact_number', 'text'],
  ['name', 'name', 'text'],
  ['date', 'date', 'date'],
  ['tagNumber', 'tag_number', 'text'],
  ['requestDetails', 'request_details', 'text'],
  ['withPowerCord', 'with_power_cord', ['yes', 'no']],
  ['level', 'level', ['1', '2', '3']],
  ['serviceType', 'service_type', 'text'],
  ['category', 'category', 'text'],
  ['equipment', 'equipment', 'text'],
  ['diagnosis', 'diagnosis', 'text'],
  ['action', 'action', 'text'],
  ['accomplishedAt', 'accomplished_at', 'datetime'],
  ['resolved', 'resolved', 'boolean'],
  ['partsReplacement', 'parts_replacement', 'boolean'],
  ['partsSpecify', 'parts_specify', 'text'],
  ['underWarranty', 'under_warranty', 'boolean'],
  ['disposal', 'disposal', 'boolean'],
  ['others', 'others', 'boolean'],
  ['techName', 'tech_name', 'text'],
  ['techSignature', 'tech_signature', 'text'],
  ['releasedDate', 'released_date', 'date'],
  ['releasedBy', 'released_by', 'text'],
]

const REQUIRED = ['office', 'name', 'requestDetails']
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

    if (type === 'boolean') {
      if (typeof raw !== 'boolean') return { error: `${key} must be true or false.` }
      values[column] = raw
    } else if (Array.isArray(type)) {
      if (typeof raw !== 'string' || !type.includes(raw)) return { error: `${key} must be one of: ${type.join(', ')}.` }
      values[column] = raw
    } else {
      if (typeof raw !== 'string') return { error: `${key} must be text.` }
      const v = raw.trim()
      if (v.length > MAX_TEXT) return { error: `${key} is too long.` }
      if (type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return { error: `${key} must be a valid date.` }
      if (type === 'datetime' && Number.isNaN(new Date(v).getTime())) return { error: `${key} must be a valid date and time.` }
      values[column] = v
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

serviceRequests.post('/', async (req, res, next) => {
  try {
    const { values, error } = parseBody(req.body)
    if (error || !values) {
      res.status(400).json({ message: error })
      return
    }

    const columns = Object.keys(values)
    const params = columns.map((_, i) => `$${i + 1}`)
    const { rows } = await pool.query(
      `INSERT INTO service_requests (${columns.join(', ')}) VALUES (${params.join(', ')}) RETURNING *`,
      columns.map((c) => values[c]),
    )
    res.status(201).json({ data: mapRow(rows[0]) })
  } catch (err) {
    next(err)
  }
})

serviceRequests.get('/', requireAuth('general_admin'), async (_req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT * FROM service_requests ORDER BY created_at DESC LIMIT 500')
    res.json({ data: rows.map(mapRow) })
  } catch (err) {
    next(err)
  }
})
