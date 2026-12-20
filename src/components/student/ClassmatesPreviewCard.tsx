'use client'

import { useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Users, ArrowRight, GraduationCap, Sparkles, UserCheck, ShieldCheck } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'

// ============================================
// TYPES
// ============================================
export interface Classmate {
  id: string
  first_name?: string | null
  last_name?: string | null
  full_name: string
  display_name?: string | null
  class: string
  photo_url?: string | null
  department?: string
  vin_id?: string | null
}

interface ClassmatesPreviewCardProps {
  classmates: Classmate[]
  studentClass: string
  onViewAll: () => void
}

// ============================================
// THEME CONSTANTS & DEPARTMENT BADGES
// ============================================
const DEPARTMENT_BADGES: Record<
  string,
  { label: string; icon: string; pillColor: string; ringColor: string }
> = {
  Science: {
    label: 'Science',
    icon: '🔬',
    pillColor:
      'bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/20 hover:bg-blue-500/15',
    ringColor: 'ring-blue-500/30 dark:ring-blue-400/40',
  },
  Arts: {
    label: 'Arts',
    icon: '🎨',
    pillColor:
      'bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/20 hover:bg-purple-500/15',
    ringColor: 'ring-purple-500/30 dark:ring-purple-400/40',
  },
  Commercial: {
    label: 'Commercial',
    icon: '💼',
    pillColor:
      'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20 hover:bg-amber-500/15',
    ringColor: 'ring-amber-500/30 dark:ring-amber-400/40',
  },
  General: {
    label: 'Student',
    icon: '🌟',
    pillColor:
      'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20 hover:bg-emerald-500/15',
    ringColor: 'ring-emerald-500/30 dark:ring-emerald-400/40',
  },
}

const AVATAR_GRADIENTS = [
  'from-blue-600 via-indigo-600 to-violet-700',
  'from-emerald-500 via-teal-600 to-cyan-700',
  'from-purple-600 via-fuchsia-600 to-pink-600',
  'from-amber-500 via-orange-600 to-red-600',
  'from-rose-500 via-pink-600 to-purple-700',
  'from-cyan-500 via-blue-600 to-indigo-700',
]

// ============================================
// CANONICAL CLASS LEVEL ISOLATION
// ============================================
function getCanonicalYearGroup(className: string): string {
  if (!className) return ''
  const upper = className.trim().toUpperCase().replace(/\s+/g, '')

  // Match JSS first to avoid JSS1 being captured as SS1
  if (upper.startsWith('JSS1') || upper.startsWith('JS1') || upper.startsWith('J.S.S1')) return 'JSS1'
  if (upper.startsWith('JSS2') || upper.startsWith('JS2') || upper.startsWith('J.S.S2')) return 'JSS2'
  if (upper.startsWith('JSS3') || upper.startsWith('JS3') || upper.startsWith('J.S.S3')) return 'JSS3'

  if (upper.startsWith('SSS1') || upper.startsWith('SS1') || upper.startsWith('S.S.S1')) return 'SS1'
  if (upper.startsWith('SSS2') || upper.startsWith('SS2') || upper.startsWith('S.S.S2')) return 'SS2'
  if (upper.startsWith('SSS3') || upper.startsWith('SS3') || upper.startsWith('S.S.S3')) return 'SS3'

  return className.trim()
}

function getBestDisplayName(classmate: Classmate): string {
  if (classmate.display_name?.trim()) return classmate.display_name.trim()
  if (classmate.full_name?.trim()) return classmate.full_name.trim()
  if (classmate.first_name && classmate.last_name) return `${classmate.first_name} ${classmate.last_name}`
  if (classmate.first_name) return classmate.first_name
  return 'Student'
}

function getInitials(first_name?: string | null, last_name?: string | null, displayName?: string): string {
  if (displayName) {
    const parts = displayName.trim().split(/\s+/)
    if (parts.length >= 2) return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase()
    return parts[0].charAt(0).toUpperCase()
  }
  if (first_name && last_name) return (first_name.charAt(0) + last_name.charAt(0)).toUpperCase()
  if (first_name) return first_name.charAt(0).toUpperCase()
  return 'S'
}

function getAvatarColor(name: string): string {
  const index = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
  return AVATAR_GRADIENTS[index % AVATAR_GRADIENTS.length]
}

function getDepartmentBadge(department?: string) {
  const dept = department || 'General'
  return DEPARTMENT_BADGES[dept] || DEPARTMENT_BADGES.General
}

