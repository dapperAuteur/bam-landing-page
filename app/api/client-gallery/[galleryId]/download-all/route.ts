import archiver from 'archiver'
import { NextRequest, NextResponse } from 'next/server'
import { checkDownloadRateLimit, recordDownload } from './../../../../../lib/utils/download-rate-limit'
import { requireGalleryAccess } from '@/lib/client-gallery/access'
import { laptopCopyUrl, laptopFormat, usesLaptopCopy } from '@/lib/client-gallery/laptop-copy'

export async function POST(request: NextRequest, props: { params: Promise<{ galleryId: string }> }) {
  const params = await props.params;
  try {
    // Access code first (404 / 410 / 401), so a protected gallery is never zipped without it.
    const access = await requireGalleryAccess(request, params.galleryId)
    if (!access.ok) return access.response
    const { db, gallery } = access

    if (!gallery.settings?.allowDownloads) {
      return NextResponse.json({ error: 'Downloads not allowed' }, { status: 403 })
    }

    // Enforce download rate limiting (bulk download counts as number of photos)
    const ipAddress = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
    const photoCount = gallery.photos?.length || 0
    if (gallery.settings.downloadsPerSession) {
      const { allowed } = await checkDownloadRateLimit(
        db, params.galleryId, ipAddress, gallery.settings.downloadsPerSession
      )
      if (!allowed) {
        return NextResponse.json(
          { error: 'Download limit reached. Please try again later.' },
          { status: 429 }
        )
      }
    }

    const archive = archiver('zip')
    const chunks: Buffer[] = []

    archive.on('data', (chunk) => chunks.push(chunk))

    // "Allow Full Size Downloads" off: photos go in as laptop-size copies, like single downloads
    // (lib/client-gallery/laptop-copy.ts). A file that fails to fetch fails the whole zip, rather
    // than zipping an error page under a photo's name.
    for (const photo of gallery.photos ?? []) {
      const laptop = usesLaptopCopy(gallery.settings, photo)
      const response = await fetch(laptop ? laptopCopyUrl(photo, 'download') : photo.originalUrl)
      if (!response.ok) throw new Error(`Failed to fetch ${photo.id} (HTTP ${response.status})`)
      const buffer = await response.arrayBuffer()
      const ext = laptop ? laptopFormat(photo) : photo.metadata?.format || photo.mimeType?.split('/').pop() || 'jpg'
      archive.append(Buffer.from(buffer), { name: `${photo.title || photo.id}.${ext}` })
    }

    await archive.finalize()

    // Record downloads for rate limiting (one per photo in the zip)
    for (let i = 0; i < photoCount; i++) {
      await recordDownload(db, params.galleryId, ipAddress)
    }

    return new NextResponse(Buffer.concat(chunks), {
      headers: {
        'Content-Type': 'application/zip',
        'Content-Disposition': `attachment; filename="${gallery.eventName}.zip"`
      }
    })
  } catch (error) {
    console.error('Download-all error:', error)
    return NextResponse.json({ error: 'Download failed' }, { status: 500 })
  }
}