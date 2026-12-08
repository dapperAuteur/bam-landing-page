// The admin pages, grouped. Both the admin bar (components/admin/AdminShell.tsx) and the
// "Admin" menu on the public bar (components/ui/Navigation.tsx) read this list, so a new admin
// page is added once. Ten flat links plus the account controls did not fit one row (BAM,
// 2026-12-08: "the items are bunched up").

export type AdminLink = { href: string; label: string }
export type AdminGroup = { label: string; links: AdminLink[] }

export const ADMIN_GROUPS: AdminGroup[] = [
  {
    label: 'Blog',
    links: [
      { href: '/admin/blog/posts', label: 'Posts' },
      { href: '/admin/blog', label: 'Legacy posts' },
    ],
  },
  {
    label: 'Site',
    links: [
      { href: '/admin/content', label: 'Content' },
      { href: '/admin/photos', label: 'Photos' },
    ],
  },
  {
    label: 'Clients',
    links: [
      { href: '/admin/projects', label: 'Projects' },
      { href: '/admin/galleries', label: 'Galleries' },
      { href: '/admin/approvals', label: 'Approvals' },
      { href: '/admin/contact', label: 'Contacts' },
    ],
  },
  {
    label: 'System',
    links: [
      { href: '/admin/logs', label: 'Logs' },
      { href: '/admin/guide', label: 'Guide' },
    ],
  },
]

const ALL_HREFS = ADMIN_GROUPS.flatMap((g) => g.links.map((l) => l.href))

/**
 * The link a path belongs to: the longest admin href that is the path or a parent of it. So
 * /admin/blog/posts/123 is "Posts", and /admin/blog alone is "Legacy posts" (the old
 * startsWith check lit both up on every blog page).
 */
export function activeAdminHref(pathname: string | null | undefined): string | null {
  if (!pathname) return null
  let best: string | null = null
  for (const href of ALL_HREFS) {
    if ((pathname === href || pathname.startsWith(href + '/')) && (!best || href.length > best.length)) best = href
  }
  return best
}
