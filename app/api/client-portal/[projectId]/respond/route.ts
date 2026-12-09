import { NextRequest, NextResponse } from 'next/server'
import clientPromise from '@/lib/db/mongodb'
import { validateClientSession } from '@/lib/auth/client-auth'
import { trackProposalResponse } from '@/lib/analytics/portal-analytics'
import { sendApprovalNotificationEmail } from '@/lib/email/email-service'
import type { ProposalStatus } from '@/types/client-portal'

const ALLOWED_CLIENT_STATUSES: ProposalStatus[] = ['approved', 'rejected', 'revised']

export async function POST(request: NextRequest, props: { params: Promise<{ projectId: string }> }) {
  const params = await props.params;
  try {
    const client = await clientPromise
    const db = client.db('bam_portfolio')

    // Verify client is authenticated
    const project = await db.collection('client_projects').findOne({ projectId: params.projectId })
    if (!project) {
      return NextResponse.json({ error: 'Project not found' }, { status: 404 })
    }

    // Check settings allow approval
    if (!project.settings?.allowApproval) {
      return NextResponse.json({ error: 'Approval not enabled for this project' }, { status: 403 })
    }

    const { status, note } = await request.json()

    if (!ALLOWED_CLIENT_STATUSES.includes(status)) {
      return NextResponse.json({ error: 'Invalid response status' }, { status: 400 })
    }

    const changedBy = project.clientEmail || 'client'

    await db.collection('client_projects').updateOne(
      { projectId: params.projectId },
      {
        $set: { status, updatedAt: new Date() },
        $push: {
          statusHistory: {
            status,
            changedAt: new Date(),
            changedBy,
            note: note || undefined
          }
        } as any
      }
    )

    // Track analytics and send email notification (non-blocking)
    // The decision only: the client's email and note stay on the project's status history.
    trackProposalResponse(params.projectId, status).catch(() => {})
    sendApprovalNotificationEmail(
      project.projectName,
      project.clientName,
      status,
      note
    ).catch(() => {})

    return NextResponse.json({ success: true, status })
  } catch (error) {
    console.error('Failed to process response:', error)
    return NextResponse.json({ error: 'Failed to process response' }, { status: 500 })
  }
}
