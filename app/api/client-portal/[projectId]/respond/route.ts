import { NextRequest, NextResponse } from 'next/server'
import { trackProposalResponse } from '@/lib/analytics/portal-analytics'
import { sendApprovalNotificationEmail } from '@/lib/email/email-service'
import { requirePortalSession } from '@/lib/client-portal/access'
import type { ProposalStatus } from '@/types/client-portal'

const ALLOWED_CLIENT_STATUSES: ProposalStatus[] = ['approved', 'rejected', 'revised']
const MAX_NOTE_LENGTH = 2000

/**
 * The client's answer to a proposal: approve, decline or request a revision. It changes the
 * project's status, records the change, and emails BAM.
 *
 * The session check comes first (lib/client-portal/access.ts): a protected project needs a
 * session for this project, and without one the answer is 401 before anything is written or
 * sent. Until 2026-12-09 this route imported the check and never called it, so anyone with a
 * projectId could answer a proposal and trigger the email.
 */
export async function POST(request: NextRequest, props: { params: Promise<{ projectId: string }> }) {
  const params = await props.params;
  try {
    const access = await requirePortalSession(request, params.projectId)
    if (!access.ok) return access.response
    const { db, project } = access

    // Check settings allow approval
    if (!project.settings?.allowApproval) {
      return NextResponse.json({ error: 'Approval not enabled for this project' }, { status: 403 })
    }

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
    }
    const { status, note: rawNote } = body as { status?: unknown; note?: unknown }

    if (!ALLOWED_CLIENT_STATUSES.includes(status as ProposalStatus)) {
      return NextResponse.json({ error: 'Invalid response status' }, { status: 400 })
    }
    const decision = status as ProposalStatus
    const note = typeof rawNote === 'string' ? rawNote.trim().slice(0, MAX_NOTE_LENGTH) : ''

    const changedBy = project.clientEmail || 'client'

    await db.collection('client_projects').updateOne(
      { projectId: params.projectId },
      {
        $set: { status: decision, updatedAt: new Date() },
        $push: {
          statusHistory: {
            status: decision,
            changedAt: new Date(),
            changedBy,
            note: note || undefined
          }
        } as any
      }
    )

    // Track analytics and send email notification (non-blocking)
    // The decision only: the client's email and note stay on the project's status history.
    trackProposalResponse(params.projectId, decision).catch(() => {})
    sendApprovalNotificationEmail(
      project.projectName,
      project.clientName,
      decision,
      note || undefined
    ).catch(() => {})

    return NextResponse.json({ success: true, status: decision })
  } catch (error) {
    console.error('Failed to process response:', error instanceof Error ? error.name : 'UnknownError')
    return NextResponse.json({ error: 'Failed to process response' }, { status: 500 })
  }
}
