import { AnalyticsLogger } from '@/lib/logging/logger'

// Extend AnalyticsLogger event types for portal tracking
export const PortalEventType = {
  PROPOSAL_VIEWED: 'proposal_viewed',
  PROPOSAL_SECTION_VIEWED: 'proposal_section_viewed',
  PROPOSAL_TIME_SPENT: 'proposal_time_spent',
  MEDIA_VIEWED: 'media_viewed',
  MEDIA_DOWNLOADED: 'media_downloaded',
  PROPOSAL_APPROVED: 'proposal_approved',
  PROPOSAL_REJECTED: 'proposal_rejected',
  PROPOSAL_REVISION_REQUESTED: 'proposal_revision_requested',
  PROPOSAL_COMMENT: 'proposal_comment',
  PROPOSAL_SHARED: 'proposal_shared'
} as const

export type PortalEventTypeValue = typeof PortalEventType[keyof typeof PortalEventType]

// Portal events carry the project id and what happened, never who: a project has one client of
// record (client_projects.clientEmail), so the id already says whose portal it was. Until
// 2026-12-09 these events also stored the client's email (and a portal view the viewer's IP
// address and user agent), and /api/client-portal/[projectId]/analytics, which then had no
// sign-in check (it has had the portal session check since the same day), stored whatever
// clientEmail its request body named.

export async function trackPortalView(projectId: string): Promise<void> {
  await AnalyticsLogger.trackEvent({
    eventType: PortalEventType.PROPOSAL_VIEWED,
    properties: { projectId }
  })
}

export async function trackSectionView(projectId: string, sectionId: string): Promise<void> {
  await AnalyticsLogger.trackEvent({
    eventType: PortalEventType.PROPOSAL_SECTION_VIEWED,
    properties: { projectId, sectionId }
  })
}

export async function trackTimeSpent(projectId: string, durationSeconds: number): Promise<void> {
  await AnalyticsLogger.trackEvent({
    eventType: PortalEventType.PROPOSAL_TIME_SPENT,
    properties: { projectId, durationSeconds }
  })
}

export async function trackMediaView(
  projectId: string,
  mediaId: string,
  mediaType: string
): Promise<void> {
  await AnalyticsLogger.trackEvent({
    eventType: PortalEventType.MEDIA_VIEWED,
    properties: { projectId, mediaId, mediaType }
  })
}

export async function trackMediaDownload(
  projectId: string,
  mediaId: string,
  mediaType: string
): Promise<void> {
  await AnalyticsLogger.trackEvent({
    eventType: PortalEventType.MEDIA_DOWNLOADED,
    properties: { projectId, mediaId, mediaType }
  })
}

/** The client's decision only; their note stays on the project, not in the analytics. */
export async function trackProposalResponse(projectId: string, status: string): Promise<void> {
  const eventType = status === 'approved'
    ? PortalEventType.PROPOSAL_APPROVED
    : status === 'rejected'
      ? PortalEventType.PROPOSAL_REJECTED
      : PortalEventType.PROPOSAL_REVISION_REQUESTED

  await AnalyticsLogger.trackEvent({
    eventType,
    properties: { projectId }
  })
}

export async function trackProposalShared(projectId: string, portalUrl: string): Promise<void> {
  await AnalyticsLogger.trackEvent({
    eventType: PortalEventType.PROPOSAL_SHARED,
    properties: { projectId, portalUrl }
  })
}
