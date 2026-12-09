// app/api/client-gallery/[galleryId]/authenticate/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { accessCodeMatches, invalidCodeResponse, loadGallery } from '@/lib/client-gallery/access'

/**
 * Checks a viewer's access code and returns the gallery with its photos. The code must be a
 * non-empty string that matches the stored one, so a gallery with no stored code can never be
 * unlocked here. Expired galleries answer 410, like the GET route. The viewer keeps the code in
 * memory and sends it on later calls (see lib/client-gallery/access.ts).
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
    const { gallery } = loaded

    if (!accessCodeMatches(gallery.accessCode, accessCode)) {
      return invalidCodeResponse()
    }

    return NextResponse.json({
      success: true,
      gallery: {
        galleryId: gallery.galleryId,
        eventName: gallery.eventName,
        clientName: gallery.clientName,
        eventDate: gallery.eventDate,
        description: gallery.description,
        photos: gallery.photos || [],
        settings: gallery.settings
      }
    })
  } catch {
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 })
  }
}
