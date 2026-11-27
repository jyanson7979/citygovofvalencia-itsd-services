import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { StaffUser } from '@/features/ticket/shared/types/Tickets'
import { adminSession, SESSION_EXPIRED, staffApi } from '@/features/ticket/accounts/services/staff.service'

interface StaffAuthValue {
  user: StaffUser | null
  checking: boolean
  login: (username: string, password: string) => Promise<StaffUser>
  logout: () => void
  setUser: (u: StaffUser) => void
}

const StaffAuthContext = createContext<StaffAuthValue | null>(null)

/**
 * Login for the ticketing staff (General Administrator, Section Supervisors, IT Technicians).
 * This is separate from the document-tracker login: the ticketing API has its own accounts.
 */
export function StaffAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<StaffUser | null>(null)
  const [checking, setChecking] = useState(() => adminSession.get() !== null)

  useEffect(() => {
    if (adminSession.get()) {
      staffApi.me().then(setUser).catch(() => adminSession.clear()).finally(() => setChecking(false))
    }
    const expired = () => setUser(null)
    window.addEventListener(SESSION_EXPIRED, expired)
    return () => window.removeEventListener(SESSION_EXPIRED, expired)
  }, [])

  const login = useCallback(async (username: string, password: string) => {
    const u = await staffApi.login(username, password)
    setUser(u)
    return u
  }, [])

  const logout = useCallback(() => {
    adminSession.clear()
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, checking, login, logout, setUser }), [user, checking, login, logout])
  return <StaffAuthContext.Provider value={value}>{children}</StaffAuthContext.Provider>
}

export function useStaffAuth() {
  const ctx = useContext(StaffAuthContext)
  if (!ctx) throw new Error('useStaffAuth must be used within StaffAuthProvider')
  return ctx
}

/** For pages that only render after the staff login (inside TicketAdminLayout). */
export function useStaffUser(): StaffUser {
  const { user } = useStaffAuth()
  if (!user) throw new Error('useStaffUser used before the staff login')
  return user
}
