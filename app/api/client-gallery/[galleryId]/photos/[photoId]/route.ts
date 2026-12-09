// app/api/client-gallery/[galleryId]/photos/[photoId]/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { notifyInbox } from '@/lib/inbox/notifyInbox'
import { requireGalleryAccess } from '@/lib/client-gallery/access'
import type { ClientGallery } from '@/types/client-gallery'

const MAX_COMMENT_LENGTH = 2000

const photoNotFound = () => NextResponse.json({ error: 'Photo not found' }, { status: 404 })
const badRequest = (error: string) => NextResponse.json({ error }, { status: 400 })

/**
 * The client viewer acting on one photo: approve, reject, comment, favorite or like.
 * Public to anyone holding the gallery link, so the gallery's access code is checked first
 * (requireGalleryAccess) and nothing is written or sent to the Inbox before it passes.
 */
export async function POST(
  request: NextRequest,
  props: { params: Promise<{ galleryId: string; photoId: string }> }
) {
  const params = await props.params;
  try {
    const access = await requireGalleryAccess(request, params.galleryId)
    if (!access.ok) return access.response
    const { db, gallery } = access

    let body: unknown
    try {
      body = await request.json()
    } catch {
      return badRequest('Invalid request body')
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return badRequest('Invalid request body')
    }
    const { action, comment, isFavorite, reviewer } = body as Record<string, unknown>
    const by = typeof reviewer === 'string' && reviewer.trim() ? reviewer.trim().slice(0, 80) : undefined
    const photoFilter = { galleryId: params.galleryId, 'photos.id': params.photoId }
    const galleries = db.collection<ClientGallery>('client_galleries')

    if (action === 'approve' || action === 'reject') {
      const result = await galleries.updateOne(photoFilter, {
        $set: {
          'photos.$.approvalStatus': action === 'approve' ? 'approved' : 'rejected',
          'photos.$.approvedAt': new Date(),
          'photos.$.approvedBy': by ?? null,
          updatedAt: new Date(),
        },
      })
      if (result.matchedCount === 0) return photoNotFound()

      // Route the approve/reject decision into the WitUS Inbox so every client
      // touchpoint (shares, comments, approvals) lands in one thread. Non-blocking.
      await notifyInbox({
        form_type: 'gallery-approval',
        submitter_name: by ?? gallery.clientName,
        submitter_email: gallery.clientEmail,
        payload: {
          galleryId: params.galleryId,
          photoId: params.photoId,
          eventName: gallery.eventName ?? null,
          decision: action === 'approve' ? 'approved' : 'rejected',
          reviewer: by ?? null,
        },
      })
      return NextResponse.json({ success: true })
    }

    if (action === 'comment') {
      const text = typeof comment === 'string' ? comment.trim().slice(0, MAX_COMMENT_LENGTH) : ''
      if (!text) return badRequest('Comment is required')

      const result = await galleries.updateOne(photoFilter, {
        $push: {
          'photos.$.comments': {
            text,
            timestamp: new Date(),
            id: Date.now().toString(),
            author: by ?? null,
          },
        },
      })
      if (result.matchedCount === 0) return photoNotFound()

      // Route the client's comment into the WitUS Inbox so the conversation
      // lives alongside every other client touchpoint. Non-blocking: a missing
      // or unreachable Inbox never fails the client's comment (already saved).
      await notifyInbox({
        form_type: 'gallery-comment',
        submitter_name: by ?? gallery.clientName,
        submitter_email: gallery.clientEmail,
        payload: {
          galleryId: params.galleryId,
          photoId: params.photoId,
          eventName: gallery.eventName ?? null,
          comment: text,
          author: by ?? null,
        },
      })
      return NextResponse.json({ success: true })
    }

    if (action === 'favorite') {
      const result = await galleries.updateOne(photoFilter, {
        $set: { 'photos.$.isFavorite': isFavorite === true },
      })
      if (result.matchedCount === 0) return photoNotFound()
      return NextResponse.json({ success: true })
    }

    if (action === 'like') {
      const result = await galleries.updateOne(photoFilter, {
        $inc: { 'photos.$.likes': 1 },
      })
      if (result.matchedCount === 0) return photoNotFound()
      return NextResponse.json({ success: true })
    }

    return badRequest('Unknown action')
  } catch (error) {
    console.error('Error updating photo:', error)
    return NextResponse.json({ error: 'Failed to update photo' }, { status: 500 })
  }
}
