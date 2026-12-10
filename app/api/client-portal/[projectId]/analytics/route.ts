import { NextRequest, NextResponse } from 'next/server'
import {
  trackSectionView,
  trackTimeSpent,
  trackMediaView,
  trackMediaDownload,
  PortalEventType
} from '@/lib/analytics/portal-analytics'
import { requirePortalSession } from '@/lib/client-portal/access'

const VALID_EVENTS = new Set<string>([
  PortalEventType.PROPOSAL_SECTION_VIEWED,
  PortalEventType.PROPOSAL_TIME_SPENT,
  PortalEventType.MEDIA_VIEWED,
  PortalEventType.MEDIA_DOWNLOADED
])

const MAX_ID_LENGTH = 200
// A day: anything longer is a broken timer or a made-up number, not time on the page.
const MAX_DURATION_SECONDS = 24 * 60 * 60

/** A short string property, or '' when it is missing or not text. */
function text(value: unknown): string {
  return typeof value === 'string' ? value.slice(0, MAX_ID_LENGTH) : ''
}

/**
 * Engagement events from the portal page (sections viewed, time spent, media viewed or
 * downloaded). The page sends none of these today; the route is here for when it does.
 *
 * Same rule as every portal route (lib/client-portal/access.ts): the project must exist and not
 * be expired, and a protected project needs a session for it, all checked before anything is
 * recorded. Until 2026-12-09 this route had no check at all and recorded events for any
 * projectId, real or not. A public project needs no session; its events still need a projectId
 * that exists.
 */
export async function POST(request: NextRequest, props: { params: Promise<{ projectId: string }> }) {
  const params = await props.params;

  let access: Awaited<ReturnType<typeof requirePortalSession>>
  try {
    access = await requirePortalSession(request, params.projectId)
  } catch (error) {
    console.error('Analytics access check failed:', error instanceof Error ? error.name : 'UnknownError')
    return NextResponse.json({ error: 'Failed to record event' }, { status: 500 })
  }
  if (!access.ok) return access.response

  try {
    let body: unknown
    try {
      body = await request.json()
    } catch {
      body = null
    }
    const { event, properties } = (body && typeof body === 'object' ? body : {}) as {
      event?: unknown
      properties?: Record<string, unknown>
    }

    if (typeof event !== 'string' || !VALID_EVENTS.has(event)) {
      return NextResponse.json({ error: 'Invalid event type' }, { status: 400 })
    }

    const projectId = params.projectId
    const details: Record<string, unknown> = properties && typeof properties === 'object' ? properties : {}

    switch (event) {
      case PortalEventType.PROPOSAL_SECTION_VIEWED:
        // No clientEmail from the body: the project already says whose portal it is.
        await trackSectionView(projectId, text(details.sectionId))
        break
      case PortalEventType.PROPOSAL_TIME_SPENT: {
        const seconds = details.durationSeconds
        if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
          return NextResponse.json({ error: 'Invalid duration' }, { status: 400 })
        }
        await trackTimeSpent(projectId, Math.min(Math.round(seconds), MAX_DURATION_SECONDS))
        break
      }
      case PortalEventType.MEDIA_VIEWED:
        await trackMediaView(projectId, text(details.mediaId), text(details.mediaType))
        break
      case PortalEventType.MEDIA_DOWNLOADED:
        await trackMediaDownload(projectId, text(details.mediaId), text(details.mediaType))
        break
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Analytics event failed:', error instanceof Error ? error.name : 'UnknownError')
    // Never fail the client request for analytics
    return NextResponse.json({ success: true })
  }
}
