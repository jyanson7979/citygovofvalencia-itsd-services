import { useState } from 'react'
import type { FormEvent } from 'react'
import { useAction } from '@/features/ticket/shared/hooks/useAction'
import { staffApi } from '@/features/ticket/accounts/services/staff.service'

export function ChangePasswordForm({ onDone }: { onDone: () => void }) {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [again, setAgain] = useState('')
  const { busy, error, run } = useAction()
  const mismatch = again !== '' && next !== again

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const ok = await run(async () => {
      await staffApi.changePassword(current, next)
      return true
    })
    if (ok) onDone()
  }

  return (
    <form className="admin-card user-form" onSubmit={submit}>
      <label>Current password<input type="password" value={current} autoComplete="current-password" onChange={(e) => setCurrent(e.target.value)} /></label>
      <label>New password (8+ characters)<input type="password" value={next} autoComplete="new-password" onChange={(e) => setNext(e.target.value)} /></label>
      <label>Type it again<input type="password" value={again} autoComplete="new-password" onChange={(e) => setAgain(e.target.value)} /></label>
      <button type="submit" className="btn" disabled={busy || !current || next.length < 8 || next !== again}>Save password</button>
      {mismatch && <p className="submit-err">The two new passwords don't match.</p>}
      {error && <p className="submit-err" role="alert">{error}</p>}
    </form>
  )
}
