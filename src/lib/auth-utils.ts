// lib/auth-utils.ts - COMPLETE WITH CACHED AUTH STATE & INTERACTIVE PARTING REDIRECT
import { supabase } from '@/lib/supabase'

let isSigningOut = false

/**
 * Instantly logs the user out, saves parting info for the farewell screen,
 * purges sensitive tokens/cache, and routes to /auth/signed-out.
 */
export function instantLogout() {
  if (isSigningOut) {
    return
  }
  isSigningOut = true

  // 1. Capture parting details (Name, Role, Class) before storage is wiped
  let partingUser = {
    name: 'Student',
    role: 'student',
    class: '',
  }

  try {
    const cachedProfile = localStorage.getItem('user_profile')
    if (cachedProfile) {
      const profile = JSON.parse(cachedProfile)
      partingUser = {
        name:
          profile.first_name ||
          profile.full_name?.split(' ')[0] ||
          'User',
        role: (profile.role || 'student').toLowerCase(),
        class: profile.class || '',
      }
    }
  } catch {
    // Fallback defaults safely
  }

  // 2. Clear all sensitive credentials & session caches
  try {
    localStorage.clear()
    sessionStorage.clear()

    // 3. Store only the parting details for /auth/signed-out
    localStorage.setItem('vincollins_parting_user', JSON.stringify(partingUser))
  } catch {
    // Silently fail if storage is restricted
  }

  // 4. Hard redirect to the interactive sign-out page
  window.location.replace('/auth/signed-out')

  // 5. Background Supabase session termination
  setTimeout(() => {
    supabase.auth.signOut().catch(() => {})
    isSigningOut = false
  }, 1000)
}

// ============================================
// SYNCHRONOUS AUTH STATE CHECKING
// ============================================
export interface CachedAuthState {
  isAuthenticated: boolean
  user: {
    id: string
    full_name?: string
    first_name?: string
    last_name?: string
    email?: string
    role?: string
    avatar_url?: string
    photo_url?: string | null
    class?: string
  } | null
}

export function getCachedAuthState(): CachedAuthState {
  if (typeof window === 'undefined') {
    return { isAuthenticated: false, user: null }
  }

  const cachedProfile = localStorage.getItem('user_profile')
  if (!cachedProfile) {
    return { isAuthenticated: false, user: null }
  }

  try {
    const profile = JSON.parse(cachedProfile)
    if (profile && profile.id) {
      return {
        isAuthenticated: true,
        user: {
          id: profile.id,
          full_name: profile.full_name,
          first_name: profile.first_name,
          last_name: profile.last_name,
          email: profile.email,
          role: profile.role,
          avatar_url: profile.avatar_url,
          photo_url: profile.photo_url,
          class: profile.class,
        },
      }
    }
  } catch {
    // Invalid cache
    return { isAuthenticated: false, user: null }
  }

  return { isAuthenticated: false, user: null }
}

// ============================================
// SYNCHRONOUS CACHED HEADER USER HELPER
// ============================================
export function getCachedHeaderUser() {
  const { isAuthenticated, user } = getCachedAuthState()
  if (!isAuthenticated || !user) return null

  const displayName = user.full_name || user.first_name || 'User'
  const nameParts = displayName.trim().split(/\s+/)
  const firstName = user.first_name || nameParts[0] || 'User'

  let role: 'admin' | 'teacher' | 'student' = 'student'
  const userRole = user.role?.toLowerCase()
  if (userRole === 'admin') role = 'admin'
  else if (userRole === 'staff' || userRole === 'teacher') role = 'teacher'

  return {
    id: user.id,
    name: displayName,
    firstName,
    email: user.email || '',
    role,
    avatar: user.avatar_url || user.photo_url || undefined,
    isAuthenticated: true,
  }
}