#!/usr/bin/env node
// Creates the indexes for `access_attempts` in MongoDB database `bam_portfolio`: the guess limit's
// record of failed access-code checks for client galleries and portal projects
// (lib/access/guess-limit.ts). The specs live in scripts/lib/access-attempt-indexes.mjs.
//
//   node scripts/ensure-access-attempt-indexes.mjs           # DRY RUN: lists what it would create
//   node scripts/ensure-access-attempt-indexes.mjs --apply   # creates the missing indexes
//
// Any other argument stops the script before it connects.
//
// The app works without these indexes: every guess-limit query filters by its own time window,
// so the counts are right either way. The two compound indexes keep those counts fast; the TTL
// index (`at_ttl`, one hour) deletes rows no window can count any more, so the collection stays
// small. Like lib/utils/download-rate-limit.ts, the app creates no indexes itself.
//
// Safe to run twice: an index that already exists with the same key and TTL is left as is, and
// one that exists with different options is reported, never dropped or changed.
//
// Prints index names and counts only, never a row. Reads MONGODB_URI from .env.local (then .env),
// like scripts/log-pii-redact.mjs.
import { config } from 'dotenv'
import { MongoClient } from 'mongodb'
import { COLLECTION, DATABASE, parseArgs, planIndexes } from './lib/access-attempt-indexes.mjs'

config({ path: '.env.local' })
config()

const parsed = parseArgs(process.argv.slice(2))
if (parsed.error) {
  console.error(parsed.error)
  process.exit(1)
}
const APPLY = parsed.apply

async function main() {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    console.error('MONGODB_URI not set: run from the repo root with .env.local present.')
    process.exit(1)
  }

  console.log(APPLY ? 'APPLY: creating missing indexes.' : 'DRY RUN: nothing is written. Add --apply to create.')

  const client = new MongoClient(uri)
  await client.connect()
  try {
    const db = client.db(DATABASE)
    const exists = (await db.listCollections({ name: COLLECTION }, { nameOnly: true }).toArray()).length > 0
    const col = db.collection(COLLECTION)
    const existing = exists ? await col.listIndexes().toArray() : []
    if (!exists) console.log(`${COLLECTION}: (collection does not exist yet; creating an index creates it)`)
    else console.log(`${COLLECTION}: ${await col.estimatedDocumentCount()} rows, ${existing.length} indexes`)

    let conflicts = 0
    for (const step of planIndexes(existing)) {
      const label = `${step.spec.options.name} ${JSON.stringify(step.spec.key)}${
        step.spec.options.expireAfterSeconds === undefined ? '' : ` TTL ${step.spec.options.expireAfterSeconds}s`
      }`
      if (step.action === 'present') {
        console.log(`  present: ${label} (as ${step.name})`)
      } else if (step.action === 'conflict') {
        conflicts += 1
        console.log(`  CONFLICT, skipped: ${label}: ${step.detail}`)
      } else if (!APPLY) {
        console.log(`  would create: ${label}`)
      } else {
        await col.createIndex(step.spec.key, step.spec.options)
        console.log(`  created: ${label}`)
      }
    }
    if (conflicts > 0) {
      console.log(`\n${conflicts} index(es) need a person to decide; see the lines above.`)
      process.exitCode = 2
    }
  } finally {
    await client.close()
  }
}

main().catch((error) => {
  // The error name only: a MongoDB connection error can carry the connection string, password
  // included (see app/api/health).
  console.error(`ensure-access-attempt-indexes failed: ${error instanceof Error ? error.name : 'UnknownError'}`)
  process.exit(1)
})
