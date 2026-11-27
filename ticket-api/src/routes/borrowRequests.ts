import { Router } from 'express'
import { pool } from '../db.js'
import { camelize, isDate, text } from '../util.js'

/** Public: the client's request letter (step 1 of the Borrow Slip process). */
export const borrowRequests = Router()

borrowRequests.post('/', async (req, res, next) => {
  try {
    const body = req.body ?? {}
    const office = text(body.office, 255)
    const name = text(body.name, 255)
    const equipmentRequested = text(body.equipmentRequested)
    const activity = text(body.activity)
    const activityDate = text(body.activityDate, 10)
    const returnDate = text(body.returnDate, 10)

    if (!office || !name || !equipmentRequested || !activity) {
      return void res.status(400).json({ message: 'Office, name, equipment requested and activity are required.' })
    }
    if ((activityDate && !isDate(activityDate)) || (returnDate && !isDate(returnDate))) {
      return void res.status(400).json({ message: 'Dates must be valid.' })
    }

    const { rows } = await pool.query(
      `INSERT INTO borrow_requests (office, name, contact_number, equipment_requested, activity, activity_date, return_date, purpose)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [office, name, text(body.contactNumber, 50) || null, equipmentRequested, activity, activityDate || null, returnDate || null, text(body.purpose) || null],
    )
    res.status(201).json({ data: camelize(rows[0]) })
  } catch (err) {
    next(err)
  }
})
