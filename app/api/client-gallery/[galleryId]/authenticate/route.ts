// app/api/client-gallery/[galleryId]/authenticate/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { loadGallery } from '@/lib/client-gallery/access'
import { mediaForViewer } from '@/lib/client-gallery/laptop-copy'
import { checkAccessCode } from '@/lib/access/access-code'

/**
 * Checks a viewer's access code and returns the gallery with its photos. The code must be a
 * non-empty string that matches the stored one, so a gallery with no stored code can never be
 * unlocked here. Expired galleries answer 410, like the GET route. A wrong code counts toward the
 * guess limit, and too many recent failures answer 429 before the code is compared (see
 * lib/access/guess-limit.ts). The viewer keeps the code in memory and sends it on later calls
 * (see lib/client-gallery/access.ts).
 */
export async function POST(request: NextRequest, props: { params: Promise<{ galleryId: string }> }) {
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

    const loaded = await loadGallery(params.galleryId)
    if (!loaded.ok) return loaded.response
    const { db, gallery } = loaded

    const check = await checkAccessCode(db, { kind: 'gallery', id: params.galleryId }, request, gallery.accessCode, accessCode)
    if (!check.ok) return check.response

    return NextResponse.json({
      success: true,
      gallery: {
        galleryId: gallery.galleryId,
        eventName: gallery.eventName,
        clientName: gallery.clientName,
        eventDate: gallery.eventDate,
        description: gallery.description,
        photos: mediaForViewer(gallery.settings, gallery.photos),
        settings: gallery.settings
      }
    })
  } catch {
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 })
  }
}
