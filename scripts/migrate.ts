import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { neon } from '@neondatabase/serverless'

for (const envFile of ['.env.local', '.env']) {
  const path = resolve(process.cwd(), envFile)
  if (existsSync(path)) process.loadEnvFile(path)
}

const databaseUrl = process.env.DATABASE_URL?.trim()
if (!databaseUrl) {
  console.error('DATABASE_URL is required to run the database migration.')
  process.exitCode = 1
} else {
  const sql = neon(databaseUrl)
  const files = [
    resolve(process.cwd(), 'db/schema.sql'),
    resolve(process.cwd(), 'db/migrations/20261223_profiles_family_links.sql'),
  ]

  try {
    for (const file of files) {
      const contents = readFileSync(file, 'utf8')
      const statements = contents
        .split(';')
        .map((statement) => statement.trim())
        .filter((statement) => statement.length > 0)
      for (const statement of statements) {
        await sql.query(statement)
      }
    }
    console.log('Database schema and FamPay link migration applied successfully.')
  } catch {
    console.error('Database migration failed. Check DATABASE_URL and the SQL migration files.')
    process.exitCode = 1
  }
}
