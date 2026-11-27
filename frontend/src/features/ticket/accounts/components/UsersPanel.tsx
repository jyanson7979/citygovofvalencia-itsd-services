import { staffApi } from '@/features/ticket/accounts/services/staff.service'
import { useCallback, useEffect, useState } from 'react'
import { useAction } from '@/features/ticket/shared/hooks/useAction'
import { ROLE_LABELS } from '@/features/ticket/shared/types/Tickets'
import type { Role, Section, StaffUser } from '@/features/ticket/shared/types/Tickets'
import itsdLogo from '@/features/ticket/shared/assets/itsd-logo.jpg'


const EMPTY = { username: '', fullName: '', role: 'it_technician' as Role, sectionId: '', password: '' }

export function UsersPanel({ me }: { me: StaffUser }) {
  const [users, setUsers] = useState<StaffUser[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [form, setForm] = useState(EMPTY)
  const [notice, setNotice] = useState('')
  const [open, setOpen] = useState(false)
  const [attempted, setAttempted] = useState(false)
  const [showPw, setShowPw] = useState(false)
  const { busy, error, run } = useAction()

  const refresh = useCallback(() => staffApi.users().then(setUsers).catch(() => undefined), [])
  useEffect(() => {
    refresh()
    staffApi.sections().then(setSections).catch(() => undefined)
  }, [refresh])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !busy) setOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, busy])

  const needsSection = form.role !== 'general_admin'
  const ready = form.username.trim() && form.fullName.trim() && form.password.length >= 8 && (!needsSection || form.sectionId)

  const openModal = () => {
    setNotice('')
    setAttempted(false)
    setForm(EMPTY)
    setShowPw(false)
    setOpen(true)
  }

  const create = async () => {
    setNotice('')
    setAttempted(true)
    const done = await run(async () => {
      await staffApi.createUser({ ...form, sectionId: needsSection ? form.sectionId : null })
      return true
    })
    if (done) {
      setForm(EMPTY)
      setOpen(false)
      setNotice('Account created. The person will be asked to change the password after the first login.')
      refresh()
    }
  }

  const toggle = async (u: StaffUser) => {
    await run(() => staffApi.updateUser(u.id, { isActive: !u.isActive }))
    refresh()
  }

  const reset = async (u: StaffUser) => {
    const password = window.prompt(`New temporary password for ${u.fullName} (at least 8 characters):`)
    if (!password) return
    const done = await run(async () => {
      await staffApi.updateUser(u.id, { password })
      return true
    })
    if (done) setNotice(`Password for ${u.username} was reset.`)
  }

  return (
    <section>
      <div className="users-head">
        <button type="button" className="btn" onClick={openModal}>Create account</button>
      </div>
      {notice && <p className="submit-ok" role="status">{notice}</p>}
      {!open && error && <p className="submit-err" role="alert">{error}</p>}

      {open && (
        <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) setOpen(false) }}>
          <div className="modal cam" role="dialog" aria-modal="true" aria-labelledby="create-account-title">
            <div className="cam-head">
              <img src={itsdLogo} alt="" className="cam-logo" />
              <div className="cam-titles">
                <small>City of Valencia &middot; Information Technology Services Division</small>
                <h2 id="create-account-title">Create Staff Account</h2>
              </div>
              <button type="button" className="cam-close" aria-label="Close" disabled={busy} onClick={() => setOpen(false)}>&times;</button>
            </div>
            <div className="cam-stripe" aria-hidden="true" />

            <div className="cam-body">
              <p className="cam-note">Fill in the details below. The new staff member will be asked to change the temporary password on first login.</p>

              <div className="cam-section">Account details</div>
              <div className="cam-grid">
                <label className="cam-field">
                  <span>Username <i>*</i></span>
                  <input type="text" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} autoComplete="off" autoFocus placeholder="e.g. jdelacruz" />
                </label>
                <label className="cam-field">
                  <span>Full name <i>*</i></span>
                  <input type="text" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} placeholder="e.g. Juan Dela Cruz" />
                </label>
              </div>

              <div className="cam-section">Role &amp; assignment</div>
              <div className="cam-grid">
                <label className="cam-field">
                  <span>Role <i>*</i></span>
                  <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })}>
                    {(Object.keys(ROLE_LABELS) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                  </select>
                </label>
                <label className="cam-field">
                  <span>Section {needsSection && <i>*</i>}</span>
                  <select value={form.sectionId} disabled={!needsSection} onChange={(e) => setForm({ ...form, sectionId: e.target.value })}>
                    <option value="">{needsSection ? 'Select section…' : 'Not needed'}</option>
                    {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </label>
              </div>

              <div className="cam-section">Security</div>
              <label className="cam-field">
                <span>Temporary password <i>*</i></span>
                <div className="cam-pw">
                  <input type={showPw ? 'text' : 'password'} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" placeholder="At least 8 characters" />
                  <button type="button" className="cam-eye" onClick={() => setShowPw((v) => !v)} aria-label={showPw ? 'Hide password' : 'Show password'}>{showPw ? 'Hide' : 'Show'}</button>
                </div>
                <em className={form.password.length >= 8 ? 'cam-hint ok' : 'cam-hint'}>
                  {form.password.length >= 8 ? '\u2713 Password length is acceptable' : `${form.password.length}/8 characters minimum`}
                </em>
              </label>

              {attempted && error && <p className="submit-err" role="alert">{error}</p>}
            </div>

            <div className="cam-foot">
              <span className="cam-req"><i>*</i> Required field</span>
              <div className="cam-btns">
                <button type="button" className="btn secondary" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
                <button type="button" className="btn" disabled={busy || !ready} onClick={create}>{busy ? 'Creating…' : 'Create account'}</button>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="table-wrap">
        <table className="users-table">
          <thead><tr><th>Username</th><th>Name</th><th>Role</th><th>Section</th><th>Status</th><th /></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className={u.isActive ? '' : 'off'}>
                <td>{u.username}</td>
                <td>{u.fullName}</td>
                <td>{ROLE_LABELS[u.role]}</td>
                <td>{u.sectionName ?? '-'}</td>
                <td>{u.isActive ? 'Active' : 'Deactivated'}</td>
                <td className="row-actions">
                  <button type="button" className="btn secondary" onClick={() => reset(u)}>Reset password</button>
                  {u.id !== me.id && <button type="button" className="btn secondary" onClick={() => toggle(u)}>{u.isActive ? 'Deactivate' : 'Activate'}</button>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
