'use client'

import { useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  Home,
  BookOpen,
  Award,
  Library,
  User,
  MoreHorizontal,
  Bell,
  Settings,
  HelpCircle,
  LogOut,
  FileText,
  GraduationCap,
  X,
  Users,
  MonitorPlay,
  FileSpreadsheet,
  Activity,
  MessageSquare,
  Megaphone,
} from 'lucide-react'

import { cn } from '@/lib/utils'
import { instantLogout } from '@/lib/auth-utils'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetClose,
  SheetTrigger,
} from '@/components/ui/sheet'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'

type UserRole = 'student' | 'staff' | 'admin'

export interface MobileBottomNavProps {
  role: UserRole
  activeTab: string
  onTabChange: (tab: string) => void
  profile?: {
    full_name?: string
    display_name?: string
    email?: string
    photo_url?: string | null
    avatar_url?: string | null
    class?: string
  } | null
  onLogout?: () => void
  notificationCount?: number
  announcementCount?: number
}

interface NavItem {
  id: string
  label: string
  icon: React.ElementType
  route: string
  roles: UserRole[]
}

// ✅ Main Bottom Navigation Items (4 primary tabs) — Past Questions replaces Profile for students
const mainNavItems: NavItem[] = [
  // Student Main Items
  { id: 'overview', label: 'Home', icon: Home, route: '/student', roles: ['student'] },
  { id: 'exams', label: 'Exams', icon: BookOpen, route: '/student/exams', roles: ['student'] },
  { id: 'results', label: 'Results', icon: Award, route: '/student/results', roles: ['student'] },
  { id: 'past-questions', label: 'Past Qs', icon: Library, route: '/student/past-questions', roles: ['student'] },

  // Staff Main Items
  { id: 'staff-overview', label: 'Home', icon: Home, route: '/staff', roles: ['staff'] },
  { id: 'staff-exams', label: 'Exams', icon: MonitorPlay, route: '/staff/exams', roles: ['staff'] },
  { id: 'staff-students', label: 'Students', icon: Users, route: '/staff/students', roles: ['staff'] },
  { id: 'staff-profile', label: 'Profile', icon: User, route: '/staff/profile', roles: ['staff'] },

  // Admin Main Items
  { id: 'admin-overview', label: 'Home', icon: Home, route: '/admin', roles: ['admin'] },
  { id: 'admin-exams', label: 'Exams', icon: MonitorPlay, route: '/admin/exams', roles: ['admin'] },
  { id: 'admin-broad-sheet', label: 'Broad Sheet', icon: FileSpreadsheet, route: '/admin/broad-sheet', roles: ['admin'] },
  { id: 'admin-monitor', label: 'Monitor', icon: Activity, route: '/admin/monitor', roles: ['admin'] },
]

// ✅ More Menu Items — Profile is now here for students
const moreMenuItems: NavItem[] = [
  // Student More Items
  { id: 'profile', label: 'Profile', icon: User, route: '/student/profile', roles: ['student'] },
  { id: 'announcements', label: 'Announcements', icon: Megaphone, route: '/student/announcements', roles: ['student'] },
  { id: 'assignments', label: 'Assignments', icon: FileText, route: '/student/assignments', roles: ['student'] },
  { id: 'notifications', label: 'Notifications', icon: Bell, route: '/student/notifications', roles: ['student'] },
  { id: 'report-card', label: 'Report Card', icon: Award, route: '/student/report-card', roles: ['student'] },
  { id: 'settings', label: 'Settings', icon: Settings, route: '/student/settings', roles: ['student'] },
  { id: 'help', label: 'Help', icon: HelpCircle, route: '/student/help', roles: ['student'] },

  // Staff More Items
  { id: 'staff-announcements', label: 'Announcements', icon: Megaphone, route: '/staff/announcements', roles: ['staff'] },
  { id: 'staff-assignments', label: 'Assignments', icon: FileText, route: '/staff/assignments', roles: ['staff'] },
  { id: 'staff-notifications', label: 'Notifications', icon: Bell, route: '/staff/notifications', roles: ['staff'] },
  { id: 'staff-report-cards', label: 'Report Cards', icon: Award, route: '/staff/report-cards', roles: ['staff'] },
  { id: 'staff-settings', label: 'Settings', icon: Settings, route: '/staff/settings', roles: ['staff'] },
  { id: 'staff-help', label: 'Help', icon: HelpCircle, route: '/staff/help', roles: ['staff'] },

  // Admin More Items
  { id: 'admin-announcements', label: 'Announcements', icon: Megaphone, route: '/admin/announcements', roles: ['admin'] },
  { id: 'admin-students', label: 'Students', icon: GraduationCap, route: '/admin/students', roles: ['admin'] },
  { id: 'admin-staff', label: 'Staff', icon: Users, route: '/admin/staff', roles: ['admin'] },
  { id: 'admin-report-cards', label: 'Report Cards', icon: FileText, route: '/admin/report-cards', roles: ['admin'] },
  { id: 'admin-inquiries', label: 'Inquiries', icon: MessageSquare, route: '/admin/inquiries', roles: ['admin'] },
  { id: 'admin-settings', label: 'Settings', icon: Settings, route: '/admin/settings', roles: ['admin'] },
  { id: 'admin-help', label: 'Help & Support', icon: HelpCircle, route: '/admin/help', roles: ['admin'] },
]

