import { serviceTicketsApi } from '@/features/ticket/service-req/services/serviceRequest.service'
import { staffApi } from '@/features/ticket/accounts/services/staff.service'
import { AdminPrintTicket } from '@/features/ticket/service-req/components/AdminPrintTicket'
import { useAutoRefresh } from '@/features/ticket/shared/hooks/useAutoRefresh'
import { LogoLoader } from '@/features/ticket/shared/components/LogoLoader'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAction } from '@/features/ticket/shared/hooks/useAction'
import { formatStamp } from '@/features/ticket/shared/lib/format'
import { SR_STATUS_LABELS } from '@/features/ticket/shared/types/Tickets'
import type { Section, ServiceTicket, StaffUser } from '@/features/ticket/shared/types/Tickets'
import { StatusBadge } from '@/features/ticket/shared/components/StatusBadge'
import { RejectBox } from '@/features/ticket/shared/components/RejectBox'

const STATUSES = ['pending', 'accepted', 'assigned', 'in_progress', 'completed', 'received', 'rejected']

/** Tickets that are waiting for this person to act. */
function needsAction(user: StaffUser, t: ServiceTicket): boolean {
  if (user.role === 'general_admin') return t.status === 'pending'
  if (user.role === 'section_supervisor') return t.status === 'accepted'
  return t.status === 'assigned' || t.status === 'in_progress'
}

interface PanelProps {
  user: StaffUser
}

