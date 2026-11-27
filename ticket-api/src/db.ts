import 'dotenv/config'
import pg from 'pg'

// Return DATE columns as plain 'YYYY-MM-DD' text so they never shift by timezone.
pg.types.setTypeParser(1082, (value: string) => value)

export const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL })

pool.on('error', (err: Error) => console.error('Unexpected PostgreSQL error:', err.message))
