import { useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { BusyOverlay } from '@/features/ticket/shared/components/LogoLoader'
import { useAction } from '@/features/ticket/shared/hooks/useAction'
import { useStaffAuth } from '@/features/ticket/accounts/hooks/useStaffAuth'
import { TICKET_ROUTES } from '@/features/ticket/routes'
import logo from '@/features/ticket/shared/assets/valencia-logo.jpg'

export function StaffLogin() {
  const { login } = useStaffAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const { busy, error, run } = useAction()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    await run(() => login(username, password))
  }

  return (
    <div className="portal-login">
      <BusyOverlay show={busy} label="Logging in" />
      <form className="admin-card login" onSubmit={submit}>
        <div className="login-brand">
          <img src={logo} alt="" />
          <div>
            <b>VALENCIA CITY</b>
            <small>ICT / ITSD SERVICES</small>
          </div>
        </div>
        <h1>Ticketing Staff Login</h1>
        <p className="hint">For the General Administrator, Section Supervisors and IT Technicians.</p>
        <label>Username<input type="text" value={username} autoComplete="username" autoFocus onChange={(e) => setUsername(e.target.value)} /></label>
        <label>Password<input type="password" value={password} autoComplete="current-password" onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p className="submit-err" role="alert">{error}</p>}
        <button type="submit" className="btn" disabled={busy || !username.trim() || !password}>{busy ? 'Logging in…' : 'Log in'}</button>
        <Link className="back-link" to={TICKET_ROUTES.serviceRequestForm}>Go to the public forms</Link>
      </form>
    </div>
  )
}
