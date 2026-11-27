import { Router } from 'express'
import type { Response } from 'express'
import { currentUser, requireAuth } from '../auth.js'
import { pool } from '../db.js'
import { camelize, isUuid, text } from '../util.js'

/** General Administrator: the Borrow Slip process, step by step. */
export const adminBorrowRequests = Router()
adminBorrowRequests.use(requireAuth('general_admin'))

const SELECT = `
  SELECT r.*, (SELECT row_to_json(s) FROM borrow_slips s WHERE s.borrow_request_id = r.id ORDER BY s.created_at DESC LIMIT 1) AS slip
  FROM borrow_requests r`

const BUSY = "This request can't be changed at its current stage. Someone may have updated it, so please refresh."

async function load(id: string) {
  const { rows } = await pool.query(`${SELECT} WHERE r.id = $1`, [id])
  return rows[0] as Record<string, any> | undefined
}

/**
 * Moves a request forward only if it is still in the `from` stage, and optionally updates its borrow slip
 * (slipSql uses $1 for the request id and $2.. for slipParams) in the same transaction.
 */
async function move(res: Response, id: string, from: string, to: string, assignments: string, params: unknown[], slipSql?: string, slipParams: unknown[] = []) {
  if (!isUuid(id)) return void res.status(404).json({ message: 'Request not found.' })
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const n = params.length
    const { rowCount } = await client.query(
      `UPDATE borrow_requests SET status = $${n + 3}, ${assignments}, updated_at = now() WHERE id = $${n + 1} AND status = $${n + 2}`,
      [...params, id, from, to],
    )
    if (!rowCount) {
      await client.query('ROLLBACK')
      const exists = await load(id)
      return void res.status(exists ? 409 : 404).json({ message: exists ? BUSY : 'Request not found.' })
    }
    if (slipSql) await client.query(slipSql, [id, ...slipParams])
    await client.query('COMMIT')
    res.json({ data: camelize(await load(id)) })
  } catch (err) {
    await client.query('ROLLBACK').catch(() => undefined)
    throw err
  } finally {
    client.release()
  }
}

adminBorrowRequests.get('/', async (_req, res, next) => {
  try {
    const { rows } = await pool.query(`${SELECT} ORDER BY r.created_at DESC LIMIT 500`)
    res.json({ data: camelize(rows) })
  } catch (err) {
    next(err)
  }
})

// Step 2: the admin reviews the request letter. Accept if the item is available, reject if it is not or already borrowed.
adminBorrowRequests.post('/:id/accept', async (req, res, next) => {
  try {
    await move(res, req.params.id, 'pending', 'accepted', 'reviewed_by = $1, reviewed_at = now()', [currentUser(res).fullName])
  } catch (err) {
    next(err)
  }
})

adminBorrowRequests.post('/:id/reject', async (req, res, next) => {
  try {
    const reason = text(req.body?.reason, 500)
    if (!reason) return void res.status(400).json({ message: 'Please type the reason (item unavailable or already borrowed).' })
    await move(res, req.params.id, 'pending', 'rejected', 'reviewed_by = $1, reviewed_at = now(), reject_reason = $2', [currentUser(res).fullName, reason])
  } catch (err) {
    next(err)
  }
})

// Client already filled out the Borrow Slip (status slip_submitted): the admin releases the borrowed item.
adminBorrowRequests.post('/:id/release', async (req, res, next) => {
  try {
    await move(res, req.params.id, 'slip_submitted', 'released', 'released_by = $1, released_at = now()', [currentUser(res).fullName], "UPDATE borrow_slips SET status = 'borrowed', updated_at = now() WHERE borrow_request_id = $1")
  } catch (err) {
    next(err)
  }
})

// The client brings the item back.
adminBorrowRequests.post('/:id/returned', async (req, res, next) => {
  try {
    await move(res, req.params.id, 'released', 'returned', 'returned_at = now()', [], "UPDATE borrow_slips SET status = 'returned', returned_date = current_date, updated_at = now() WHERE borrow_request_id = $1")
  } catch (err) {
    next(err)
  }
})

// The client signs the receiving section (normally on the Track page; the admin can record it for a client who signed on paper).
adminBorrowRequests.post('/:id/client-signed', async (req, res, next) => {
  try {
    const name = text(req.body?.name, 255)
    if (!name) return void res.status(400).json({ message: "Please type the client's name." })
    await move(res, req.params.id, 'returned', 'client_signed', 'client_signed_by = $1, client_signed_at = now()', [name], 'UPDATE borrow_slips SET returned_by = $2, updated_at = now() WHERE borrow_request_id = $1', [name])
  } catch (err) {
    next(err)
  }
})

// Last step: the admin signs the Borrow Slip as the receiver.
adminBorrowRequests.post('/:id/complete', async (req, res, next) => {
  try {
    await move(res, req.params.id, 'client_signed', 'completed', 'received_by = $1, completed_at = now()', [currentUser(res).fullName], "UPDATE borrow_slips SET status = 'completed', updated_at = now() WHERE borrow_request_id = $1")
  } catch (err) {
    next(err)
  }
})
