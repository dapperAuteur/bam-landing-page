/**
 * Rules between a client gallery's settings, applied on every admin save (create and update).
 *
 * "Allow Full Size Downloads" only means something when downloads are allowed, so a gallery with
 * downloads off never stores it on. The admin form greys the box out too; this is the server-side
 * half, so an old form or a hand-made request cannot save the contradiction.
 *
 * Note (2026-12-10): no download route reads allowFullSize yet. A single download serves
 * Cloudinary's full-size `quality: auto:best` copy and "download all" zips the original files,
 * whatever the box says. The admin form says so next to the box.
 */
export function normalizeGallerySettings<T>(settings: T): T {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) return settings
  const s = settings as Record<string, unknown>
  if (s.allowDownloads === true || s.allowFullSize !== true) return settings
  return { ...s, allowFullSize: false } as T
}
