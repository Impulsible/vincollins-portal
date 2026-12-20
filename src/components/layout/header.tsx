/* eslint-disable react/no-unescaped-entities */
'use client'

import { useState, useEffect, Suspense, lazy, memo } from 'react'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils'
import { useHeaderData } from './header/useHeaderData'
import { Logo } from './header/Logo'
import { DesktopNav } from './header/DesktopNav'
import { UserSection } from './header/UserSection'
import { SearchBar } from './header/SearchBar'
import { MobileMenu } from './header/MobileMenu'
import { SignOutDialog } from './header/SignOutDialog'
import { ThemeToggle } from '@/components/layout/ThemeToggle'

const CBTDialog = lazy(() => import('./header/CBTDialog'))

export interface HeaderUser {
  id: string
  name: string
  firstName: string
  email: string
  role: 'admin' | 'teacher' | 'student'
  avatar?: string
  isAuthenticated: boolean
}

interface HeaderProps {
  user?: HeaderUser
  onLogout?: () => void
}

const HeaderShell = memo(() => (
  <header className="fixed top-0 left-0 right-0 w-full z-50 bg-gradient-to-r from-[#0A2472] to-[#1e3a8a] dark:from-slate-950 dark:to-slate-900 py-2 sm:py-3 border-b dark:border-slate-800/40">
    <div className="max-w-[1440px] mx-auto px-2.5 sm:px-4 lg:px-6">
      <div className="flex items-center justify-between gap-1.5 min-w-0">
        <div className="h-8 w-28 sm:w-32 bg-white/20 rounded animate-pulse shrink min-w-0" />
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="h-8 w-8 bg-white/20 rounded-full animate-pulse" />
          <div className="h-8 w-8 bg-white/20 rounded-full animate-pulse" />
        </div>
      </div>
    </div>
  </header>
))
HeaderShell.displayName = 'HeaderShell'

function HeaderContent({ user: propUser, onLogout }: HeaderProps) {
  const pathname = usePathname() || ''
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [showCbtInfo, setShowCbtInfo] = useState(false)
  const [showSignOut, setShowSignOut] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [isHydrated, setIsHydrated] = useState(false)

  const {
    user: fetchedUser,
    schoolSettings,
    notifications,
    unreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    isLoading,
    isAuthenticated,
  } = useHeaderData()

  useEffect(() => {
    setIsHydrated(true)
  }, [])

  const user = propUser || fetchedUser

  // =========================================================================
  // ✅ BULLETPROOF INVERTED ROUTE DETECTION:
  // A route is ONLY a dashboard route if it explicitly starts with one of these.
  // ALL other routes (/academics/*, /schools, /about, /) are MARKETING PAGES!
  // =========================================================================
  const isDashboardPage =
    pathname.startsWith('/student') ||
    pathname.startsWith('/staff') ||
    pathname.startsWith('/admin')

  const isPublicPage = !isDashboardPage

  const hasCachedUser =
    typeof window !== 'undefined' && localStorage.getItem('user_profile') !== null
  const effectiveIsAuthenticated = isAuthenticated || hasCachedUser || !!user

  // =========================================================================
  // ✅ BULLETPROOF NAVIGATION DECISION:
  // 1. Dashboard Nav is ONLY shown if on a dashboard page AND authenticated.
  // 2. Public Marketing Nav is shown EVERYWHERE ELSE (even if logged in!).
  // =========================================================================
  let showPublicNav = true
  let showDashboardNav = false

  if (!isHydrated || isLoading) {
    showPublicNav = false
    showDashboardNav = false
  } else if (isDashboardPage && effectiveIsAuthenticated) {
    // Only show student/teacher/admin nav when inside /student, /staff, or /admin
    showDashboardNav = true
    showPublicNav = false
  } else {
    // Marketing pages (/academics/playgroup, /, /about, etc.) ALWAYS get public nav
    showPublicNav = true
    showDashboardNav = false
  }

  // Scroll detection
  useEffect(() => {
    const cb = () => setScrolled(window.scrollY > 10)
    window.addEventListener('scroll', cb, { passive: true })
    return () => window.removeEventListener('scroll', cb)
  }, [])

  // Lock body scroll when mobile menu open
  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : 'unset'
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [mobileMenuOpen])

  if (!isHydrated) {
    return <HeaderShell />
  }

  return (
    <>
      <header
        className={cn(
          'fixed top-0 left-0 right-0 w-full z-50 transition-all duration-500',
          scrolled
            ? 'bg-[#0A2472]/95 dark:bg-slate-950/95 backdrop-blur-md shadow-2xl py-1.5 sm:py-2 border-b border-white/5 dark:border-slate-800/60'
            : 'bg-gradient-to-r from-[#0A2472] to-[#1e3a8a] dark:from-slate-950 dark:to-slate-900 py-2 sm:py-3 lg:py-4 border-b border-transparent dark:border-slate-800/20',
        )}
      >
        <div className="max-w-[1440px] mx-auto px-2.5 sm:px-4 lg:px-6 xl:px-8">
          <div className="flex items-center justify-between gap-1.5 sm:gap-3 min-w-0">
            <Logo schoolSettings={schoolSettings} />

            {/* ✅ DesktopNav will now ALWAYS receive isPublic={true} on /academics/playgroup */}
            <div className="hidden lg:flex flex-1 justify-center min-w-0">
              <DesktopNav
                userRole={showDashboardNav ? user?.role : undefined}
                pathname={pathname}
                isPublic={showPublicNav}
                onCbtClick={() => setShowCbtInfo(true)}
              />
            </div>

            <div className="flex items-center gap-1 sm:gap-2 shrink-0">
              <ThemeToggle align="end" className="h-8 w-8 sm:h-9 sm:w-9 shrink-0" />

              {/* ✅ isPublicPage is now TRUE on /academics/playgroup, 
                  so UserSection activates the amber "Go to Dashboard" button! */}
              <UserSection
                user={user}
                isAuthenticated={effectiveIsAuthenticated}
                pathname={pathname}
                notifications={notifications}
                unreadCount={unreadCount}
                isPublicPage={isPublicPage}
                onSearchToggle={() => setSearchOpen(!searchOpen)}
                onMobileToggle={() => setMobileMenuOpen(!mobileMenuOpen)}
                onSignOut={() => setShowSignOut(true)}
                mobileMenuOpen={mobileMenuOpen}
                onMarkAsRead={markAsRead}
                onMarkAllAsRead={markAllAsRead}
                onDeleteNotification={deleteNotification}
              />
            </div>
          </div>
        </div>

        <SearchBar
          open={searchOpen}
          query={searchQuery}
          onChange={setSearchQuery}
          onClose={() => setSearchOpen(false)}
        />
      </header>

      <MobileMenu
        open={mobileMenuOpen}
        onClose={() => setMobileMenuOpen(false)}
        user={user}
        schoolSettings={schoolSettings}
        onSignOut={() => setShowSignOut(true)}
        pathname={pathname}
      />

      <Suspense fallback={null}>
        {showCbtInfo && <CBTDialog open={showCbtInfo} onClose={() => setShowCbtInfo(false)} />}
      </Suspense>

      <SignOutDialog
        open={showSignOut}
        onClose={() => setShowSignOut(false)}
        onLogout={onLogout}
      />
    </>
  )
}

export const Header = memo(function Header(props: HeaderProps) {
  return (
    <Suspense fallback={<HeaderShell />}>
      <HeaderContent {...props} />
    </Suspense>
  )
})

export default Header