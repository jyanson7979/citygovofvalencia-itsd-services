import { Router } from 'express'
import { pool } from '../db.js'
import { rateLimit } from '../rateLimit.js'
import { text } from '../util.js'

/** Public ticket tracking. The reference number (with its random ending) is the key to a ticket. */
export const track = Router()
track.use(rateLimit(200, 10 * 60 * 1000))

const normalize = (raw: string) => raw.trim().toUpperCase()

async function findSR(ref: string) {
  const { rows } = await pool.query(
    `SELECT r.*, s.name::text AS section_name, t.full_name AS technician_name
     FROM service_requests r LEFT JOIN sections s ON s.id = r.section_id LEFT JOIN users t ON t.id = r.technician_id
     WHERE r.ticket_no = $1`,
    [ref],
  )
  return rows[0] as Record<string, any> | undefined
}

async function findBR(ref: string) {
  const { rows } = await pool.query('SELECT * FROM borrow_requests WHERE ref_no = $1', [ref])
  return rows[0] as Record<string, any> | undefined
}

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null)

function viewSR(r: Record<string, any>) {
  return {
    kind: 'service-request',
    refNo: r.ticket_no,
    status: r.status,
    office: r.office,
    name: r.name,
    summary: r.request_details,
    rejectReason: r.reject_reason,
    remarks: r.remarks,
    handledBy: r.tech_name ?? r.technician_name,
    section: r.section_name,
    times: {
      submitted: iso(r.created_at),
      accepted: iso(r.accepted_at),
      assigned: iso(r.assigned_at),
      inProgress: iso(r.started_at),
      completed: iso(r.accomplished_at),
      received: iso(r.received_at),
      rejected: iso(r.rejected_at),
    },
  }
}

function viewBR(r: Record<string, any>) {
  return {
    kind: 'borrow-slip',
    refNo: r.ref_no,
    status: r.status,
    office: r.office,
    name: r.name,
    summary: r.equipment_requested,
    activity: r.activity,
    activityDate: r.activity_date,
    purpose: r.purpose,
    rejectReason: r.reject_reason,
    times: {
      submitted: iso(r.created_at),
      accepted: iso(r.reviewed_at),
      released: iso(r.released_at),
      returned: iso(r.returned_at),
      clientSigned: iso(r.client_signed_at),
      completed: iso(r.completed_at),
      rejected: r.status === 'rejected' ? iso(r.reviewed_at) : null,
    },
  }
}

track.get('/:ref', async (req, res, next) => {
  try {
    const ref = normalize(req.params.ref)
    const row = ref.startsWith('SR-') ? await findSR(ref) : ref.startsWith('BR-') ? await findBR(ref) : undefined
    if (!row) return void res.status(404).json({ message: 'No ticket found with that reference number.' })
    res.json({ data: ref.startsWith('SR-') ? viewSR(row) : viewBR(row) })
  } catch (err) {
    next(err)
  }
})

// Service Request Form: "Client Received"
track.post('/:ref/received', async (req, res, next) => {
  try {
    const name = text(req.body?.name, 255)
    if (!name) return void res.status(400).json({ message: 'Please type your name to confirm.' })
    const { rowCount } = await pool.query(
      "UPDATE service_requests SET status = 'received', received_by = $1, received_at = now(), updated_at = now() WHERE ticket_no = $2 AND status = 'completed'",
      [name, normalize(req.params.ref)],
    )
    if (!rowCount) return void res.status(409).json({ message: "This ticket isn't waiting for your confirmation." })
    res.json({ data: viewSR((await findSR(normalize(req.params.ref)))!) })
  } catch (err) {
    next(err)
  }
})

// Borrow Slip: the client signs the receiving section after returning the item
track.post('/:ref/sign-receiving', async (req, res, next) => {
  try {
    const name = text(req.body?.name, 255)
    if (!name) return void res.status(400).json({ message: 'Please type your name to sign.' })
    const ref = normalize(req.params.ref)
    const client = await pool.connect()
    try {
      await client.query('BEGIN')
      const { rows } = await client.query(
        "UPDATE borrow_requests SET status = 'client_signed', client_signed_by = $1, client_signed_at = now(), updated_at = now() WHERE ref_no = $2 AND status = 'returned' RETURNING id",
        [name, ref],
      )
      if (!rows[0]) {
        await client.query('ROLLBACK')
        return void res.status(409).json({ message: "The item hasn't been marked as returned yet, or it was already signed." })
      }
      await client.query('UPDATE borrow_slips SET returned_by = $1, updated_at = now() WHERE borrow_request_id = $2', [name, rows[0].id])
      await client.query('COMMIT')
    } catch (err) {
      await client.query('ROLLBACK').catch(() => undefined)
      throw err
    } finally {
      client.release()
    }
    res.json({ data: viewBR((await findBR(ref))!) })
  } catch (err) {
    next(err)
  }
})
