/**
 * Button colors. White on #2563eb is about 5.17:1 (luminance 1.0 vs 0.153), above the 4.5:1
 * WCAG AA floor for normal text; lib/__tests__/email-button-contrast.test.ts computes it.
 */
export const BUTTON_BACKGROUND = '#2563eb'
export const BUTTON_TEXT = '#ffffff'

/**
 * A "bulletproof" email button. Mail apps (Gmail first) drop or override the `.btn` rule in the
 * <style> block and paint the link in their own link blue, which left "View Your Gallery" as
 * dark blue text on a blue box (BAM, 2026-12-14). So every style lives inline on the <a>, the
 * label sits in a white <span> that the app's link color does not reach, and a table cell with
 * `bgcolor` paints the box for apps that ignore a link's background. The `.btn` rule stays as a
 * fallback; the inline `margin:0` keeps its margin from stretching the cell.
 */
function emailButton(href: string, label: string): string {
  return `
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" align="center" style="margin: 16px auto;">
        <tr>
          <td align="center" bgcolor="${BUTTON_BACKGROUND}" style="background-color: ${BUTTON_BACKGROUND}; border-radius: 6px;">
            <a href="${href}" class="btn" style="display: inline-block; padding: 12px 24px; margin: 0; background-color: ${BUTTON_BACKGROUND}; color: ${BUTTON_TEXT} !important; text-decoration: none; border-radius: 6px; font-weight: 600;"><span style="color: ${BUTTON_TEXT};">${label}</span></a>
          </td>
        </tr>
      </table>`
}

function baseTemplate(content: string): string {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; background-color: #f5f5f5; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .card { background: white; border-radius: 8px; padding: 32px; margin: 20px 0; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
    .header { text-align: center; padding: 20px 0; }
    .header h1 { color: #1a1a1a; font-size: 24px; margin: 0; }
    .btn { display: inline-block; padding: 12px 24px; background-color: #2563eb; color: #ffffff !important; text-decoration: none; border-radius: 6px; font-weight: 600; margin: 16px 0; }
    .btn:hover { background-color: #1d4ed8; }
    .footer { text-align: center; color: #888; font-size: 12px; padding: 20px 0; }
    .status-approved { color: #16a34a; font-weight: bold; }
    .status-rejected { color: #dc2626; font-weight: bold; }
    .status-revised { color: #ca8a04; font-weight: bold; }
    .note { background: #f9fafb; border-left: 4px solid #2563eb; padding: 12px 16px; margin: 16px 0; }
    ul { padding-left: 20px; }
    li { margin: 4px 0; }
  </style>
</head>
<body>
  <div class="container">
    ${content}
    <div class="footer">
      <p>BAM Consulting &bull; Brand Anthony McDonald</p>
    </div>
  </div>
</body>
</html>`
}

export function getProposalSharedTemplate({
  clientName,
  projectName,
  portalUrl,
  accessCode
}: {
  clientName: string
  projectName: string
  portalUrl: string
  accessCode?: string
}): string {
  return baseTemplate(`
    <div class="header">
      <h1>New Proposal</h1>
    </div>
    <div class="card">
      <p>Hi ${clientName},</p>
      <p>A new proposal has been prepared for you:</p>
      <h2 style="color: #1a1a1a;">${projectName}</h2>
      <p>You can review the full proposal, including scope of work, pricing, timeline, and any attached media using the link below.</p>
      ${emailButton(portalUrl, 'View Proposal')}
      ${accessCode ? `
        <div class="note">
          <strong>Access Code:</strong> ${accessCode}<br>
          <small>You'll need this code to access the proposal.</small>
        </div>
      ` : ''}
      <p>If you have any questions, feel free to reply to this email.</p>
      <p>Best regards,<br>Brand Anthony McDonald</p>
    </div>
  `)
}

export function getGalleryShareTemplate({
  clientName,
  eventName,
  galleryUrl,
  accessCode,
  message
}: {
  clientName: string
  eventName: string
  galleryUrl: string
  accessCode?: string
  message?: string
}): string {
  return baseTemplate(`
    <div class="header">
      <h1>Your photo gallery is ready</h1>
    </div>
    <div class="card">
      <p>Hi ${clientName},</p>
      <p>Your gallery for <strong>${eventName}</strong> is ready to view${accessCode ? ' (it\'s password protected; see the code below)' : ''}.</p>
      ${message ? `<div class="note">${message}</div>` : ''}
      <p>You can browse the photos, mark favorites, leave a comment on any image, and approve or request changes right from the gallery.</p>
      ${emailButton(galleryUrl, 'View Your Gallery')}
      ${accessCode ? `
        <div class="note">
          <strong>Access Code:</strong> ${accessCode}<br>
          <small>You'll need this code to open the gallery.</small>
        </div>
      ` : ''}
      <p>Just reply to this email if you have any questions. Your messages come straight to me.</p>
      <p>Best regards,<br>Brand Anthony McDonald</p>
    </div>
  `)
}

export function getProposalUpdatedTemplate({
  clientName,
  projectName,
  portalUrl,
  changes
}: {
  clientName: string
  projectName: string
  portalUrl: string
  changes: string[]
}): string {
  return baseTemplate(`
    <div class="header">
      <h1>Proposal Updated</h1>
    </div>
    <div class="card">
      <p>Hi ${clientName},</p>
      <p>The proposal <strong>${projectName}</strong> has been updated:</p>
      ${changes.length > 0 ? `
        <ul>
          ${changes.map(c => `<li>${c}</li>`).join('')}
        </ul>
      ` : ''}
      ${emailButton(portalUrl, 'View Updated Proposal')}
      <p>Best regards,<br>Brand Anthony McDonald</p>
    </div>
  `)
}

export function getApprovalNotificationTemplate({
  projectName,
  clientName,
  status,
  note
}: {
  projectName: string
  clientName: string
  status: string
  note?: string
}): string {
  const statusClass = status === 'Approved' ? 'status-approved' : status === 'Declined' ? 'status-rejected' : 'status-revised'

  return baseTemplate(`
    <div class="header">
      <h1>Proposal Response</h1>
    </div>
    <div class="card">
      <p><strong>${clientName}</strong> has responded to the proposal:</p>
      <h2 style="color: #1a1a1a;">${projectName}</h2>
      <p>Status: <span class="${statusClass}">${status}</span></p>
      ${note ? `
        <div class="note">
          <strong>Client's note:</strong><br>
          ${note}
        </div>
      ` : ''}
      <p>Check the admin dashboard for full details.</p>
    </div>
  `)
}

export function getCommentNotificationTemplate({
  projectName,
  clientName,
  comment
}: {
  projectName: string
  clientName: string
  comment: string
}): string {
  return baseTemplate(`
    <div class="header">
      <h1>New Comment</h1>
    </div>
    <div class="card">
      <p><strong>${clientName}</strong> commented on:</p>
      <h2 style="color: #1a1a1a;">${projectName}</h2>
      <div class="note">
        ${comment}
      </div>
      <p>Check the admin dashboard to respond.</p>
    </div>
  `)
}
