import { maskEmails } from '@/lib/logging/redact'
import {
  getProposalSharedTemplate,
  getProposalUpdatedTemplate,
  getApprovalNotificationTemplate,
  getCommentNotificationTemplate,
  getGalleryShareTemplate
} from './templates'

/**
 * Outbound email for the site: proposals, approvals, comments and client gallery links.
 *
 * Delivery is Mailgun's HTTP API, the ecosystem's one mailer (witus, FlashLearnAI and Tour Manager
 * send the same way). Before 2026-12-10 this file used nodemailer over SMTP with Gmail as the
 * default host, and no SMTP variable was ever set on Vercel, so nothing here was delivered.
 *
 * Env (Vercel, Production):
 *   MAILGUN_API_KEY  required. Type Secret. A domain sending key for MAILGUN_DOMAIN is enough.
 *   MAILGUN_DOMAIN   required. A sending domain verified in the Mailgun account.
 *   MAILGUN_REGION   optional. "eu" for an EU Mailgun account; anything else means the US API.
 *   EMAIL_FROM       optional. The From header; defaults to `BAM Consulting <noreply@MAILGUN_DOMAIN>`.
 *                    Its address must be on the Mailgun domain.
 *   ADMIN_EMAIL      where notifications go, and the Reply-To of every message, so a client's
 *                    reply reaches BAM rather than the no-reply sender.
 */

const ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'bam@awews.com'
const FROM_NAME = 'BAM Consulting'

/** Why a message was not delivered. Callers show the admin a plain reason; logs carry no address. */
export type MailResult =
  | { ok: true }
  | { ok: false; reason: 'not-configured' | 'rejected' | 'unreachable'; status?: number }

type MailEnv = Partial<Record<'MAILGUN_API_KEY' | 'MAILGUN_DOMAIN' | 'MAILGUN_REGION' | 'EMAIL_FROM', string>>

/** The Mailgun settings, or null when either required variable is missing or blank. */
export function mailgunConfig(env: MailEnv = process.env as MailEnv) {
  const apiKey = env.MAILGUN_API_KEY?.trim()
  const domain = env.MAILGUN_DOMAIN?.trim()
  if (!apiKey || !domain) return null
  const base = env.MAILGUN_REGION?.trim().toLowerCase() === 'eu' ? 'https://api.eu.mailgun.net' : 'https://api.mailgun.net'
  const from = env.EMAIL_FROM?.trim() || `${FROM_NAME} <noreply@${domain}>`
  return { apiKey, domain, from, url: `${base}/v3/${encodeURIComponent(domain)}/messages` }
}

/** True when the site can send email (used by the admin UI to warn before a send). */
export function isEmailConfigured(): boolean {
  return mailgunConfig() !== null
}

async function deliver(to: string, subject: string, html: string): Promise<MailResult> {
  const config = mailgunConfig()
  if (!config) {
    // No subject or address in the log line (shared rule: no personal data in logs).
    console.warn('[email] Mailgun is not configured (MAILGUN_API_KEY, MAILGUN_DOMAIN); message not sent.')
    return { ok: false, reason: 'not-configured' }
  }

  const form = new URLSearchParams()
  form.set('from', config.from)
  form.set('to', to)
  form.set('subject', subject)
  form.set('html', html)
  form.set('h:Reply-To', ADMIN_EMAIL)

  let res: Response
  try {
    res = await fetch(config.url, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`api:${config.apiKey}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
      signal: AbortSignal.timeout(15_000),
    })
  } catch (error) {
    console.error('[email] Mailgun unreachable:', error instanceof Error ? error.name : 'UnknownError')
    return { ok: false, reason: 'unreachable' }
  }

  if (!res.ok) {
    // Mailgun's error text can quote the recipient; mask addresses and keep the rest for diagnosis.
    const detail = maskEmails((await res.text().catch(() => '')).slice(0, 200))
    console.error(`[email] Mailgun refused the message (${res.status}):`, detail)
    return { ok: false, reason: 'rejected', status: res.status }
  }
  return { ok: true }
}

/** What the admin reads when a gallery link was not emailed. Names the fix, never an address. */
export function galleryShareFailureMessage(result: Exclude<MailResult, { ok: true }>): string {
  switch (result.reason) {
    case 'not-configured':
      return 'Email is not set up on this site yet (MAILGUN_API_KEY and MAILGUN_DOMAIN are missing; operator task 27). Nothing was sent. Copy the link below and send it yourself.'
    case 'rejected':
      return `Mailgun refused the message (HTTP ${result.status ?? '?'}). Nothing was sent. Check the sending domain and key in Mailgun, or copy the link below and send it yourself.`
    default:
      return 'Could not reach Mailgun. Nothing was sent. Try again in a minute, or copy the link below and send it yourself.'
  }
}

async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  return (await deliver(to, subject, html)).ok
}

/**
 * Send proposal shared notification to client
 */
export async function sendProposalSharedEmail(
  clientEmail: string,
  clientName: string,
  projectName: string,
  portalUrl: string,
  accessCode?: string
): Promise<boolean> {
  const subject = `New proposal: ${projectName}`
  const html = getProposalSharedTemplate({ clientName, projectName, portalUrl, accessCode })
  return sendEmail(clientEmail, subject, html)
}

/**
 * Send a client their photo-gallery link (with optional access code + note). Returns why it was
 * not delivered, so the admin sees "email is not set up" apart from "Mailgun refused it".
 */
export async function sendGalleryShareEmail(
  clientEmail: string,
  clientName: string,
  eventName: string,
  galleryUrl: string,
  accessCode?: string,
  message?: string
): Promise<MailResult> {
  const subject = `Your photo gallery: ${eventName}`
  const html = getGalleryShareTemplate({ clientName, eventName, galleryUrl, accessCode, message })
  return deliver(clientEmail, subject, html)
}

/**
 * Send proposal updated notification to client
 */
export async function sendProposalUpdatedEmail(
  clientEmail: string,
  clientName: string,
  projectName: string,
  portalUrl: string,
  changes: string[]
): Promise<boolean> {
  const subject = `Updated: ${projectName}`
  const html = getProposalUpdatedTemplate({ clientName, projectName, portalUrl, changes })
  return sendEmail(clientEmail, subject, html)
}

/**
 * Send approval/rejection notification to admin
 */
export async function sendApprovalNotificationEmail(
  projectName: string,
  clientName: string,
  status: string,
  note?: string
): Promise<boolean> {
  const statusLabel = status === 'approved' ? 'Approved' : status === 'rejected' ? 'Declined' : 'Revision Requested'
  const subject = `Proposal ${statusLabel}: ${projectName}`
  const html = getApprovalNotificationTemplate({ projectName, clientName, status: statusLabel, note })
  return sendEmail(ADMIN_EMAIL, subject, html)
}

/**
 * Send new comment notification to admin
 */
export async function sendCommentNotificationEmail(
  projectName: string,
  clientName: string,
  comment: string
): Promise<boolean> {
  const subject = `New comment on: ${projectName}`
  const html = getCommentNotificationTemplate({ projectName, clientName, comment })
  return sendEmail(ADMIN_EMAIL, subject, html)
}
