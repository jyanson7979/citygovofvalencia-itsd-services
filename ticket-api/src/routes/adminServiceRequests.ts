import { Router } from 'express'
import type { Request, Response } from 'express'
import { currentUser, requireAuth } from '../auth.js'
import { pool } from '../db.js'
import { camelize, isUuid, text } from '../util.js'

export const adminServiceRequests = Router()

const SELECT = `
  SELECT r.*, s.name::text AS section_name, t.full_name AS technician_name
  FROM service_requests r
  LEFT JOIN sections s ON s.id = r.section_id
  LEFT JOIN users t ON t.id = r.technician_id`

const BUSY = "This ticket can't be changed at its current stage. Someone may have updated it, so please refresh."

async function load(id: string) {
  const { rows } = await pool.query(`${SELECT} WHERE r.id = $1`, [id])
  return rows[0] as Record<string, any> | undefined
}

/** Moves a ticket forward only if it is still in one of the `from` stages. */
async function move(res: Response, id: string, from: string[], assignments: string, params: unknown[]) {
  const n = params.length
  const { rowCount } = await pool.query(
    `UPDATE service_requests SET ${assignments}, updated_at = now() WHERE id = $${n + 1} AND status = ANY($${n + 2})`,
    [...params, id, from],
  )
  if (!rowCount) {
    res.status(409).json({ message: BUSY })
    return
  }
  res.json({ data: camelize(await load(id)) })
}

/** Loads the ticket from :id, or answers 404. */
async function ticketOr404(id: string, res: Response) {
  const row = isUuid(id) ? await load(id) : undefined
  if (!row) res.status(404).json({ message: 'Ticket not found.' })
  return row
}

// Who sees what: the General Administrator sees everything, a Section Supervisor sees accepted tickets
// waiting for assignment plus their section's tickets, and an IT Technician sees only their own jobs.
adminServiceRequests.get('/', requireAuth(), async (req, res, next) => {
  try {
    const user = currentUser(res)
    const params: unknown[] = []
    const where: string[] = []
    if (user.role === 'section_supervisor') {
      params.push(user.sectionId)
      where.push(`(r.status = 'accepted' OR r.section_id = $${params.length})`)
    } else if (user.role === 'it_technician') {
      params.push(user.id)
      where.push(`r.technician_id = $${params.length}`)
    }
    const { rows } = await pool.query(`${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY r.created_at DESC LIMIT 500`, params)
    res.json({ data: camelize(rows) })
  } catch (err) {
    next(err)
  }
})

// General Administrator: accept or reject
adminServiceRequests.post('/:id/accept', requireAuth('general_admin'), async (req, res, next) => {
  try {
    if (!(await ticketOr404(req.params.id, res))) return
    await move(res, req.params.id, ['pending'], 'status = $1, accepted_at = now(), accepted_by = $2', ['accepted', currentUser(res).fullName])
  } catch (err) {
    next(err)
  }
})

adminServiceRequests.post('/:id/reject', requireAuth('general_admin'), async (req, res, next) => {
  try {
    const reason = text(req.body?.reason, 500)
    if (!reason) return void res.status(400).json({ message: 'Please type the reason for rejecting.' })
    if (!(await ticketOr404(req.params.id, res))) return
    await move(res, req.params.id, ['pending'], 'status = $1, reject_reason = $2, rejected_by = $3, rejected_at = now()', ['rejected', reason, currentUser(res).fullName])
  } catch (err) {
    next(err)
  }
})

// Section Supervisor: assign to a section and a technician
adminServiceRequests.post('/:id/assign', requireAuth('general_admin', 'section_supervisor'), async (req, res, next) => {
  try {
    const { sectionId, technicianId } = req.body ?? {}
    if (!isUuid(sectionId) || !isUuid(technicianId)) return void res.status(400).json({ message: 'Choose a section and a technician.' })
    const tech = await pool.query("SELECT 1 FROM users WHERE id = $1 AND role = 'it_technician' AND is_active AND section_id = $2", [technicianId, sectionId])
    if (!tech.rowCount) return void res.status(400).json({ message: 'That technician is not in the chosen section.' })
    if (!(await ticketOr404(req.params.id, res))) return
    await move(res, req.params.id, ['accepted', 'assigned'], 'status = $1, section_id = $2, technician_id = $3, assigned_by = $4, assigned_at = now()', [
      'assigned',
      sectionId,
      technicianId,
      currentUser(res).fullName,
    ])
  } catch (err) {
    next(err)
  }
})

// IT Technician: start and complete the job
async function ownTicket(req: Request, res: Response) {
  const row = await ticketOr404(req.params.id, res)
  if (!row) return null
  const user = currentUser(res)
  if (user.role !== 'general_admin' && row.technician_id !== user.id) {
    res.status(403).json({ message: 'This ticket is assigned to another technician.' })
    return null
  }
  return row
}

adminServiceRequests.post('/:id/start', requireAuth('it_technician', 'general_admin'), async (req, res, next) => {
  try {
    if (!(await ownTicket(req, res))) return
    await move(res, req.params.id, ['assigned'], 'status = $1, started_at = now()', ['in_progress'])
  } catch (err) {
    next(err)
  }
})

adminServiceRequests.post('/:id/complete', requireAuth('it_technician', 'general_admin'), async (req, res, next) => {
  try {
    const remarks = text(req.body?.remarks)
    if (!remarks) return void res.status(400).json({ message: 'Please provide your remarks before completing.' })
    if (!(await ownTicket(req, res))) return
    await move(
      res,
      req.params.id,
      ['in_progress'],
      `status = $1, remarks = $2, diagnosis = COALESCE(NULLIF($3, ''), diagnosis), action = COALESCE(NULLIF($4, ''), action), resolved = $5,
       accomplished_at = now(), tech_name = (SELECT full_name FROM users WHERE id = service_requests.technician_id)`,
      ['completed', remarks, text(req.body?.diagnosis), text(req.body?.action), req.body?.resolved === true],
    )
  } catch (err) {
    next(err)
  }
})

// Client received (the requester normally confirms this on the Track page; the admin can do it on their behalf)
adminServiceRequests.post('/:id/received', requireAuth('general_admin'), async (req, res, next) => {
  try {
    if (!(await ticketOr404(req.params.id, res))) return
    await move(res, req.params.id, ['completed'], 'status = $1, received_at = now(), received_by = $2', ['received', `${currentUser(res).fullName} (for the client)`])
  } catch (err) {
    next(err)
  }
})
