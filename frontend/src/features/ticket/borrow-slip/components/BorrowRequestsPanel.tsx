import { borrowAdminApi } from '@/features/ticket/borrow-slip/services/borrowSlip.service'
import { AdminPrintTicket } from '@/features/ticket/service-req/components/AdminPrintTicket'
import { useAutoRefresh } from '@/features/ticket/shared/hooks/useAutoRefresh'
import { LogoLoader } from '@/features/ticket/shared/components/LogoLoader'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAction } from '@/features/ticket/shared/hooks/useAction'
import { formatDate, formatStamp } from '@/features/ticket/shared/lib/format'
import { EQUIPMENT_TYPES } from '@/features/ticket/borrow-slip/types/BorrowSlip'
import { BR_STATUS_LABELS } from '@/features/ticket/shared/types/Tickets'
import type { BorrowRequestRow } from '@/features/ticket/shared/types/Tickets'
import { StatusBadge } from '@/features/ticket/shared/components/StatusBadge'
import { RejectBox } from '@/features/ticket/shared/components/RejectBox'

const STATUSES = ['pending', 'accepted', 'slip_submitted', 'released', 'returned', 'client_signed', 'completed', 'rejected']
const TODO = ['pending', 'slip_submitted', 'released', 'returned', 'client_signed']

