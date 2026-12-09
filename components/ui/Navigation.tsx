'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useSession } from 'next-auth/react'
import SignOutButton, { SignOutEverywhereButton } from '@/components/auth/SignOutButton'
import { Linkedin, Github } from 'lucide-react'
import Dropdown from '@/components/ui/Dropdown'
import { ADMIN_GROUPS } from '@/lib/admin-nav'

type NavItem = { href: string; label: string }

// Logically nested groups — keeps the inline bar narrow so it doesn't overflow
// horizontally (the old flat 9-link bar scrolled sideways once the authenticated
// Admin button was added).
const WORK: NavItem[] = [
  { href: '/projects', label: 'Projects' },
  { href: '/experience', label: 'Experience' },
  { href: '/#portfolio', label: 'Portfolio' },
  { href: '/photography', label: 'Photography' },
]
const LEARN: NavItem[] = [
  { href: '/learn', label: 'Courses' },
  { href: '/blog', label: 'Blog' },
]
const COMPANY: NavItem[] = [
  { href: '/#services', label: 'Services' },
  { href: '/#about', label: 'About' },
  { href: '/#contact', label: 'Contact' },
  { href: '/speaking', label: 'Speaking' },
]

function NavDropdown({ label, items }: { label: string; items: NavItem[] }) {
  return (
    <Dropdown
      button={label}
      buttonClassName="flex items-center gap-1 py-2 text-gray-700 hover:text-blue-600 transition-colors"
    >
      {(close) =>
        items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={close}
            className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 hover:text-blue-600"
          >
            {item.label}
          </Link>
        ))
      }
    </Dropdown>
  )
}

/** Mobile grouped section — a small heading + its links. */
function MobileGroup({
  heading,
  items,
  onNavigate,
}: {
  heading: string
  items: NavItem[]
  onNavigate: () => void
}) {
  return (
    <div className="py-1">
      <p className="px-1 pt-2 pb-1 text-xs font-semibold uppercase tracking-wide text-gray-400">
        {heading}
      </p>
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          className="block py-2 pl-3 text-gray-700 hover:text-blue-600"
          onClick={onNavigate}
        >
          {item.label}
        </Link>
      ))}
    </div>
  )
}

