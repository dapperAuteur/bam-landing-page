// lib/logging/guest-speaker-logger.ts
import clientPromise from '@/lib/db/mongodb'
import { checkSubmissionRateLimit, type FormRateLimitResult } from '@/lib/inbox/formRateLimit'

/**
 * One row in `guest_speaker_logs`. Since 2026-12-09 a row holds the event, its outcome and
 * non-personal metadata only. Rows written before then also hold the visitor's name, email,
 * IP address and user agent; the optional fields below describe those rows.
 */
export interface GuestSpeakerLog {
  _id?: string
  event: 'guest_speaker_success' | 'guest_speaker_failure' | 'guest_speaker_spam'
  status: 'success' | 'failure' | 'spam'
  email?: string
  name?: string
  reason?: string
  ipAddress?: string
  userAgent?: string
  timestamp: Date
  metadata?: Record<string, unknown>
}

/** What a caller may log: identifiers only, no name, email, IP address or user agent. */
export type GuestSpeakerLogInput = Pick<GuestSpeakerLog, 'event' | 'status' | 'reason' | 'metadata'>

async function connectToDatabase() {
  const client = await clientPromise
  return client.db('bam_portfolio')
}

export async function logGuestSpeakerEvent(log: GuestSpeakerLogInput) {
  try {
    const db = await connectToDatabase()
    const collection = db.collection<GuestSpeakerLog>('guest_speaker_logs')
    await collection.insertOne({
      event: log.event,
      status: log.status,
      reason: log.reason,
      metadata: log.metadata,
      timestamp: new Date()
    })
  } catch (error) {
    console.error('Failed to log guest speaker event:', error instanceof Error ? error.name : 'UnknownError')
  }
}

/**
 * Rate limit guest-speaker submissions: 3 per hour and 10 per day per IP address, 5 per day per
 * email, counted in `guest_speaker_submissions` by the shared limiter (which fails open). Until
 * 2026-12-09 it counted `guest_speaker_logs`, which is why those rows held the visitor's IP
 * address and email.
 */
export async function checkGuestSpeakerRateLimit(
  ipAddress: string,
  email?: string
): Promise<FormRateLimitResult> {
  return checkSubmissionRateLimit(
    { collection: 'guest_speaker_submissions', emailField: 'email' },
    ipAddress,
    email
  )
}

export async function getRecentGuestSpeakerLogs(limit: number = 50): Promise<GuestSpeakerLog[]> {
  const db = await connectToDatabase()
  const collection = db.collection<GuestSpeakerLog>('guest_speaker_logs')
  
  return collection
    .find({})
    .sort({ timestamp: -1 })
    .limit(limit)
    .toArray()
}

export async function getGuestSpeakerStats(days: number = 30) {
  const db = await connectToDatabase()
  const collection = db.collection<GuestSpeakerLog>('guest_speaker_logs')
  
  const startDate = new Date()
  startDate.setDate(startDate.getDate() - days)

  const logs = await collection
    .find({ timestamp: { $gte: startDate } })
    .toArray()

  const totalSubmissions = logs.length
  const successfulSubmissions = logs.filter(l => l.status === 'success').length
  const failedSubmissions = logs.filter(l => l.status === 'failure').length
  const spamSubmissions = logs.filter(l => l.status === 'spam').length

  // Group by day
  const submissionsByDay = logs.reduce((acc, log) => {
    const date = log.timestamp.toISOString().split('T')[0]
    acc[date] = (acc[date] || 0) + 1
    return acc
  }, {} as Record<string, number>)

  return {
    totalSubmissions,
    successfulSubmissions,
    failedSubmissions,
    spamSubmissions,
    submissionsByDay: Object.entries(submissionsByDay).map(([date, count]) => ({ date, count }))
  }
}
