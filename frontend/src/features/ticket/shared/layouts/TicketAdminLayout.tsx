import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { ThemeSwitch } from '@/features/ticket/shared/components/ThemeSwitch'
import { useResolvedTheme, useThemePref } from '@/features/ticket/shared/lib/theme'
import { LogoLoader } from '@/features/ticket/shared/components/LogoLoader'
import { StaffLogin } from '@/features/ticket/accounts/components/StaffLogin'
import { useStaffAuth } from '@/features/ticket/accounts/hooks/useStaffAuth'
import { ROLE_LABELS } from '@/features/ticket/shared/types/Tickets'
import { TICKET_ROUTES } from '@/features/ticket/routes'
import '@/features/ticket/shared/styles/ticket.css'

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const up = () => setOnline(true)
    const down = () => setOnline(false)
    window.addEventListener('online', up)
    window.addEventListener('offline', down)
    return () => {
      window.removeEventListener('online', up)
      window.removeEventListener('offline', down)
    }
  }, [])
  return online
}

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')

/**
 * Staff pages of the ticketing system. They render inside the CityDocs DMS layout
 * (sidebar + header), after the ticketing staff login.
 */
export function TicketAdminLayout() {
  const { user, checking, logout } = useStaffAuth()
  const { pathname } = useLocation()
  const online = useOnline()
  const theme = useResolvedTheme()
  const { pref, setPref } = useThemePref()

  if (checking) {
    return (
      <div className="ticket-scope ticket-embedded" data-theme={theme}>
        <div className="portal-login"><LogoLoader compact size={72} /></div>
      </div>
    )
  }
  if (!user) {
    return (
      <div className="ticket-scope ticket-embedded" data-theme={theme}>
        <div className="theme-bar"><ThemeSwitch pref={pref} onChange={setPref} compact /></div>
        <StaffLogin />
      </div>
    )
  }
  if (user.mustChangePassword && pathname !== TICKET_ROUTES.password) {
    return <Navigate to={TICKET_ROUTES.password} replace />
  }

  return (
    <div className="ticket-scope ticket-embedded" data-theme={theme}>
      <div className="portal">
        <div className="portal-main">
          <div className="portal-body">
            <div className="staff-bar">
              <div className="who">
                <span className="avatar">{initials(user.fullName)}</span>
                <div>
                  <b>{user.fullName}</b>
                  <small>Ticketing &middot; {ROLE_LABELS[user.role]}{user.sectionName ? ` · ${user.sectionName}` : ''}</small>
                </div>
              </div>
              <ThemeSwitch pref={pref} onChange={setPref} compact />
              <span className={`online ${online ? '' : 'off'}`}>{online ? 'Online' : 'Offline'}</span>
              <button type="button" className="btn secondary" onClick={logout}>Log out of Ticketing</button>
            </div>
            {user.mustChangePassword && <p className="banner">Please change your temporary password before you continue.</p>}
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  )
}
