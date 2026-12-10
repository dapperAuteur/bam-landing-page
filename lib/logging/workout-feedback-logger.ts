// lib/logging/workout-feedback-logger.ts
import { MongoClient } from 'mongodb'

/**
 * One row in `workout_feedback_logs`. Since 2026-12-09 a row holds the event, its outcome and
 * non-personal metadata only; `email`, `ipAddress` and `userAgent` exist on older rows only.
 * The rate limiter counts `workout_feedback_submissions`, never this log.
 */
export interface WorkoutFeedbackLog {
  _id?: string
  event: 'workout_feedback_success' | 'workout_feedback_failure' | 'workout_feedback_validation_error' | 'workout_feedback_rate_limit'
  status: 'success' | 'failure'
  email?: string
  reason?: string
  ipAddress?: string
  userAgent?: string
  timestamp: Date
  metadata?: Record<string, unknown>
}

let client: MongoClient

async function connectToDatabase() {
  if (!client) {
    const uri = process.env.MONGODB_URI
    if (!uri) {
      throw new Error('MONGODB_URI environment variable is not set')
    }
    client = new MongoClient(uri)
    await client.connect()
  }
  return client.db('bam_portfolio')
}

/** What a caller may log: identifiers only, no email, IP address or user agent. */
export type WorkoutFeedbackLogInput = Pick<WorkoutFeedbackLog, 'event' | 'status' | 'reason' | 'metadata'>

export async function logWorkoutFeedbackEvent(log: WorkoutFeedbackLogInput) {
  try {
    const db = await connectToDatabase()
    const collection = db.collection<WorkoutFeedbackLog>('workout_feedback_logs')

    await collection.insertOne({
      event: log.event,
      status: log.status,
      reason: log.reason,
      metadata: log.metadata,
      timestamp: new Date()
    })
  } catch (error) {
    console.error('Failed to log workout feedback event:', error instanceof Error ? error.name : 'UnknownError')
  }
}

export async function checkWorkoutFeedbackRateLimit(ipAddress: string): Promise<{ isLimited: boolean; reason?: string }> {
  try {
    const db = await connectToDatabase()
    const collection = db.collection('workout_feedback_submissions')

    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)

    const [hourlyCount, dailyCount] = await Promise.all([
      collection.countDocuments({ ipAddress, submittedAt: { $gte: oneHourAgo } }),
      collection.countDocuments({ ipAddress, submittedAt: { $gte: oneDayAgo } })
    ])

    if (hourlyCount >= 5) {
      return { isLimited: true, reason: 'Hourly submission limit reached (5/hour)' }
    }

    if (dailyCount >= 15) {
      return { isLimited: true, reason: 'Daily submission limit reached (15/day)' }
    }

    return { isLimited: false }
  } catch (error) {
    console.error('Rate limit check failed:', error instanceof Error ? error.name : 'UnknownError')
    return { isLimited: false }
  }
}
