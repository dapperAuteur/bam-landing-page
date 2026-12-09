#!/usr/bin/env node
// Removes the personal data that log rows written before the 2026-12-09 logging fix still hold
// (email addresses, names, IP addresses, user agents; the full list and its sources are in
// scripts/lib/log-pii-fields.mjs) from MongoDB database `bam_portfolio`.
//
//   node scripts/log-pii-redact.mjs                  # DRY RUN: counts what would change
//   node scripts/log-pii-redact.mjs --apply          # $unset those fields
//   node scripts/log-pii-redact.mjs --ttl            # DRY RUN: the TTL indexes it would add
//   node scripts/log-pii-redact.mjs --ttl --apply    # also add them (rows then expire)
//   node scripts/log-pii-redact.mjs --ttl --ttl-days=30   # a different TTL (7 to 3650 days)
//
// Any other argument, --ttl-days without --ttl, or a --ttl-days that is not a whole number of
// days in range stops the script before it connects, so a typo never writes or deletes.
//
// Redact, not delete: the rows keep their event, status, reason, form type and timestamp,
// which the admin dashboards count (contact, guest-speaker and education stats, /admin/logs).
// Deleting them would empty those charts and gain nothing once the personal fields are gone.
//
// Run it AFTER the logging fix is live in production (its production deploy green), or rows
// written in between still carry the fields. It is safe to run twice: a second run finds
// nothing to change.
//
// A TTL index deletes every row older than the TTL soon after it is created (MongoDB's TTL
// monitor runs about once a minute), so --ttl --apply is a deletion of old logs. It is off
// unless asked for.
//
// Prints counts and index names only, never a value from a row. Reads MONGODB_URI from
// .env.local (then .env), like scripts/import-drafts.mjs.
import { config } from 'dotenv'
import { MongoClient } from 'mongodb'
import {
  DATABASE,
  LOG_PII_FIELDS,
  SYSTEM_LOG_ERROR_FILTER,
  TTL_COLLECTIONS,
  anyFieldFilter,
  unsetDoc,
  ttlIndex,
  ttlDays,
  parseTtlArgs,
} from './lib/log-pii-fields.mjs'

config({ path: '.env.local' })
config()

const ARGS = process.argv.slice(2)
const unknown = ARGS.filter((arg) => arg !== '--apply' && arg !== '--ttl' && !arg.startsWith('--ttl-days='))
if (unknown.length > 0) {
  console.error(`Unknown argument(s): ${unknown.join(' ')}. Use --apply, --ttl and --ttl-days=N only.`)
  process.exit(1)
}
const ttlArgs = parseTtlArgs(ARGS)
if (ttlArgs.error) {
  console.error(ttlArgs.error)
  process.exit(1)
}
const APPLY = ARGS.includes('--apply')
const TTL = ttlArgs.ttl
const TTL_DAYS = ttlArgs.days

async function main() {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    console.error('MONGODB_URI not set: run from the repo root with .env.local present.')
    process.exit(1)
  }

  console.log(APPLY ? 'APPLY: writing changes.' : 'DRY RUN: nothing is written. Add --apply to write.')

  const client = new MongoClient(uri)
  await client.connect()
  try {
    const db = client.db(DATABASE)
    const existing = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map((c) => c.name))
    let matchedTotal = 0
    let modifiedTotal = 0

    for (const [name, fields] of Object.entries(LOG_PII_FIELDS)) {
      if (!existing.has(name)) {
        console.log(`${name}: (collection does not exist)`)
        continue
      }
      const col = db.collection(name)
      const filter = anyFieldFilter(fields)
      const matched = await col.countDocuments(filter)
      matchedTotal += matched
      if (matched === 0) {
        console.log(`${name}: no rows hold ${fields.join(', ')}`)
      } else if (!APPLY) {
        console.log(`${name}: ${matched} rows would lose ${fields.join(', ')}`)
      } else {
        const result = await col.updateMany(filter, { $unset: unsetDoc(fields) })
        modifiedTotal += result.modifiedCount
        console.log(`${name}: ${result.modifiedCount} of ${matched} rows redacted`)
      }

      if (name === 'system_logs') {
        const errorRows = await col.countDocuments(SYSTEM_LOG_ERROR_FILTER)
        matchedTotal += errorRows
        if (errorRows === 0) {
          console.log('system_logs: no metadata.error to remove')
        } else if (!APPLY) {
          console.log(`system_logs: ${errorRows} rows would lose metadata.error (Inbox failures, or text with an @)`)
        } else {
          const result = await col.updateMany(SYSTEM_LOG_ERROR_FILTER, { $unset: { 'metadata.error': '' } })
          modifiedTotal += result.modifiedCount
          console.log(`system_logs: ${result.modifiedCount} of ${errorRows} rows lost metadata.error`)
        }
      }
    }

    console.log(APPLY ? `\nRedacted ${modifiedTotal} rows.` : `\n${matchedTotal} row updates would be made.`)

    if (TTL) {
      console.log(`\nTTL: rows expire ${TTL_DAYS} days after their timestamp.`)
      const spec = ttlIndex(TTL_DAYS)
      for (const name of TTL_COLLECTIONS) {
        if (!existing.has(name)) {
          console.log(`${name}: (collection does not exist)`)
          continue
        }
        const col = db.collection(name)
        const indexes = await col.listIndexes().toArray()
        const current = indexes.find((index) => ttlDays(index) !== null)
        if (current) {
          console.log(`${name}: already has TTL ${current.name} = ${ttlDays(current)} days; left as is`)
          continue
        }
        // createIndex refuses a second index on the same key with other options. An existing
        // plain index on timestamp needs collMod instead; left for a person to decide.
        const plain = indexes.find((index) => JSON.stringify(index.key) === JSON.stringify(spec.key))
        if (plain) {
          console.log(
            `${name}: has a plain index ${plain.name} on timestamp; skipped. To make it a TTL index: ` +
              `db.runCommand({ collMod: "${name}", index: { name: "${plain.name}", expireAfterSeconds: ${spec.options.expireAfterSeconds} } })`
          )
          continue
        }
        const expiring = await col.countDocuments({ timestamp: { $lt: new Date(Date.now() - TTL_DAYS * 86400000) } })
        if (!APPLY) {
          console.log(`${name}: would create ${spec.options.name}; ${expiring} rows are already older than ${TTL_DAYS} days and would be deleted`)
        } else {
          await col.createIndex(spec.key, spec.options)
          console.log(`${name}: created ${spec.options.name}; ${expiring} older rows will be deleted by MongoDB shortly`)
        }
      }
    }
  } finally {
    await client.close()
  }
}

main().catch((error) => {
  // The error name only: a MongoDB connection error can carry the connection string, password
  // included (see app/api/health), and a write error can echo a row.
  console.error(`log-pii-redact failed: ${error instanceof Error ? error.name : 'UnknownError'}`)
  process.exit(1)
})
