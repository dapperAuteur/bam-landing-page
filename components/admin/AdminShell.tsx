'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
// import { useAuth } from './../../contexts/AuthContext'
import { useSession } from 'next-auth/react'
import SignOutButton, { SignOutEverywhereButton } from '@/components/auth/SignOutButton'
import Dropdown from '@/components/ui/Dropdown'
import { ADMIN_GROUPS, activeAdminHref, isBlogPreviewPath } from '@/lib/admin-nav'


export default function AdminShell({
  children,
  witusEndSessionUrl = null,
}: {
  children: React.ReactNode
  /**
   * Server-resolved IdP endsession URL, threaded down from app/admin/layout.tsx, for the
   * "Sign out of WitUS everywhere" control. `null` when this deploy is not a configured WitUS
   * OIDC client, which hides that control. Plain "Sign out" is always local (BAM, 2026-10-29,
   * witus task 128 option (b)).
   */
  witusEndSessionUrl?: string | null
}) {
  // const { isAuthenticated, isAdmin, isLoading, logout } = useAuth()
  const { data: session, status } = useSession();
  const router = useRouter()
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    // Skip authentication check for login page
    if (pathname === '/login') {
      return
    }

    // Wait for session to load before making auth decisions
    if (status === 'loading') {
      return
    }

    // If not authenticated, redirect to login
    if (status === 'unauthenticated') {
      router.push('/login')
      return
    }

    // If authenticated but not admin, redirect to home
    if (session && session.user?.role !== 'admin') {
      router.push('/')
      return
    }
  }, [session, status, router, pathname])

  // Show loading spinner while checking authentication
  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  // Show login page if on login route
  if (pathname === '/login') {
    return children
  }

  // Show unauthorized if not authenticated or not admin
  if (status === 'unauthenticated' || !session || session.user?.role !== 'admin') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Access Denied</h2>
          <p className="text-gray-600 mb-6">You need admin privileges to access this page.</p>
          <button
            onClick={() => router.push('/')}
            className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700"
          >
            Go Home
          </button>
        </div>
      </div>
    )
  }

  // The draft preview passed the same gate as every admin page (above) but renders bare:
  // the public layout supplies the site chrome, and the page adds its own banner, so what
  // the admin sees is the post as it will publish.
  if (isBlogPreviewPath(pathname)) {
    return <>{children}</>
  }

  // Render admin layout with navigation
  const active = activeAdminHref(pathname)
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Admin Navigation: four grouped menus and one account menu instead of ten links, a
          greeting and two sign-out buttons in one row (BAM, 2026-12-08: "the items are bunched
          up"). Below lg the groups move into a menu panel. Groups live in lib/admin-nav.ts. */}
      <nav className="bg-white shadow-lg border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16 gap-4">
            <Link href="/admin/blog/posts" className="text-lg sm:text-xl font-semibold text-gray-900 whitespace-nowrap">
              BAM Admin
            </Link>

            <div className="hidden lg:flex items-center gap-6">
              {ADMIN_GROUPS.map((group) => {
                const groupActive = group.links.some((l) => l.href === active)
                return (
                  <Dropdown
                    key={group.label}
                    button={group.label}
                    buttonClassName={`flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                      groupActive ? 'bg-blue-100 text-blue-700' : 'text-gray-600 hover:text-gray-900'
                    }`}
                    width="w-48"
                  >
                    {(close) =>
                      group.links.map((l) => (
                        <Link
                          key={l.href}
                          href={l.href}
                          onClick={close}
                          aria-current={l.href === active ? 'page' : undefined}
                          className={`block px-4 py-2 text-sm ${
                            l.href === active ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-700 hover:bg-gray-50'
                          }`}
                        >
                          {l.label}
                        </Link>
                      ))
                    }
                  </Dropdown>
                )
              })}

              <div className="pl-6 border-l border-gray-200">
                <Dropdown
                  button="Account"
                  buttonClassName="flex items-center gap-1 rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                  align="right"
                  width="w-72"
                >
                  {() => (
                    <>
                      <p className="px-4 py-2 text-xs text-gray-500 truncate">Signed in as {session.user?.name ?? 'Admin'}</p>
                      <Link href="/" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">
                        View site
                      </Link>
                      <div className="border-t border-gray-100 mt-1 pt-1">
                        <SignOutButton
                          callbackUrl="/"
                          className="block w-full text-left px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-60"
                        />
                        <SignOutEverywhereButton
                          endSessionUrl={witusEndSessionUrl}
                          className="block w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                          helpClassName="px-4 pb-2 text-xs text-gray-600"
                        />
                      </div>
                    </>
                  )}
                </Dropdown>
              </div>
            </div>

            <button
              type="button"
              className="lg:hidden -mr-2 p-2 text-gray-700 hover:text-blue-600"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? 'Close admin menu' : 'Open admin menu'}
              aria-expanded={menuOpen}
              aria-controls="admin-mobile-menu"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>

          {menuOpen && (
            <div id="admin-mobile-menu" className="lg:hidden pb-4 divide-y divide-gray-100">
              {ADMIN_GROUPS.map((group) => (
                <div key={group.label} className="py-2">
                  <p className="px-1 pb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">{group.label}</p>
                  {group.links.map((l) => (
                    <Link
                      key={l.href}
                      href={l.href}
                      onClick={() => setMenuOpen(false)}
                      aria-current={l.href === active ? 'page' : undefined}
                      className={`block rounded py-2 pl-3 text-sm ${
                        l.href === active ? 'bg-blue-50 text-blue-700 font-medium' : 'text-gray-700 hover:text-blue-600'
                      }`}
                    >
                      {l.label}
                    </Link>
                  ))}
                </div>
              ))}
              <div className="py-2">
                <p className="px-1 pb-1 text-xs text-gray-500 truncate">Signed in as {session.user?.name ?? 'Admin'}</p>
                <Link href="/" className="block py-2 pl-3 text-sm text-gray-700 hover:text-blue-600">View site</Link>
                <SignOutButton
                  callbackUrl="/"
                  className="block w-full text-left py-2 pl-3 text-sm text-red-600 hover:text-red-800 disabled:opacity-60"
                />
                <SignOutEverywhereButton
                  endSessionUrl={witusEndSessionUrl}
                  className="block w-full text-left py-2 pl-3 text-sm text-gray-700 hover:text-gray-900 disabled:opacity-60"
                  helpClassName="pl-3 pb-2 text-xs text-gray-600"
                />
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Main Content */}
      <main className="py-10">
        <div className="max-w-7xl mx-auto sm:px-6 lg:px-8">
          {children}
        </div>
      </main>
    </div>
  )
}