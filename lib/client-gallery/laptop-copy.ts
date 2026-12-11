import { v2 as cloudinary } from 'cloudinary'
import type { ClientMedia, GallerySettings } from '@/types/client-gallery'
import { LAPTOP_LONG_EDGE } from './downloads'

/**
 * Laptop-size copies for client galleries with "Allow Full Size Downloads" off. The size and why
 * it was chosen: LAPTOP_LONG_EDGE in lib/client-gallery/downloads.ts.
 *
 * Only photos get the smaller copy. Videos and documents are always the original files.
 *
 * What this covers: both download routes, and the photo links the viewer receives (the lightbox and
 * slideshow load `originalUrl`, so with the box off that is the laptop copy too, and right-click
 * "Save image" gets the same copy as Download). What it does not: Cloudinary serves any public
 * image URL, so someone who edits the copy's URL by hand can still reach the original, unless
 * Strict Transformations is turned on in the Cloudinary account.
 */
export { LAPTOP_LONG_EDGE }

type MediaLike = Pick<ClientMedia, 'id' | 'cloudinaryId' | 'mediaType' | 'resourceType' | 'metadata' | 'mimeType'>

/**
 * True when this gallery hands out original files: Allow Downloads and the full-size box both on.
 * A gallery saved before 2026-12-10 can store the box as on with downloads off; the admin form shows
 * that box unticked, so it counts as off here too.
 */
export function servesFullSize(settings: Partial<GallerySettings> | null | undefined): boolean {
  return settings?.allowDownloads === true && settings.allowFullSize === true
}

/** True when this item is a photo, the only kind that gets a laptop copy. */
export function isPhoto(item: MediaLike): boolean {
  return (item.resourceType ?? 'image') === 'image' && (item.mediaType ?? 'image') === 'image'
}

/** True when this gallery gives this item as a laptop copy instead of the original. */
export function usesLaptopCopy(settings: Partial<GallerySettings> | null | undefined, item: MediaLike): boolean {
  return !servesFullSize(settings) && isPhoto(item)
}

const KEPT_FORMATS = new Set(['jpg', 'png', 'gif', 'webp'])

/**
 * File format of a downloaded laptop copy. Common web formats stay as they are (a PNG keeps its
 * transparency); anything else, such as HEIC from an iPhone or TIFF, becomes a JPEG every laptop
 * opens.
 */
export function laptopFormat(item: MediaLike): string {
  const format = (item.metadata?.format ?? '').toLowerCase().replace(/^jpeg$/, 'jpg')
  return KEPT_FORMATS.has(format) ? format : 'jpg'
}

/** MIME type for a laptop copy's format. */
export function laptopContentType(format: string): string {
  return format === 'jpg' ? 'image/jpeg' : `image/${format}`
}

/**
 * Cloudinary URL of an item's laptop copy. `download` fixes the file format (see laptopFormat);
 * `view` lets Cloudinary pick the best format for the browser.
 */
export function laptopCopyUrl(item: MediaLike, purpose: 'download' | 'view'): string {
  const transformation = {
    crop: 'limit',
    width: LAPTOP_LONG_EDGE,
    height: LAPTOP_LONG_EDGE,
    quality: 'auto:best',
    ...(purpose === 'view' ? { fetch_format: 'auto' } : {}),
  }
  return cloudinary.url(item.cloudinaryId || item.id, {
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    secure: true,
    resource_type: 'image',
    transformation: [transformation],
    ...(purpose === 'download' ? { format: laptopFormat(item) } : {}),
  })
}

/**
 * The items a client's viewer receives. With full size off, each photo's `originalUrl` is its laptop
 * copy, so the original file's link never reaches the browser. With the box on, nothing changes.
 */
export function mediaForViewer<T extends MediaLike & { originalUrl: string }>(
  settings: Partial<GallerySettings> | null | undefined,
  items: T[] | null | undefined
): T[] {
  const list = items ?? []
  if (servesFullSize(settings)) return list
  return list.map((item) => (isPhoto(item) ? { ...item, originalUrl: laptopCopyUrl(item, 'view') } : item))
}
