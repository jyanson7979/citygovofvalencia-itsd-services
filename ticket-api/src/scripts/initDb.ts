// Creates the tables, seeds the default offices/categories/sections and the default staff accounts.
// Usage:  npm run db:init   (DATABASE_URL must point to an existing database)
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { pool } from '../db.js'
import { DEFAULT_PASSWORD, seedDefaultUsers } from './seedUsers.js'

const sql = (name: string) => readFile(fileURLToPath(new URL(`../../sql/${name}`, import.meta.url)), 'utf8')

try {
  await pool.query(await sql('schema.sql'))
  await pool.query(await sql('seed.sql'))
  console.log('Database ready: tables created and defaults seeded.')
  if (await seedDefaultUsers()) {
    console.log('\nDefault accounts created (please change the passwords after the first login):')
    console.log('  admin       General Administrator')
    console.log('  supervisor  Section Supervisor')
    console.log('  technician  IT Technician')
    console.log(`  password for all three: ${DEFAULT_PASSWORD}`)
  }
} catch (err) {
  console.error('Database setup failed:', err instanceof Error ? err.message : err)
  process.exitCode = 1
} finally {
  await pool.end()
}
