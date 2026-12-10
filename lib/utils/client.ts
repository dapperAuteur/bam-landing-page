import { isInboxEmail } from '@/lib/forms/inboxFields'
// import { clsx, type ClassValue } from "clsx"
// import { twMerge } from "tailwind-merge"

// export function cn(...inputs: ClassValue[]) {
//   return twMerge(clsx(inputs))
// }

// All your other utility functions EXCEPT the auth ones
// Any request with headers (a NextRequest is one), so lib/access/guess-limit.ts can pass a Request.
export function getClientIp(request: Pick<Request, 'headers'>): string {
  // Check forwarded headers first (for proxies, load balancers, CDNs)
  const forwardedFor = request.headers.get('x-forwarded-for')
  if (forwardedFor) {
    // x-forwarded-for can contain multiple IPs, take the first one
    return forwardedFor.split(',')[0].trim()
  }

  // Check other common proxy headers
  const realIp = request.headers.get('x-real-ip')
  if (realIp) return realIp

  const cfConnectingIp = request.headers.get('cf-connecting-ip') // Cloudflare
  if (cfConnectingIp) return cfConnectingIp

  const fastlyClientIp = request.headers.get('fastly-client-ip') // Fastly
  if (fastlyClientIp) return fastlyClientIp

  // Next 16 removed NextRequest.ip; the proxy headers above cover Vercel/CDN.
  // Final fallback
  return 'unknown'
}

/**
 * Validate an email address the way the WitUS Inbox does (zod's email pattern, see
 * lib/forms/inboxFields.ts), so a form that forwards to the Inbox never accepts an address
 * the Inbox then rejects with a 400 (which the visitor sees as a 502). The older
 * `[^\s@]+@[^\s@]+\.[^\s@]+` check let through addresses such as `sam@example.c`.
 */
export function isValidEmail(email: string): boolean {
  return isInboxEmail(email.trim())
}