// ============================================
// SUB-COMPONENTS
// ============================================
function ClassmateTile({ classmate, onClick }: { classmate: Classmate; onClick: () => void }) {
  const displayName = getBestDisplayName(classmate)
  const deptConfig = getDepartmentBadge(classmate.department)
  const firstName = displayName.split(' ')[0]
  const lastName = displayName.split(' ').slice(1).join(' ')

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'group relative flex flex-col items-center justify-between p-3.5 sm:p-4 rounded-2xl',
        'bg-slate-50/80 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800/90',
        'border border-slate-200/70 dark:border-slate-800',
        'hover:border-emerald-500/30 dark:hover:border-emerald-500/40',
        'hover:shadow-lg hover:shadow-emerald-500/5 dark:hover:shadow-emerald-950/40',
        'transition-all duration-200 ease-out text-center cursor-pointer select-none'
      )}
    >
      {/* Top subtle badge identifier */}
      <div className="absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
        <UserCheck className="h-3.5 w-3.5 text-emerald-500" />
      </div>

      {/* Avatar Container with Department Ring Glow */}
      <div className="relative mb-2.5">
        <Avatar
          className={cn(
            'h-14 w-14 sm:h-16 sm:w-16 ring-2 transition-all duration-200 group-hover:scale-105 shadow-sm',
            deptConfig.ringColor,
            'ring-offset-2 ring-offset-white dark:ring-offset-slate-900'
          )}
        >
          <AvatarImage
            src={classmate.photo_url || undefined}
            alt={displayName}
            className="object-cover"
          />
          <AvatarFallback
            className={cn(
              'bg-gradient-to-br text-white font-bold text-sm sm:text-base tracking-wider shadow-inner',
              getAvatarColor(displayName)
            )}
          >
            {getInitials(classmate.first_name, classmate.last_name, displayName)}
          </AvatarFallback>
        </Avatar>

        {/* Live Status indicator */}
        <span className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900 shadow-sm" />
      </div>

      {/* Name Info */}
      <div className="w-full">
        <p
          className="font-semibold text-xs sm:text-sm text-slate-800 dark:text-slate-100 truncate w-full"
          title={displayName}
        >
          {firstName} {lastName ? lastName[0] + '.' : ''}
        </p>

        {/* Department Badge */}
        <div className="mt-1.5 flex justify-center">
          <Badge
            variant="outline"
            className={cn(
              'text-[10px] px-2 py-0.5 font-medium rounded-full border shadow-2xs gap-1 flex items-center transition-colors',
              deptConfig.pillColor
            )}
          >
            <span>{deptConfig.icon}</span>
            <span>{deptConfig.label}</span>
          </Badge>
        </div>
      </div>
    </button>
  )
}

function EmptyState() {
  return (
    <div className="relative text-center py-10 px-4 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40">
      <div className="h-12 w-12 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto mb-3 shadow-inner">
        <Users className="h-6 w-6" />
      </div>
      <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
        No Classmates Found Yet
      </p>
      <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-xs mx-auto">
        Your class roster will populate automatically once classmates join your year group.
      </p>
    </div>
  )
}

// ============================================
// MAIN COMPONENT
// ============================================
export function ClassmatesPreviewCard({
  classmates,
  studentClass,
  onViewAll,
}: ClassmatesPreviewCardProps) {
  const targetYearGroup = getCanonicalYearGroup(studentClass)

  // Strict Defensive Filter: Prevents JSS1-3 / SS1-3 crosstalk
  const filteredClassmates = useMemo(() => {
    return (classmates || []).filter((c) => {
      if (!c.class) return false
      return getCanonicalYearGroup(c.class) === targetYearGroup
    })
  }, [classmates, targetYearGroup])

  const displayClassmates = filteredClassmates.slice(0, 4)
  const remainingCount = Math.max(0, filteredClassmates.length - 4)

  return (
    <Card className="border border-slate-200/80 dark:border-slate-800/80 shadow-xs bg-white dark:bg-slate-900/90 backdrop-blur-md overflow-hidden w-full rounded-2xl transition-all duration-300">
      {/* Top Card Header */}
      <CardHeader className="p-4 sm:p-5 pb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500/20 to-teal-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 shadow-xs">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <CardTitle className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-50 tracking-tight">
                  {targetYearGroup || 'Class'} Directory
                </CardTitle>
                <Badge
                  variant="secondary"
                  className="text-xs font-semibold px-2 py-0.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200/60 dark:border-slate-700/60"
                >
                  {filteredClassmates.length}
                </Badge>
              </div>
              <CardDescription className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 mt-0.5">
                <GraduationCap className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" />
                <span>
                  {filteredClassmates.length} student{filteredClassmates.length !== 1 ? 's' : ''} enrolled in {targetYearGroup}
                </span>
              </CardDescription>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={onViewAll}
            className="group h-8 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50/60 dark:hover:bg-emerald-950/30 rounded-lg px-2.5 transition-colors cursor-pointer shrink-0"
          >
            <span>View All</span>
            <ArrowRight className="ml-1 h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Button>
        </div>
      </CardHeader>

      {/* Grid Content */}
      <CardContent className="p-4 sm:p-5 pt-1">
        {filteredClassmates.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="space-y-3">
            <div className="grid gap-2.5 sm:gap-3 grid-cols-2 sm:grid-cols-4">
              {displayClassmates.map((classmate) => (
                <ClassmateTile
                  key={classmate.id}
                  classmate={classmate}
                  onClick={onViewAll}
                />
              ))}
            </div>

            {/* Bottom Action Strip */}
            {remainingCount > 0 && (
              <Button
                variant="outline"
                size="sm"
                onClick={onViewAll}
                className="w-full mt-2 h-9 text-xs font-medium border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 text-slate-700 dark:text-slate-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50/50 dark:hover:bg-emerald-950/30 rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs"
              >
                <Sparkles className="h-3.5 w-3.5 text-emerald-500" />
                <span>
                  See all {filteredClassmates.length} classmates in {targetYearGroup}
                </span>
                <ArrowRight className="h-3 w-3 ml-0.5 opacity-70" />
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}