export function ServiceTicketsPanel({ user }: PanelProps) {
  const [tickets, setTickets] = useState<ServiceTicket[] | null>(null)
  const [sections, setSections] = useState<Section[]>([])
  const [technicians, setTechnicians] = useState<StaffUser[]>([])
  const [filter, setFilter] = useState('todo')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    setError('')
    try {
      setTickets(await serviceTicketsApi.tickets())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the tickets.')
    }
  }, [])

  useEffect(() => {
    refresh()
    if (user.role !== 'it_technician') {
      staffApi.sections().then(setSections).catch(() => undefined)
      staffApi.technicians().then(setTechnicians).catch(() => undefined)
    }
  }, [refresh, user.role])

  // Quietly pick up new requests (no spinner, no error banner).
  useAutoRefresh(async () => {
    try {
      setTickets(await serviceTicketsApi.tickets())
    } catch {
      /* keep what is shown */
    }
  })

  const replace = (updated: ServiceTicket) =>
    setTickets((prev) => (prev ? prev.map((t) => (t.id === updated.id ? { ...t, ...updated } : t)) : prev))

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (tickets ?? []).filter((t) => {
      if (filter === 'todo' ? !needsAction(user, t) : filter !== 'all' && t.status !== filter) return false
      return !q || [t.ticketNo, t.name, t.office, t.requestDetails, t.equipment].some((v) => v?.toLowerCase().includes(q))
    })
  }, [tickets, filter, query, user])

  const count = (status: string) => (tickets ?? []).filter((t) => t.status === status).length
  const todoCount = (tickets ?? []).filter((t) => needsAction(user, t)).length

  return (
    <section>
      <div className="panel-head">
        <div className="chips" role="tablist" aria-label="Filter tickets">
          <button type="button" className={`chip ${filter === 'todo' ? 'on' : ''}`} onClick={() => setFilter('todo')}>
            To do <b>{todoCount}</b>
          </button>
          <button type="button" className={`chip ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')}>
            All <b>{tickets?.length ?? 0}</b>
          </button>
          {STATUSES.map((s) => (
            <button key={s} type="button" className={`chip ${filter === s ? 'on' : ''}`} onClick={() => setFilter(s)}>
              {SR_STATUS_LABELS[s]} <b>{count(s)}</b>
            </button>
          ))}
        </div>
        <div className="panel-tools">
          <input type="search" value={query} placeholder="Search ticket, name, office…" onChange={(e) => setQuery(e.target.value)} aria-label="Search tickets" />
          <button type="button" className="btn secondary" onClick={refresh}>Refresh</button>
        </div>
      </div>

      {error && <p className="submit-err" role="alert">{error}</p>}
      {tickets === null && !error && <LogoLoader compact size={72} />}
      {tickets && visible.length === 0 && <p className="empty">No tickets here.</p>}

      {visible.map((t) => (
        <TicketCard key={t.id} ticket={t} user={user} sections={sections} technicians={technicians} onChange={replace} />
      ))}
    </section>
  )
}

function Field({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null
  return (
    <div className="field">
      <span>{label}</span>
      <p>{value}</p>
    </div>
  )
}

interface CardProps {
  ticket: ServiceTicket
  user: StaffUser
  sections: Section[]
  technicians: StaffUser[]
  onChange: (t: ServiceTicket) => void
}

function TicketCard({ ticket: t, user, sections, technicians, onChange }: CardProps) {
  const { busy, error, run } = useAction()
  const isAdmin = user.role === 'general_admin'
  const canAssign = isAdmin || user.role === 'section_supervisor'
  const isMyJob = isAdmin || t.technicianId === user.id

  const act = (action: string, body?: unknown) => async () => {
    const updated = await run(() => serviceTicketsApi.ticketAction(t.id, action, body))
    if (updated) onChange(updated)
  }

  return (
    <article className="admin-card" data-status={t.status}>
      <header>
        <strong>{t.ticketNo}</strong>
        <StatusBadge status={t.status} labels={SR_STATUS_LABELS} />
        <small>Submitted {formatStamp(t.createdAt)}</small>
        {isAdmin && <AdminPrintTicket info={{ ref: t.ticketNo, kind: 'service-request', name: t.name, office: t.office }} />}
      </header>

      <div className="admin-grid">
        <Field label="Office" value={t.office} />
        <Field label="Name" value={t.name} />
        <Field label="Contact number" value={t.contactNumber} />
        <Field label="Tag number" value={t.tagNumber} />
        <Field label="Equipment" value={[t.equipment, t.category, t.serviceType].filter(Boolean).join(' · ')} />
        <Field label="Level / power cord" value={[t.level && `Level ${t.level}`, t.withPowerCord && `Power cord: ${t.withPowerCord}`].filter(Boolean).join(' · ')} />
      </div>
      <Field label="Request details" value={t.requestDetails} />

      <ul className="trail">
        {t.acceptedAt && <li>Accepted by {t.acceptedBy} · {formatStamp(t.acceptedAt)}</li>}
        {t.assignedAt && <li>Assigned to {t.technicianName} ({t.sectionName}) by {t.assignedBy} · {formatStamp(t.assignedAt)}</li>}
        {t.startedAt && <li>Work started · {formatStamp(t.startedAt)}</li>}
        {t.accomplishedAt && <li>Completed by {t.techName} · {formatStamp(t.accomplishedAt)}</li>}
        {t.receivedAt && <li>Client received ({t.receivedBy}) · {formatStamp(t.receivedAt)}</li>}
        {t.status === 'rejected' && <li className="bad">Rejected by {t.rejectedBy}: {t.rejectReason}</li>}
      </ul>
      {(t.diagnosis || t.action || t.remarks) && (
        <div className="admin-grid">
          <Field label="Diagnosis" value={t.diagnosis} />
          <Field label="Action / recommendation" value={t.action} />
          <Field label="Technician remarks" value={t.remarks} />
        </div>
      )}

      <div className="admin-actions">
        {isAdmin && t.status === 'pending' && (
          <>
            <button type="button" className="btn" disabled={busy} onClick={act('accept')}>Accept</button>
            <RejectBox label="Reject" placeholder="Reason for rejecting" onReject={async (reason) => onChange(await serviceTicketsApi.ticketAction(t.id, 'reject', { reason }))} />
          </>
        )}
        {canAssign && (t.status === 'accepted' || t.status === 'assigned') && (
          <AssignForm ticket={t} user={user} sections={sections} technicians={technicians} busy={busy} onAssign={(body) => act('assign', body)()} />
        )}
        {isMyJob && t.status === 'assigned' && (
          <button type="button" className="btn" disabled={busy} onClick={act('start')}>Start work (set In progress)</button>
        )}
        {isMyJob && t.status === 'in_progress' && <CompleteForm ticket={t} busy={busy} onComplete={(body) => act('complete', body)()} />}
        {isAdmin && t.status === 'completed' && (
          <button type="button" className="btn secondary" disabled={busy} onClick={act('received')}>Mark received (for the client)</button>
        )}
      </div>
      {error && <p className="submit-err" role="alert">{error}</p>}
    </article>
  )
}

function AssignForm({ ticket, user, sections, technicians, busy, onAssign }: {
  ticket: ServiceTicket
  user: StaffUser
  sections: Section[]
  technicians: StaffUser[]
  busy: boolean
  onAssign: (body: { sectionId: string; technicianId: string }) => Promise<void>
}) {
  const [sectionId, setSectionId] = useState(ticket.sectionId ?? user.sectionId ?? '')
  const [technicianId, setTechnicianId] = useState(ticket.technicianId ?? '')
  const options = technicians.filter((x) => x.sectionId === sectionId)

  return (
    <div className="inline-form">
      <select value={sectionId} aria-label="Section" onChange={(e) => { setSectionId(e.target.value); setTechnicianId('') }}>
        <option value="">Assign to section…</option>
        {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <select value={technicianId} aria-label="Technician" disabled={!sectionId} onChange={(e) => setTechnicianId(e.target.value)}>
        <option value="">{sectionId && options.length === 0 ? 'No technician in this section' : 'Assign technician…'}</option>
        {options.map((x) => <option key={x.id} value={x.id}>{x.fullName}</option>)}
      </select>
      <button type="button" className="btn" disabled={busy || !sectionId || !technicianId} onClick={() => onAssign({ sectionId, technicianId })}>
        {ticket.status === 'assigned' ? 'Reassign' : 'Assign'}
      </button>
    </div>
  )
}

function CompleteForm({ ticket, busy, onComplete }: { ticket: ServiceTicket; busy: boolean; onComplete: (body: object) => Promise<void> }) {
  const [diagnosis, setDiagnosis] = useState(ticket.diagnosis ?? '')
  const [action, setAction] = useState(ticket.action ?? '')
  const [remarks, setRemarks] = useState('')
  const [resolved, setResolved] = useState(true)

  return (
    <div className="complete-form">
      <label>Diagnosis<textarea value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} /></label>
      <label>Action / recommendation<textarea value={action} onChange={(e) => setAction(e.target.value)} /></label>
      <label>Remarks (required)<textarea value={remarks} onChange={(e) => setRemarks(e.target.value)} /></label>
      <label className="check"><input type="checkbox" checked={resolved} onChange={(e) => setResolved(e.target.checked)} /> Resolved</label>
      <button type="button" className="btn" disabled={busy || !remarks.trim()} onClick={() => onComplete({ diagnosis, action, remarks, resolved })}>
        Set Completed
      </button>
    </div>
  )
}
