import { randomUUID } from 'node:crypto'
import jwt from 'jsonwebtoken'
import { Db } from 'mongodb'
import { accessSecret } from '@/lib/access/secret'

export const CLIENT_SESSION_EXPIRY_HOURS = 72 // 3 days

/**
 * What a portal session token carries: which project, which `client_sessions` row, and the tag of
 * the access code it was opened with (lib/access/access-code.ts, accessCodeTag). No email: the
 * project already says whose portal it is.
 */
export interface ClientTokenPayload {
  projectId: string
  sessionId: string
  codeTag: string
}

// One algorithm, named on both sides, so a token can never choose its own (`none`, or another
// HMAC). The secret comes from lib/access/secret.ts, which throws when there is none.
const ALGORITHM = 'HS256' as const

export function generateClientToken(projectId: string, sessionId: string, codeTag: string): string {
  return jwt.sign({ projectId, sessionId, codeTag } satisfies ClientTokenPayload, accessSecret(), {
    algorithm: ALGORITHM,
    expiresIn: `${CLIENT_SESSION_EXPIRY_HOURS}h`
  })
}

/** The token's payload when its signature, algorithm, expiry and shape are all good; else null. */
export function verifyClientToken(token: string): ClientTokenPayload | null {
  const secret = accessSecret()
  let decoded: unknown
  try {
    decoded = jwt.verify(token, secret, { algorithms: [ALGORITHM] })
  } catch {
    return null
  }
  if (!decoded || typeof decoded !== 'object') return null
  const { projectId, sessionId, codeTag } = decoded as Record<string, unknown>
  if (typeof projectId !== 'string' || typeof sessionId !== 'string' || typeof codeTag !== 'string') return null
  return { projectId, sessionId, codeTag }
}

/**
 * Stores a portal session and returns its signed token. The row holds what a session check needs
 * and nothing it could be used as: no token (a copy of the table opens nothing), no email, and
 * `ipHash`, the keyed hash from lib/access/guess-limit.ts (clientIpHash), never the raw address.
 * Until 2026-12-09 the row stored the token, the client's email and the IP address as is.
 */
export async function createClientSession(
  db: Db,
  projectId: string,
  codeTag: string,
  ipHash: string
): Promise<{ token: string; sessionId: string }> {
  const sessionId = randomUUID()
  const token = generateClientToken(projectId, sessionId, codeTag)

  await db.collection('client_sessions').insertOne({
    sessionId,
    projectId,
    createdAt: new Date(),
    expiresAt: new Date(Date.now() + CLIENT_SESSION_EXPIRY_HOURS * 60 * 60 * 1000),
    ipHash
  })

  return { token, sessionId }
}

/**
 * The token's payload when the token verifies and its session row exists, belongs to the same
 * project and has not expired; else null. Whether the session opens a given project (and its
 * current code) is lib/client-portal/access.ts's check.
 */
export async function validateClientSession(
  db: Db,
  token: string
): Promise<ClientTokenPayload | null> {
  const payload = verifyClientToken(token)
  if (!payload) return null

  const session = await db.collection('client_sessions').findOne({
    sessionId: payload.sessionId,
    projectId: payload.projectId,
    expiresAt: { $gt: new Date() }
  })

  if (!session) return null
  return payload
}
