import { NextRequest, NextResponse } from 'next/server'
import { createClientSession } from '@/lib/auth/client-auth'
import { trackPortalView } from '@/lib/analytics/portal-analytics'
import { accessCodeTag, checkAccessCode } from '@/lib/access/access-code'
import { clientIpHash } from '@/lib/access/guess-limit'
import { loadProject, setPortalSessionCookie } from '@/lib/client-portal/access'

/**
 * Checks a client's access code and starts a portal session (lib/client-portal/access.ts).
 *
 * The code must be a non-empty string that matches the stored one, compared in constant time
 * (lib/access/access-code.ts, shared with the galleries), so a project with no stored code can
 * never be opened here. Until 2026-12-09 this compared with `!==`, which let a request with no
 * code into a project with no code. A missing project answers 404 and an expired one 410 before
 * any code is checked. A wrong code counts toward the guess limit, and too many recent failures
 * answer 429 before the code is compared.
 */
export async function POST(request: NextRequest, props: { params: Promise<{ projectId: string }> }) {
  const params = await props.params;
  try {
    let accessCode: unknown = null
    try {
      const body: unknown = await request.json()
      if (body && typeof body === 'object' && !Array.isArray(body)) {
        accessCode = (body as Record<string, unknown>).accessCode
      }
    } catch {
      // An unreadable body carries no code, so it fails the check below.
    }

    const loaded = await loadProject(params.projectId)
    if (!loaded.ok) return loaded.response
    const { db, project } = loaded

    const check = await checkAccessCode(db, { kind: 'portal', id: params.projectId }, request, project.accessCode, accessCode)
    if (!check.ok) return check.response

    // The code matched, so it is a non-empty string. The session is tied to it: a new code ends it.
    const { token } = await createClientSession(
      db,
      params.projectId,
      accessCodeTag(project.accessCode as string),
      clientIpHash(request)
    )

    // Track view if first time
    if (project.status === 'sent') {
      await db.collection('client_projects').updateOne(
        { projectId: params.projectId, status: 'sent' },
        {
          $set: { status: 'viewed', updatedAt: new Date() },
          $push: {
            statusHistory: {
              status: 'viewed',
              changedAt: new Date(),
              changedBy: 'client'
            }
          } as any
        }
      )
    }

    // Track analytics (non-blocking)
    trackPortalView(params.projectId).catch(() => {})

    const { accessCode: _, _id, ...safeProject } = project

    const response = NextResponse.json({ success: true, project: safeProject })
    setPortalSessionCookie(response, params.projectId, token)
    return response
  } catch (error) {
    console.error('Authentication failed:', error instanceof Error ? error.name : 'UnknownError')
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 })
  }
}
