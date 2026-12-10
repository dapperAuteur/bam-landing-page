#!/usr/bin/env node
// READ-ONLY. Counts the log rows in MongoDB (database `bam_portfolio`) that still hold personal
// data written before the 2026-12-09 logging fix: visitors' and admins' email addresses, names,
// IP addresses and user agents. It also lists each collection's indexes, so you can see whether
// a TTL index already expires the rows.
//
//   node scripts/log-pii-audit.mjs
//
// Prints counts, dates and index names only. It never prints a value from a row, and it makes
// no writes: countDocuments, a timestamp-only find, listCollections and listIndexes.
// Reads MONGODB_URI from .env.local (then .env), like scripts/import-drafts.mjs.
//
// The fields it looks for, and why, are in scripts/lib/log-pii-fields.mjs. To remove them,
// see scripts/log-pii-redact.mjs (dry run by default).
import { config } from 'dotenv'
import { MongoClient } from 'mongodb'
import {
  DATABASE,
  LOG_PII_FIELDS,
  SYSTEM_LOG_ERROR_FILTER,
  RECOMMENDED_TTL_DAYS,
  TTL_COLLECTIONS,
  anyFieldFilter,
  ttlDays,
} from './lib/log-pii-fields.mjs'

config({ path: '.env.local' })
config()

// Anything shaped like an email address inside a system_logs message (counted, not printed).
const EMAIL_IN_MESSAGE = { message: { $regex: "[A-Za-z0-9._%+'-]+@[A-Za-z0-9-]+\\.[A-Za-z0-9-]+" } }

function day(date) {
  return date instanceof Date ? date.toISOString().slice(0, 10) : 'n/a'
}

async function main() {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    console.error('MONGODB_URI not set: run from the repo root with .env.local present.')
    process.exit(1)
  }

  const client = new MongoClient(uri)
  await client.connect()
  try {
    const db = client.db(DATABASE)
    const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name))
    let totalWithPii = 0

    for (const [name, fields] of Object.entries(LOG_PII_FIELDS)) {
      console.log(`\n== ${name}`)
      if (!existing.has(name)) {
        console.log('   (collection does not exist)')
        continue
      }
      const col = db.collection(name)
      const total = await col.countDocuments({})
      const filter = anyFieldFilter(fields)
      const withPii = await col.countDocuments(filter)
      totalWithPii += withPii
      console.log(`   rows: ${total}   rows holding personal fields: ${withPii}`)

      if (withPii > 0) {
        const oldest = await col.find(filter, { projection: { _id: 0, timestamp: 1 } }).sort({ timestamp: 1 }).limit(1).next()
        const newest = await col.find(filter, { projection: { _id: 0, timestamp: 1 } }).sort({ timestamp: -1 }).limit(1).next()
        console.log(`   those rows span ${day(oldest?.timestamp)} to ${day(newest?.timestamp)}`)
        for (const field of fields) {
          const n = await col.countDocuments({ [field]: { $exists: true } })
          if (n > 0) console.log(`     ${field}: ${n}`)
        }
      }

      if (name === 'system_logs') {
        const errorRows = await col.countDocuments(SYSTEM_LOG_ERROR_FILTER)
        const emailInMessage = await col.countDocuments(EMAIL_IN_MESSAGE)
        console.log(`   rows whose metadata.error may quote personal data: ${errorRows}`)
        console.log(`   rows with an email-shaped string in the message: ${emailInMessage}` +
          (emailInMessage > 0 ? '   <- not handled by the redact script; report this count' : ''))
      }

      const indexes = await col.listIndexes().toArray()
      const ttl = indexes.filter((index) => ttlDays(index) !== null)
      console.log(`   indexes: ${indexes.map((index) => index.name).join(', ')}`)
      console.log(
        ttl.length > 0
          ? `   TTL: ${ttl.map((index) => `${index.name} on ${Object.keys(index.key).join(',')} = ${ttlDays(index)} days`).join('; ')}`
          : TTL_COLLECTIONS.includes(name)
            ? `   TTL: none (rows never expire; recommended ${RECOMMENDED_TTL_DAYS} days on timestamp)`
            : '   TTL: none (product analytics, not a log; no TTL recommended)'
      )
    }

    console.log(`\nTotal rows holding personal fields: ${totalWithPii}`)
  } finally {
    await client.close()
  }
}

main().catch((error) => {
  // The error name only: a MongoDB connection error can carry the connection string, password
  // included (see app/api/health), and a write error can echo a row.
  console.error(`log-pii-audit failed: ${error instanceof Error ? error.name : 'UnknownError'}`)
  process.exit(1)
})
