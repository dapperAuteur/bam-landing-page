/**
 * Download rules shared by the server and the browser. No imports, so client components can use it.
 *
 * LAPTOP_LONG_EDGE: with "Allow Full Size Downloads" off, clients get photo copies sized for a
 * laptop screen instead of the original files (BAM, 2026-12-11): 2560 px on the long edge, never
 * enlarged. That is the width of a 13-inch MacBook Air screen (2560 x 1664) and more than a Full HD
 * laptop screen (1920 x 1080), so a photo still fills the screen sharply, at about a fifth of the
 * pixels of a 24-megapixel camera file. Change the number here to change it everywhere, the admin
 * form's note included. How the copies are made: lib/client-gallery/laptop-copy.ts.
 */
export const LAPTOP_LONG_EDGE = 2560

/**
 * The file extension in a download's `Content-Disposition: attachment; filename="..."` header, or
 * null when there is none. The client gallery names a saved file with it, because a laptop-size
 * copy (lib/client-gallery/laptop-copy.ts) can be a JPEG when the original is, say, HEIC.
 * Safe for the browser: no imports.
 */
export function extensionFromDisposition(header: string | null | undefined): string | null {
  const match = /filename="[^"]*\.([A-Za-z0-9]{1,8})"/.exec(header ?? '')
  return match ? match[1].toLowerCase() : null
}
