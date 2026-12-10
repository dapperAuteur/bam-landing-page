import { NextRequest, NextResponse } from 'next/server'
import { trackPortalView } from '@/lib/analytics/portal-analytics'
import { checkPortalSession, clearPortalSessionCookie, loadProject, type ProjectDoc } from '@/lib/client-portal/access'

/**
 * The portal page's first call. A public project (Require Password off) comes back whole, and its
 * first view moves it from Sent to Viewed. A protected one comes back whole only with a session
 * for it (lib/client-portal/access.ts); without one the answer is 401 with just what the
 * access-code form shows (project and client name), and nothing about the project is written. A
 * forged or stale session token is recorded as a failed guess and its cookie cleared.
 */
export async function GET(request: NextRequest, props: { params: Promise<{ projectId: string }> }) {
  const params = await props.params;
  try {
    const loaded = await loadProject(params.projectId)
    if (!loaded.ok) return loaded.response
    const { db, project } = loaded

    if (project.settings?.requirePassword) {
      const check = await checkPortalSession(request, db, project)
      if (!check.ok) {
        // 401 either way, so the page shows the code form; a 429 waits for the form's submit.
        const response = NextResponse.json(
          { error: 'Enter your access code to continue.', project: lockedView(project), authenticated: false },
          { status: 401 }
        )
        if (check.reason !== 'missing') clearPortalSessionCookie(response, project.projectId)
        return response
      }
      return NextResponse.json({ project: sanitizeProject(project), authenticated: true })
    }

    // Track view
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

    return NextResponse.json({ project: sanitizeProject(project), authenticated: true })
  } catch (error) {
    console.error('Failed to fetch project:', error)
    return NextResponse.json({ error: 'Failed to load project' }, { status: 500 })
  }
}

/** What the access-code form needs, and nothing else: no media, no proposal, no client email. */
function lockedView(project: ProjectDoc) {
  return {
    projectId: project.projectId,
    projectName: project.projectName,
    clientName: project.clientName,
    type: project.type,
    serviceCategory: project.serviceCategory,
    settings: { requirePassword: true }
  }
}

function sanitizeProject(project: ProjectDoc) {
  const { accessCode, _id, ...safe } = project
  return safe
}
