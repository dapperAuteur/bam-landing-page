// The indexes for `access_attempts`, the guess limit's failed access-code checks
// (lib/access/guess-limit.ts). Kept apart from scripts/ensure-access-attempt-indexes.mjs so
// lib/__tests__/access-attempt-indexes.test.ts can check them against the TypeScript constants
// without a database.

export const DATABASE = 'bam_portfolio'
export const COLLECTION = 'access_attempts'

// The longest window the guess limit counts (one hour, PER_RESOURCE_WINDOW_MS). Older rows count
// for nothing, so the TTL index deletes them about an hour after they were written.
export const TTL_SECONDS = 60 * 60

export const ACCESS_ATTEMPT_INDEXES = [
  // Failures from one IP on one gallery or project in the last 15 minutes.
  { key: { kind: 1, resourceId: 1, ipHash: 1, at: 1 }, options: { name: 'resource_ip_at' } },
  // Failures from everyone on one gallery or project in the last hour.
  { key: { kind: 1, resourceId: 1, at: 1 }, options: { name: 'resource_at' } },
  // Deletes rows once no window can count them.
  { key: { at: 1 }, options: { name: 'at_ttl', expireAfterSeconds: TTL_SECONDS } },
]

/** `--apply` writes; no argument is a dry run; anything else stops the script before it connects. */
export function parseArgs(args) {
  const unknown = args.filter((arg) => arg !== '--apply')
  if (unknown.length > 0) {
    return { error: `Unknown argument(s): ${unknown.join(' ')}. Use --apply only.` }
  }
  return { apply: args.includes('--apply') }
}

const sameKey = (a, b) => JSON.stringify(a) === JSON.stringify(b)

/**
 * What to do for each wanted index, given the collection's current indexes (listIndexes output):
 * - 'present': an index with the same key and the same TTL exists (under any name);
 * - 'create': nothing has this key or this name;
 * - 'conflict': the key exists with another TTL, or the name is taken by another key. createIndex
 *   would refuse either, so the script reports it and leaves it for a person.
 */
export function planIndexes(existing) {
  return ACCESS_ATTEMPT_INDEXES.map((spec) => {
    const byKey = existing.find((index) => sameKey(index.key, spec.key))
    if (byKey) {
      if (byKey.expireAfterSeconds === spec.options.expireAfterSeconds) {
        return { spec, action: 'present', name: byKey.name }
      }
      return {
        spec,
        action: 'conflict',
        name: byKey.name,
        detail:
          spec.options.expireAfterSeconds === undefined
            ? `index ${byKey.name} has this key with a TTL of ${byKey.expireAfterSeconds} seconds`
            : `index ${byKey.name} has this key with ${
                byKey.expireAfterSeconds === undefined ? 'no TTL' : `a TTL of ${byKey.expireAfterSeconds} seconds`
              }. To set it: db.runCommand({ collMod: "${COLLECTION}", index: { name: "${byKey.name}", expireAfterSeconds: ${spec.options.expireAfterSeconds} } })`,
      }
    }
    const byName = existing.find((index) => index.name === spec.options.name)
    if (byName) {
      return {
        spec,
        action: 'conflict',
        name: byName.name,
        detail: `the name ${byName.name} is taken by an index on ${JSON.stringify(byName.key)}`,
      }
    }
    return { spec, action: 'create', name: spec.options.name }
  })
}
