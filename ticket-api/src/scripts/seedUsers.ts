import { hashPassword } from '../auth.js'
import { pool } from '../db.js'

export const DEFAULT_PASSWORD = 'ChangeMe123!'

/** Creates one account per role, only when there are no users yet. */
export async function seedDefaultUsers(): Promise<boolean> {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS n FROM users')
  if (rows[0].n > 0) return false

  const section = await pool.query("SELECT id FROM sections WHERE name = 'Hardware Section'")
  const sectionId: string | null = section.rows[0]?.id ?? null
  const hash = await hashPassword(DEFAULT_PASSWORD)

  const accounts: [string, string, string, string | null][] = [
    ['admin', 'General Administrator', 'general_admin', null],
    ['supervisor', 'Section Supervisor', 'section_supervisor', sectionId],
    ['technician', 'IT Technician', 'it_technician', sectionId],
  ]
  for (const [username, fullName, role, section] of accounts) {
    await pool.query(
      'INSERT INTO users (username, full_name, role, section_id, password_hash, must_change_password) VALUES ($1, $2, $3, $4, $5, true)',
      [username, fullName, role, section, hash],
    )
  }
  return true
}