const formatDisplayName = (name?: string): string => {
  if (!name) return 'User'
  return name
    .replace(/[._]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

const getInitials = (name?: string): string => {
  if (!name) return 'U'
  const parts = formatDisplayName(name).split(' ')
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  return parts[0].slice(0, 2).toUpperCase()
}

const getRoleDisplayName = (role: UserRole): string => {
  switch (role) {
    case 'admin':
      return 'Administrator'
    case 'staff':
      return 'Teacher'
    case 'student':
      return 'Student'
    default:
      return role
  }
}

export function MobileBottomNav({
  role,
  activeTab,
  onTabChange,
  profile,
  onLogout,
  notificationCount = 0,
  announcementCount = 0,
}: MobileBottomNavProps) {
  const router = useRouter()
  const pathname = usePathname()
  const [moreMenuOpen, setMoreMenuOpen] = useState(false)
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false)

  const mainItems = mainNavItems.filter((item) => item.roles.includes(role)).slice(0, 4)
  const moreItems = moreMenuItems.filter((item) => item.roles.includes(role))

  const handleNavigation = (route: string, tabId: string) => {
    onTabChange(tabId)
    router.push(route)
    setMoreMenuOpen(false)
  }

  const handleLogoutClick = () => {
    setMoreMenuOpen(false)
    setShowSignOutConfirm(true)
  }

  const confirmSignOut = () => {
    setShowSignOutConfirm(false)
    if (onLogout) {
      onLogout()
    } else {
      instantLogout()
    }
  }

  const isActive = (item: NavItem): boolean => {
    if (item.route === `/${role}`) return pathname === `/${role}`
    return pathname?.startsWith(item.route) || activeTab === item.id
  }

  const displayName = profile?.display_name || profile?.full_name || 'User'
  const avatarUrl = profile?.photo_url || profile?.avatar_url || undefined

  return (
    <>
      {/* Bottom Bar for Mobile Devices */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 shadow-lg safe-area-pb">
        <div className="flex items-center justify-around px-2 py-1">
          {mainItems.map((item) => {
            const Icon = item.icon
            const active = isActive(item)

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigation(item.route, item.id)}
                className={cn(
                  'flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-all relative cursor-pointer',
                  active
                    ? role === 'admin'
                      ? 'text-purple-600 dark:text-purple-400'
                      : role === 'staff'
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300'
                )}
              >
                {active && (
                  <motion.div
                    layoutId="activeTab"
                    className={cn(
                      'absolute inset-0 rounded-xl -z-10',
                      role === 'admin'
                        ? 'bg-purple-50 dark:bg-purple-950/30'
                        : role === 'staff'
                        ? 'bg-blue-50 dark:bg-blue-950/30'
                        : 'bg-emerald-50 dark:bg-emerald-950/30'
                    )}
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  />
                )}
                <Icon className={cn('h-5 w-5 transition-all', active && 'scale-110')} />
                <span className={cn('text-[10px] font-medium mt-0.5', active && 'font-semibold')}>
                  {item.label}
                </span>
              </button>
            )
          })}

          {/* More Drawer Trigger */}
          <Sheet open={moreMenuOpen} onOpenChange={setMoreMenuOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                className={cn(
                  'flex flex-col items-center justify-center py-1.5 px-3 rounded-xl transition-all relative cursor-pointer',
                  moreMenuOpen
                    ? role === 'admin'
                      ? 'text-purple-600 dark:text-purple-400'
                      : role === 'staff'
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                )}
              >
                {(notificationCount > 0 || announcementCount > 0) && (
                  <span className="absolute top-1 right-2.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-white dark:ring-slate-900" />
                )}
                <MoreHorizontal className="h-5 w-5" />
                <span className="text-[10px] font-medium mt-0.5">More</span>
              </button>
            </SheetTrigger>

            <SheetContent side="bottom" className="h-[85vh] rounded-t-3xl p-0">
              <SheetHeader className="p-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <SheetTitle className="text-lg font-bold">Menu</SheetTitle>
                  <SheetClose asChild>
                    <Button variant="ghost" size="icon" className="rounded-full">
                      <X className="h-5 w-5" />
                    </Button>
                  </SheetClose>
                </div>
              </SheetHeader>

              <ScrollArea className="h-full pb-20">
                {/* Profile Header */}
                <div className="p-4 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex items-center gap-3">
                    <Avatar
                      className={cn(
                        'h-14 w-14 ring-2',
                        role === 'admin'
                          ? 'ring-purple-100 dark:ring-purple-900'
                          : role === 'staff'
                          ? 'ring-blue-100 dark:ring-blue-900'
                          : 'ring-emerald-100 dark:ring-emerald-900'
                      )}
                    >
                      <AvatarImage src={avatarUrl} alt={displayName} />
                      <AvatarFallback
                        className={cn(
                          'bg-gradient-to-br text-white text-lg font-bold',
                          role === 'admin'
                            ? 'from-purple-600 to-indigo-600'
                            : role === 'staff'
                            ? 'from-blue-600 to-indigo-600'
                            : 'from-emerald-600 to-teal-600'
                        )}
                      >
                        {getInitials(displayName)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 dark:text-white truncate">
                        {displayName}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {profile?.email || ''}
                      </p>
                      <Badge
                        className={cn(
                          'text-[10px] text-white mt-1',
                          role === 'admin'
                            ? 'bg-purple-500'
                            : role === 'staff'
                            ? 'bg-blue-500'
                            : 'bg-emerald-500'
                        )}
                      >
                        {getRoleDisplayName(role)}
                      </Badge>
                    </div>
                  </div>
                </div>

                {/* More Navigation Items */}
                <div className="p-3">
                  <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider px-2 mb-2">
                    Navigation
                  </p>
                  <div className="space-y-1">
                    {moreItems.map((item) => {
                      const Icon = item.icon
                      const active = isActive(item)
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleNavigation(item.route, item.id)}
                          className={cn(
                            'w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all cursor-pointer',
                            active
                              ? role === 'admin'
                                ? 'bg-purple-50 dark:bg-purple-950/30 text-purple-700 dark:text-purple-300 font-semibold'
                                : role === 'staff'
                                ? 'bg-blue-50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 font-semibold'
                                : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 font-semibold'
                              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                          )}
                        >
                          <Icon className="h-5 w-5 shrink-0" />
                          <span className="text-sm font-medium">{item.label}</span>

                          {/* Badge for Notifications */}
                          {notificationCount > 0 &&
                            (item.id === 'notifications' || item.id === 'staff-notifications') && (
                              <Badge className="ml-auto bg-red-500 text-white text-[10px]">
                                {notificationCount}
                              </Badge>
                            )}

                          {/* Badge for Announcements */}
                          {announcementCount > 0 &&
                            (item.id === 'announcements' ||
                              item.id === 'staff-announcements' ||
                              item.id === 'admin-announcements') && (
                              <Badge className="ml-auto bg-amber-500 text-white text-[10px]">
                                {announcementCount}
                              </Badge>
                            )}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <Separator className="my-2" />

                {/* Logout Action */}
                <div className="p-3">
                  <button
                    type="button"
                    onClick={handleLogoutClick}
                    className="w-full flex items-center gap-3 px-3 py-3 rounded-xl bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50 transition-all font-medium text-sm cursor-pointer"
                  >
                    <LogOut className="h-5 w-5 shrink-0" />
                    <span>Sign Out</span>
                  </button>
                </div>

                <div className="p-4 text-center">
                  <p className="text-[10px] text-slate-400">Vincollins College • v1.0.0</p>
                </div>
              </ScrollArea>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {/* Confirmation Modal for Sign Out */}
      <AlertDialog open={showSignOutConfirm} onOpenChange={setShowSignOutConfirm}>
        <AlertDialogContent className="rounded-2xl max-w-[90vw] sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-lg sm:text-xl flex items-center gap-2">
              <div className="h-7 w-7 sm:h-8 sm:w-8 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                <LogOut className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-red-600 dark:text-red-400" />
              </div>
              Sign Out?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm text-slate-500">
              Are you sure you want to sign out of your account?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel className="rounded-xl text-sm">Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmSignOut}
              className="rounded-xl bg-gradient-to-r from-red-600 to-red-700 hover:from-red-700 hover:to-red-800 text-white shadow-md shadow-red-500/25 text-sm"
            >
              <LogOut className="mr-2 h-3.5 w-3.5 sm:h-4 sm:w-4" />
              Sign Out
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export default MobileBottomNav