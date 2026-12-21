// src/components/student/MobileBottomNav.tsx
'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  BookOpen,
  Award,
  Library,
  User,
  MoreHorizontal,
  FileText,
  Users,
  TrendingUp,
  FileCheck,
  Megaphone,
  Bell,
  Settings,
  X,
} from 'lucide-react'

interface StudentMobileBottomNavProps {
  activeTab: string
  onTabChange: (tab: string) => void
  mobileMenuOpen?: boolean
  setMobileMenuOpen?: (open: boolean) => void
  notificationCount?: number
  announcementCount?: number
  role?: string
  profile?: any
  onLogout?: () => void
}

export function MobileBottomNav({
  activeTab,
  onTabChange,
  mobileMenuOpen: controlledOpen,
  setMobileMenuOpen: setControlledOpen,
  notificationCount = 0,
  announcementCount = 0,
}: StudentMobileBottomNavProps) {
  const [internalOpen, setInternalOpen] = useState(false)
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen
  const setIsOpen = setControlledOpen || setInternalOpen

  // 4 Primary Bottom Tabs — Past Questions has replaced Profile
  const mainTabs = [
    { id: 'overview', icon: LayoutDashboard, label: 'Home' },
    { id: 'exams', icon: BookOpen, label: 'Exams' },
    { id: 'results', icon: Award, label: 'Results' },
    { id: 'past-questions', icon: Library, label: 'Past Qs' },
  ]

  // Secondary Items in "More" Drawer — Profile is moved here
  const moreTabs = [
    { id: 'profile', icon: User, label: 'Profile' },
    { id: 'announcements', icon: Megaphone, label: 'Announcements', badge: announcementCount },
    { id: 'assignments', icon: FileText, label: 'Assignments' },
    { id: 'report-card', icon: FileCheck, label: 'Report Card' },
    { id: 'performance', icon: TrendingUp, label: 'Performance' },
    { id: 'classmates', icon: Users, label: 'Classmates' },
    { id: 'notifications', icon: Bell, label: 'Alerts', badge: notificationCount },
    { id: 'settings', icon: Settings, label: 'Settings' },
  ]

  const isMoreActive = moreTabs.some((t) => t.id === activeTab)

  return (
    <>
      {/* Backdrop overlay for drawer */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsOpen(false)}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          />
        )}
      </AnimatePresence>

      {/* Main Bottom Bar */}
      <nav
        aria-label="Student Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-2xl"
      >
        <div className="flex items-center justify-around px-2 py-1">
          {mainTabs.map((tab) => {
            const Icon = tab.icon
            const active = activeTab === tab.id

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onTabChange(tab.id)
                  setIsOpen(false)
                }}
                className={cn(
                  'flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-all relative flex-1 min-w-0 cursor-pointer',
                  active
                    ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                )}
              >
                {active && (
                  <motion.div
                    layoutId="studentActiveTabPill"
                    className="absolute inset-0 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl -z-10"
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  />
                )}
                <Icon className={cn('h-5 w-5 transition-transform shrink-0', active && 'scale-110')} />
                <span className="text-[10px] mt-0.5 truncate">{tab.label}</span>
              </button>
            )
          })}

          {/* More Drawer Button */}
          <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            className={cn(
              'flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-all relative flex-1 min-w-0 cursor-pointer',
              isOpen || isMoreActive
                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
            )}
          >
            {(notificationCount > 0 || announcementCount > 0) && (
              <span className="absolute top-1 right-3 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-slate-900" />
            )}
            <MoreHorizontal
              className={cn('h-5 w-5 transition-transform shrink-0', isOpen && 'rotate-90 scale-110')}
            />
            <span className="text-[10px] mt-0.5 truncate">More</span>
          </button>
        </div>

        {/* More Menu Drawer Popup */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              initial={{ opacity: 0, y: '100%' }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              className="absolute bottom-full left-0 right-0 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 shadow-2xl rounded-t-3xl p-4 max-h-[75vh] overflow-y-auto z-50"
            >
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                  Student Navigation & Tools
                </p>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {moreTabs.map((tab) => {
                  const Icon = tab.icon
                  const active = activeTab === tab.id

                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        onTabChange(tab.id)
                        setIsOpen(false)
                      }}
                      className={cn(
                        'flex flex-col items-center justify-center p-3 rounded-2xl transition-all relative border cursor-pointer',
                        active
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/50 font-semibold shadow-sm'
                          : 'border-slate-100 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400'
                      )}
                    >
                      {tab.badge && tab.badge > 0 ? (
                        <span className="absolute top-2 right-2 px-1.5 py-0.5 text-[9px] font-bold rounded-full bg-red-500 text-white leading-none">
                          {tab.badge}
                        </span>
                      ) : null}
                      <Icon
                        className={cn(
                          'h-5 w-5 mb-1.5',
                          active
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        )}
                      />
                      <span className="text-xs truncate w-full text-center">{tab.label}</span>
                    </button>
                  )
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </nav>
    </>
  )
}

export default MobileBottomNav