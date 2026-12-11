import { NextRequest, NextResponse } from 'next/server'
import { loadGallery } from '@/lib/client-gallery/access'
import { mediaForViewer } from '@/lib/client-gallery/laptop-copy'

/**
 * The viewer's first call. A public gallery (Require Password off) comes back whole, without its
 * access code or the client's email. A protected one comes back with only what the access-code
 * form shows (event and client name) and no photos; the photos come from `/authenticate` once the
 * code matches. Until 2026-12-09 a protected gallery's description, event date and settings also
 * came back here, to anyone with the link.
 */
export async function GET(request: NextRequest, props: { params: Promise<{ galleryId: string }> }) {
  const params = await props.params;
  try {
    const loaded = await loadGallery(params.galleryId)
    if (!loaded.ok) return loaded.response
    const { gallery } = loaded

    // No settings at all stays closed too: before, that gallery made this route answer 500.
    if (!gallery.settings || gallery.settings.requirePassword) {
      return NextResponse.json({
        gallery: {
          galleryId: gallery.galleryId,
          eventName: gallery.eventName,
          clientName: gallery.clientName,
          settings: { requirePassword: true },
          photos: []
        }
      })
    }

    return NextResponse.json({
      gallery: {
        galleryId: gallery.galleryId,
        eventName: gallery.eventName,
        clientName: gallery.clientName,
        eventDate: gallery.eventDate,
        description: gallery.description,
        settings: gallery.settings,
        photos: mediaForViewer(gallery.settings, gallery.photos)
      }
    })
  } catch {
    return NextResponse.json({ error: 'Failed to fetch gallery' }, { status: 500 })
  }
}