export default function Navigation({
  witusEndSessionUrl = null,
}: {
  /**
   * Server-resolved IdP endsession URL (app/layout.tsx -> PublicLayout -> here). When set, a
   * second "Sign out of WitUS everywhere" control appears next to "Sign out" and ends the
   * shared WitUS session AFTER destroying the local one. Plain "Sign out" is always local
   * (BAM, 2026-10-29, witus task 128 option (b)). `null` hides the everywhere control.
   */
  witusEndSessionUrl?: string | null
} = {}) {
  const [isOpen, setIsOpen] = useState(false)
  const { data: session } = useSession()

  const close = () => setIsOpen(false)

  return (
    <nav className="bg-white shadow-lg fixed w-full z-50 px-4 sm:px-6 lg:px-8">
      {/* Same frame as every page section (section-padding outside container-max), so the
          logo and the menu line up with the content below at every width. The old
          "mx-2 container-max" let mx-2 override mx-auto: the bar sat in the left 1280px
          of wide screens while the page centered. */}
      <div className="container-max">
        <div className="flex justify-between items-center py-4">
          <Link href="/" className="flex items-center" aria-label="Brand Anthony McDonald: Home">
            <Image
              src="/flywitus-platypus-logo.png"
              alt="Brand Anthony McDonald"
              width={55}
              height={40}
              priority
              sizes="55px"
              className="h-9 w-auto md:h-10"
            />
          </Link>

          {/* Desktop Menu — switches at xl so the hamburger covers the whole
              1024–1280px band where the old bar used to overflow. */}
          <div className="hidden xl:flex items-center space-x-5 2xl:space-x-8">
            <NavDropdown label="Work" items={WORK} />
            <NavDropdown label="Learn" items={LEARN} />
            <NavDropdown label="Company" items={COMPANY} />
            <Link
              href="/intake"
              className="text-gray-700 hover:text-blue-600 transition-colors font-medium"
            >
              Start a project
            </Link>

            {/* Social Links — only at very wide widths; they're also in the
                footer, and hiding them in the xl–2xl band keeps the bar from
                overflowing horizontally. */}
            <div className="hidden 2xl:flex items-center space-x-3">
              <a href="https://l.awews.com/brand-am-linkedin" target="_blank" rel="noopener noreferrer" className="text-gray-500 hover:text-blue-600 transition-colors" aria-label="LinkedIn">
                <Linkedin className="w-5 h-5" />
              </a>
              <a href="https://i.brandanthonymcdonald.com/github-profile" target="_blank" rel="noopener noreferrer" className="text-gray-500 hover:text-blue-600 transition-colors" aria-label="GitHub">
                <Github className="w-5 h-5" />
              </a>
              <a href="https://i.brandanthonymcdonald.com/bluesky" target="_blank" rel="noopener noreferrer" className="text-gray-500 hover:text-blue-600 transition-colors" aria-label="Bluesky">
                <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 10.8c-1.087-2.114-4.046-6.053-6.798-7.995C2.566.944 1.561 1.266.902 1.565.139 1.908 0 3.08 0 3.768c0 .69.378 5.65.624 6.479.785 2.627 3.6 3.476 6.164 3.208-4.318.6-8.084 2.057-3.915 7.235 4.522 5.178 6.278-1.466 7.127-3.39.849 1.924 2.236 8.46 7.127 3.39 4.169-5.178.403-6.635-3.915-7.235 2.564.268 5.379-.581 6.164-3.208.246-.829.624-5.789.624-6.478 0-.69-.139-1.861-.902-2.206-.659-.298-1.664-.62-4.3 1.24C12.046 4.746 9.087 8.685 12 10.8z"/></svg>
              </a>
            </div>

            {/* Auth — admin controls collapse into one dropdown so the
                authenticated bar is no wider than the logged-out one. */}
            {session ? (
              <Dropdown
                button="Admin"
                buttonClassName="flex items-center gap-1 bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 transition-colors"
                align="right"
                width="w-[26rem]"
              >
                {(closeMenu) => (
                  <>
                    <p className="px-4 py-1.5 text-xs text-gray-500 truncate">Signed in as {session?.user?.name}</p>
                    {/* The admin pages in their groups, two columns, so ten links stay short. */}
                    <div className="grid grid-cols-2 gap-x-2 px-2 pb-1">
                      {ADMIN_GROUPS.map((group) => (
                        <div key={group.label} className="py-1">
                          <p className="px-2 pt-1 pb-0.5 text-xs font-semibold uppercase tracking-wide text-gray-500">{group.label}</p>
                          {group.links.map((item) => (
                            <Link key={item.href} href={item.href} onClick={closeMenu} className="block rounded px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-50 hover:text-blue-600">
                              {item.label}
                            </Link>
                          ))}
                        </div>
                      ))}
                    </div>
                    <SignOutButton
                      onSignedOut={close}
                      className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 border-t border-gray-100 mt-1 disabled:opacity-60"
                    />
                    <SignOutEverywhereButton
                      endSessionUrl={witusEndSessionUrl}
                      onSignedOut={close}
                      className="block w-full text-left px-4 py-2 text-xs text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                      helpClassName="px-4 pb-2 text-xs text-gray-600"
                    />
                  </>
                )}
              </Dropdown>
            ) : (
              <Link
                href="/login"
                className="bg-blue-600 text-white px-4 py-2 rounded text-sm hover:bg-blue-700 transition-colors"
              >
                Login
              </Link>
            )}
          </div>

          {/* Mobile menu button */}
          <button
            className="xl:hidden -mr-2 p-2 text-gray-700 hover:text-blue-600"
            onClick={() => setIsOpen(!isOpen)}
            aria-label={isOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={isOpen}
            aria-controls="mobile-menu"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        </div>

        {/* Mobile Menu — same logical groups as desktop, plus the admin
            section (which previously only exposed a single "Admin Panel" link). */}
        {isOpen && (
          <div id="mobile-menu" className="xl:hidden py-4 divide-y divide-gray-100 max-h-[calc(100dvh-4.5rem)] overflow-y-auto overscroll-contain">
            <MobileGroup heading="Work" items={WORK} onNavigate={close} />
            <MobileGroup heading="Learn" items={LEARN} onNavigate={close} />
            <MobileGroup heading="Company" items={COMPANY} onNavigate={close} />
            <div className="py-2">
              <Link
                href="/intake"
                className="block py-2 pl-1 font-medium text-blue-600 hover:text-blue-800"
                onClick={close}
              >
                Start a project
              </Link>
            </div>

            {/* Mobile Auth */}
            <div className="pt-2">
              {session ? (
                <>
                  <p className="py-2 pl-1 text-sm text-gray-500 truncate">
                    Signed in as {session?.user?.name}
                  </p>
                  {ADMIN_GROUPS.map((group) => (
                    <MobileGroup key={group.label} heading={`Admin: ${group.label}`} items={group.links} onNavigate={close} />
                  ))}
                  <SignOutButton
                    onSignedOut={close}
                    className="block w-full text-left py-2 pl-1 text-red-600 hover:text-red-800 disabled:opacity-60"
                  />
                  <SignOutEverywhereButton
                    endSessionUrl={witusEndSessionUrl}
                    onSignedOut={close}
                    className="block w-full text-left py-2 pl-1 text-sm text-gray-700 hover:text-gray-900 disabled:opacity-60"
                    helpClassName="pl-1 pb-2 text-xs text-gray-600"
                  />
                </>
              ) : (
                <Link
                  href="/login"
                  className="block py-2 pl-1 text-blue-600 hover:text-blue-800 font-medium"
                  onClick={close}
                >
                  Login
                </Link>
              )}
            </div>
          </div>
        )}
      </div>
    </nav>
  )
}