export function BorrowRequestsPanel() {
  const [rows, setRows] = useState<BorrowRequestRow[] | null>(null)
  const [filter, setFilter] = useState('todo')
  const [query, setQuery] = useState('')
  const [error, setError] = useState('')

  const refresh = useCallback(async () => {
    setError('')
    try {
      setRows(await borrowAdminApi.borrowRequests())
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load the borrow requests.')
    }
  }, [])
  useEffect(() => {
    refresh()
  }, [refresh])

  // Quietly pick up new requests (no spinner, no error banner).
  useAutoRefresh(async () => {
    try {
      setRows(await borrowAdminApi.borrowRequests())
    } catch {
      /* keep what is shown */
    }
  })

  const replace = (updated: BorrowRequestRow) => setRows((prev) => (prev ? prev.map((r) => (r.id === updated.id ? updated : r)) : prev))

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (rows ?? []).filter((r) => {
      if (filter === 'todo' ? !TODO.includes(r.status) : filter !== 'all' && r.status !== filter) return false
      return !q || [r.refNo, r.name, r.office, r.equipmentRequested, r.activity].some((v) => v?.toLowerCase().includes(q))
    })
  }, [rows, filter, query])
  const count = (s: string) => (rows ?? []).filter((r) => r.status === s).length

  return (
    <section>
      <div className="panel-head">
        <div className="chips">
          <button type="button" className={`chip ${filter === 'todo' ? 'on' : ''}`} onClick={() => setFilter('todo')}>
            To do <b>{(rows ?? []).filter((r) => TODO.includes(r.status)).length}</b>
          </button>
          <button type="button" className={`chip ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')}>
            All <b>{rows?.length ?? 0}</b>
          </button>
          {STATUSES.map((s) => (
            <button key={s} type="button" className={`chip ${filter === s ? 'on' : ''}`} onClick={() => setFilter(s)}>
              {BR_STATUS_LABELS[s]} <b>{count(s)}</b>
            </button>
          ))}
        </div>
        <div className="panel-tools">
          <input type="search" value={query} placeholder="Search reference, name, equipment…" onChange={(e) => setQuery(e.target.value)} aria-label="Search borrow requests" />
          <button type="button" className="btn secondary" onClick={refresh}>Refresh</button>
        </div>
      </div>

      {error && <p className="submit-err" role="alert">{error}</p>}
      {rows === null && !error && <LogoLoader compact size={72} />}
      {rows && visible.length === 0 && <p className="empty">No borrow requests here.</p>}
      {visible.map((r) => <BorrowCard key={r.id} row={r} onChange={replace} />)}
    </section>
  )
}

function BorrowCard({ row: r, onChange }: { row: BorrowRequestRow; onChange: (r: BorrowRequestRow) => void }) {
  const { busy, error, run } = useAction()
  const [clientName, setClientName] = useState(r.name)

  const act = (action: string, body?: unknown) => async () => {
    const updated = await run(() => borrowAdminApi.borrowAction(r.id, action, body))
    if (updated) onChange(updated)
  }
  const types = r.slip?.equipmentTypes.map((k) => EQUIPMENT_TYPES.find((t) => t.key === k)?.label ?? k).join(', ')

  return (
    <article className="admin-card" data-status={r.status}>
      <header>
        <strong>{r.refNo}</strong>
        <StatusBadge status={r.status} labels={BR_STATUS_LABELS} />
        <small>Request letter {formatStamp(r.createdAt)}</small>
        <AdminPrintTicket info={{ ref: r.refNo, kind: 'borrow-slip', name: r.name, office: r.office }} />
      </header>

      <div className="admin-grid">
        <Info label="Office" value={r.office} />
        <Info label="Name" value={r.name} />
        <Info label="Contact number" value={r.contactNumber} />
        <Info label="Equipment requested" value={r.equipmentRequested} />
        <Info label="Activity" value={r.activity} />
        <Info label="Date of activity" value={r.activityDate && formatDate(r.activityDate)} />
        <Info label="Expected return" value={r.returnDate && formatDate(r.returnDate)} />
        <Info label="Purpose" value={r.purpose} />
      </div>

      {r.slip && (
        <div className="slip-box">
          <b>Borrow slip filled out by the client</b>
          <div className="admin-grid">
            <Info label="Equipment type" value={[types, r.slip.otherSpecify].filter(Boolean).join(' · ')} />
            <Info label="Tag no." value={r.slip.tagNumber} />
            <Info label="Serial no." value={r.slip.serialNumber} />
            <Info label="Brand / model" value={[r.slip.brand, r.slip.model].filter(Boolean).join(' ')} />
            <Info label="PAR no." value={r.slip.parNumber} />
            <Info label="PAR assigned to" value={r.slip.parAssignedTo} />
            <Info label="Amount" value={r.slip.amount} />
            <Info label="Borrowed by" value={r.slip.borrowedBy} />
          </div>
        </div>
      )}

      <ul className="trail">
        {r.reviewedAt && r.status !== 'rejected' && <li>Accepted by {r.reviewedBy} · {formatStamp(r.reviewedAt)}</li>}
        {r.releasedAt && <li>Item released by {r.releasedBy} · {formatStamp(r.releasedAt)}</li>}
        {r.returnedAt && <li>Item returned · {formatStamp(r.returnedAt)}</li>}
        {r.clientSignedAt && <li>Client signed the receiving section ({r.clientSignedBy}) · {formatStamp(r.clientSignedAt)}</li>}
        {r.completedAt && <li>Admin signed as receiver ({r.receivedBy}) · {formatStamp(r.completedAt)}</li>}
        {r.status === 'rejected' && <li className="bad">Rejected by {r.reviewedBy}: {r.rejectReason}</li>}
      </ul>

      <div className="admin-actions">
        {r.status === 'pending' && (
          <>
            <button type="button" className="btn" disabled={busy} onClick={act('accept')}>Accept (item is available)</button>
            <RejectBox label="Reject" placeholder="Item unavailable or already borrowed" onReject={async (reason) => onChange(await borrowAdminApi.borrowAction(r.id, 'reject', { reason }))} />
          </>
        )}
        {r.status === 'accepted' && <span className="hint">Waiting for the client to fill out the Borrow Slip.</span>}
        {r.status === 'slip_submitted' && <button type="button" className="btn" disabled={busy} onClick={act('release')}>Release the borrowed item</button>}
        {r.status === 'released' && <button type="button" className="btn" disabled={busy} onClick={act('returned')}>Item returned</button>}
        {r.status === 'returned' && (
          <div className="inline-form">
            <span className="hint">The client can sign on the Track page, or you can record a paper signature:</span>
            <input type="text" value={clientName} onChange={(e) => setClientName(e.target.value)} aria-label="Client name" />
            <button type="button" className="btn secondary" disabled={busy || !clientName.trim()} onClick={act('client-signed', { name: clientName })}>Record client signature</button>
          </div>
        )}
        {r.status === 'client_signed' && <button type="button" className="btn" disabled={busy} onClick={act('complete')}>Sign as receiver (complete)</button>}
      </div>
      {error && <p className="submit-err" role="alert">{error}</p>}
    </article>
  )
}

function Info({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null
  return (
    <div className="field">
      <span>{label}</span>
      <p>{value}</p>
    </div>
  )
}
